import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import FormDataNode from 'form-data';
import sharp from 'sharp';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const app = express();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

const {
  WX_APPID,
  WX_SECRET,
  CLOUD_ENV,
  API_PORT = '3001',
  ADMIN_USERNAME = 'FairwayBeastAdmin',
  ADMIN_PASSWORD_HASH,
  JWT_SECRET,
} = process.env;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// ── Admin Authentication ─────────────────────────────────────────

function authMiddleware(req, res, next) {
  if (req.path === '/auth/login') return next();

  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, errMsg: 'Unauthorized' });
  }

  try {
    const decoded = jwt.verify(header.slice(7), JWT_SECRET);
    req.admin = decoded;
    next();
  } catch {
    return res.status(401).json({ success: false, errMsg: 'Token expired or invalid' });
  }
}

app.use('/api', authMiddleware);

app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ success: false, errMsg: 'Missing credentials' });
    }

    if (username !== ADMIN_USERNAME) {
      return res.status(401).json({ success: false, errMsg: 'Invalid credentials' });
    }

    const valid = await bcrypt.compare(password, ADMIN_PASSWORD_HASH);
    if (!valid) {
      return res.status(401).json({ success: false, errMsg: 'Invalid credentials' });
    }

    const token = jwt.sign({ username, role: 'admin' }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ success: true, data: { token, username } });
  } catch (err) {
    console.error('[POST /api/auth/login]', err.message);
    res.status(500).json({ success: false, errMsg: 'Server error' });
  }
});

// ── Access Token Management ─────────────────────────────────────

let tokenCache = { token: '', expiresAt: 0 };

async function getAccessToken() {
  if (tokenCache.token && Date.now() < tokenCache.expiresAt) {
    return tokenCache.token;
  }

  const url = `https://api.weixin.qq.com/cgi-bin/token?grant_type=client_credential&appid=${WX_APPID}&secret=${WX_SECRET}`;
  const res = await fetch(url);
  const data = await res.json();

  if (data.errcode) {
    throw new Error(`Failed to get access_token: ${data.errcode} ${data.errmsg}`);
  }

  tokenCache = {
    token: data.access_token,
    expiresAt: Date.now() + (data.expires_in - 300) * 1000,
  };

  console.log('[Token] Refreshed access_token, expires in', data.expires_in, 'seconds');
  return tokenCache.token;
}

// ── Cloud Function Proxy ────────────────────────────────────────

async function callCloudFunction(fnName, body) {
  const token = await getAccessToken();
  const url = `https://api.weixin.qq.com/tcb/invokecloudfunction?access_token=${token}&env=${CLOUD_ENV}&name=${fnName}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const raw = await res.json();

  if (raw.errcode && raw.errcode !== 0) {
    throw new Error(`Cloud function error: ${raw.errcode} ${raw.errmsg}`);
  }

  const result = JSON.parse(raw.resp_data);
  return result;
}

// ── Batch Convert cloud:// to HTTPS ─────────────────────────────
// Temp URLs are valid for max_age=7200s (2h). Cache for 90 min so we never
// re-request the same fileID within a server session.

const _urlCache = new Map(); // fileID → { url, expiresAt }
const URL_CACHE_TTL = 90 * 60 * 1000; // 90 minutes

async function getTempFileURLs(fileIdList) {
  if (!fileIdList || fileIdList.length === 0) return {};

  const urlMap = {};
  const toFetch = [];

  for (const fid of fileIdList) {
    const entry = _urlCache.get(fid);
    if (entry && Date.now() < entry.expiresAt) {
      urlMap[fid] = entry.url;
    } else {
      toFetch.push(fid);
    }
  }

  if (toFetch.length === 0) {
    console.log('[TempURL] All', fileIdList.length, 'URL(s) from cache — 0 downloads');
    return urlMap;
  }

  console.log('[TempURL] Fetching', toFetch.length, 'new URL(s) (', fileIdList.length - toFetch.length, 'from cache)');
  const token = await getAccessToken();
  const url = `https://api.weixin.qq.com/tcb/batchdownloadfile?access_token=${token}`;

  const fileList = toFetch.map(fid => ({ fileid: fid, max_age: 7200 }));
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ env: CLOUD_ENV, file_list: fileList }),
  });

  const data = await res.json();
  if (data.errcode && data.errcode !== 0) {
    console.error('[TempURL] Error:', data.errcode, data.errmsg);
    return urlMap;
  }

  const expiresAt = Date.now() + URL_CACHE_TTL;
  (data.file_list || []).forEach(item => {
    if (item.status === 0) {
      urlMap[item.fileid] = item.download_url;
      _urlCache.set(item.fileid, { url: item.download_url, expiresAt });
    }
  });
  return urlMap;
}

function collectCloudFileIds(products) {
  const ids = [];
  const items = Array.isArray(products) ? products : [products];
  items.forEach(p => {
    if (p.image && p.image.startsWith('cloud://')) ids.push(p.image);
    if (Array.isArray(p.images)) {
      p.images.forEach(fid => { if (fid && fid.startsWith('cloud://')) ids.push(fid); });
    }
    if (Array.isArray(p.detailImages)) {
      p.detailImages.forEach(fid => {
        if (fid && fid.startsWith('cloud://')) ids.push(fid);
      });
    }
  });
  return [...new Set(ids)];
}

function applyTempURLs(products, urlMap) {
  const items = Array.isArray(products) ? products : [products];
  items.forEach(p => {
    if (p.image && urlMap[p.image]) p.imageUrl = urlMap[p.image];
    if (Array.isArray(p.images)) {
      p.imageUrls = p.images.map(fid => urlMap[fid] || fid);
    }
    if (Array.isArray(p.detailImages)) {
      p.detailImageUrls = p.detailImages.map(fid => urlMap[fid] || fid);
    }
  });
}

// ── Server-side Response Cache ──────────────────────────────────
// Avoids hitting the cloud DB on every page navigation or Vite HMR reload.
// Write operations (POST/PUT/DELETE) invalidate affected cache keys.

const _cache = new Map();

function cacheGet(key) {
  const entry = _cache.get(key);
  if (entry && Date.now() < entry.expiresAt) {
    console.log('[Cache] HIT:', key);
    return entry.data;
  }
  return null;
}

function cacheSet(key, data, ttlMs) {
  _cache.set(key, { data, expiresAt: Date.now() + ttlMs });
  console.log('[Cache] SET:', key, `(TTL ${ttlMs / 1000}s)`);
}

function cacheInvalidate(...prefixes) {
  for (const key of _cache.keys()) {
    if (prefixes.some(p => key.startsWith(p))) {
      _cache.delete(key);
      console.log('[Cache] INVALIDATED:', key);
    }
  }
}

const CACHE_TTL = {
  products: 30 * 1000,       // 30 seconds
  categories: 5 * 60 * 1000, // 5 minutes
  stats: 60 * 1000,          // 60 seconds
};

// ── Products API ────────────────────────────────────────────────

app.get('/api/products', async (req, res) => {
  try {
    const { page, pageSize, keyword, category } = req.query;
    const cacheKey = `products:${page||1}:${pageSize||50}:${keyword||''}:${category||''}`;

    const cached = cacheGet(cacheKey);
    if (cached) return res.json(cached);

    const result = await callCloudFunction('productApi', {
      action: 'list',
      data: {
        page: page ? Number(page) : 1,
        pageSize: pageSize ? Number(pageSize) : 50,
        keyword: keyword || '',
        category: category || '',
      },
    });

    if (result.success && result.data && result.data.list) {
      const fileIds = collectCloudFileIds(result.data.list);
      if (fileIds.length > 0) {
        const urlMap = await getTempFileURLs(fileIds);
        applyTempURLs(result.data.list, urlMap);
      }
    }

    if (result.success) cacheSet(cacheKey, result, CACHE_TTL.products);
    res.json(result);
  } catch (err) {
    console.error('[GET /api/products]', err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.get('/api/products/:id', async (req, res) => {
  try {
    const result = await callCloudFunction('productApi', {
      action: 'get',
      data: { _id: req.params.id },
    });

    if (result.success && result.data) {
      const fileIds = collectCloudFileIds(result.data);
      if (fileIds.length > 0) {
        const urlMap = await getTempFileURLs(fileIds);
        applyTempURLs(result.data, urlMap);
      }
    }

    res.json(result);
  } catch (err) {
    console.error('[GET /api/products/:id]', err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.post('/api/products', async (req, res) => {
  try {
    const result = await callCloudFunction('productApi', {
      action: 'create',
      data: req.body,
    });
    if (result.success) cacheInvalidate('products:', 'stats:');
    res.json(result);
  } catch (err) {
    console.error('[POST /api/products]', err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.put('/api/products/:id', async (req, res) => {
  try {
    const result = await callCloudFunction('productApi', {
      action: 'update',
      data: { _id: req.params.id, ...req.body },
    });
    if (result.success) cacheInvalidate('products:');
    res.json(result);
  } catch (err) {
    console.error('[PUT /api/products/:id]', err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.delete('/api/products/:id', async (req, res) => {
  try {
    const result = await callCloudFunction('productApi', {
      action: 'delete',
      data: { _id: req.params.id },
    });
    if (result.success) cacheInvalidate('products:', 'stats:');
    res.json(result);
  } catch (err) {
    console.error('[DELETE /api/products/:id]', err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

// ── Categories API ──────────────────────────────────────────────

app.get('/api/categories', async (req, res) => {
  try {
    const cached = cacheGet('categories:all');
    if (cached) return res.json(cached);

    const result = await callCloudFunction('productApi', { action: 'getCategories' });
    if (result.success) cacheSet('categories:all', result, CACHE_TTL.categories);
    res.json(result);
  } catch (err) {
    console.error('[GET /api/categories]', err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.post('/api/categories', async (req, res) => {
  try {
    const result = await callCloudFunction('productApi', {
      action: 'createCategory',
      data: req.body,
    });
    if (result.success) cacheInvalidate('categories:');
    res.json(result);
  } catch (err) {
    console.error('[POST /api/categories]', err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.put('/api/categories/:id', async (req, res) => {
  try {
    const result = await callCloudFunction('productApi', {
      action: 'updateCategory',
      data: { _id: req.params.id, ...req.body },
    });
    if (result.success) cacheInvalidate('categories:');
    res.json(result);
  } catch (err) {
    console.error('[PUT /api/categories/:id]', err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.delete('/api/categories/:id', async (req, res) => {
  try {
    const result = await callCloudFunction('productApi', {
      action: 'deleteCategory',
      data: { _id: req.params.id },
    });
    if (result.success) cacheInvalidate('categories:');
    res.json(result);
  } catch (err) {
    console.error('[DELETE /api/categories/:id]', err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

// ── Brands API ──────────────────────────────────────────────────

app.get('/api/brands', async (req, res) => {
  try {
    const cached = cacheGet('brands:all');
    if (cached) return res.json(cached);

    const result = await callCloudFunction('productApi', { action: 'getBrands' });
    if (result.success) cacheSet('brands:all', result, CACHE_TTL.categories);
    res.json(result);
  } catch (err) {
    console.error('[GET /api/brands]', err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.post('/api/brands', async (req, res) => {
  try {
    const result = await callCloudFunction('productApi', {
      action: 'createBrand',
      data: req.body,
    });
    if (result.success) cacheInvalidate('brands:');
    res.json(result);
  } catch (err) {
    console.error('[POST /api/brands]', err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.put('/api/brands/:id', async (req, res) => {
  try {
    const result = await callCloudFunction('productApi', {
      action: 'updateBrand',
      data: { _id: req.params.id, ...req.body },
    });
    if (result.success) cacheInvalidate('brands:');
    res.json(result);
  } catch (err) {
    console.error('[PUT /api/brands/:id]', err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.delete('/api/brands/:id', async (req, res) => {
  try {
    const result = await callCloudFunction('productApi', {
      action: 'deleteBrand',
      data: { _id: req.params.id },
    });
    if (result.success) cacheInvalidate('brands:');
    res.json(result);
  } catch (err) {
    console.error('[DELETE /api/brands/:id]', err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

// ── Labels API ──────────────────────────────────────────────────

app.get('/api/labels', async (req, res) => {
  try {
    const cached = cacheGet('labels:all');
    if (cached) return res.json(cached);
    const result = await callCloudFunction('productApi', { action: 'getLabels' });
    if (result.success) cacheSet('labels:all', result, CACHE_TTL.categories);
    res.json(result);
  } catch (err) {
    console.error('[GET /api/labels]', err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.post('/api/labels', async (req, res) => {
  try {
    const result = await callCloudFunction('productApi', { action: 'createLabel', data: req.body });
    if (result.success) cacheInvalidate('labels:');
    res.json(result);
  } catch (err) {
    console.error('[POST /api/labels]', err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.put('/api/labels/:id', async (req, res) => {
  try {
    const result = await callCloudFunction('productApi', {
      action: 'updateLabel',
      data: { _id: req.params.id, ...req.body },
    });
    if (result.success) cacheInvalidate('labels:');
    res.json(result);
  } catch (err) {
    console.error('[PUT /api/labels/:id]', err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.delete('/api/labels/:id', async (req, res) => {
  try {
    const result = await callCloudFunction('productApi', {
      action: 'deleteLabel',
      data: { _id: req.params.id },
    });
    if (result.success) cacheInvalidate('labels:');
    res.json(result);
  } catch (err) {
    console.error('[DELETE /api/labels/:id]', err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

// ── Announcements API ───────────────────────────────────────────

app.get('/api/announcements', async (req, res) => {
  try {
    const cached = cacheGet('announcements:all');
    if (cached) return res.json(cached);
    const result = await callCloudFunction('productApi', { action: 'getAnnouncements' });
    if (result.success) cacheSet('announcements:all', result, 5 * 60 * 1000);
    res.json(result);
  } catch (err) {
    console.error('[GET /api/announcements]', err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.post('/api/announcements', async (req, res) => {
  try {
    const result = await callCloudFunction('productApi', { action: 'createAnnouncement', data: req.body });
    if (result.success) cacheInvalidate('announcements:');
    res.json(result);
  } catch (err) {
    console.error('[POST /api/announcements]', err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.put('/api/announcements/:id', async (req, res) => {
  try {
    const result = await callCloudFunction('productApi', {
      action: 'updateAnnouncement',
      data: { _id: req.params.id, ...req.body },
    });
    if (result.success) cacheInvalidate('announcements:');
    res.json(result);
  } catch (err) {
    console.error('[PUT /api/announcements/:id]', err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.delete('/api/announcements/:id', async (req, res) => {
  try {
    const result = await callCloudFunction('productApi', {
      action: 'deleteAnnouncement',
      data: { _id: req.params.id },
    });
    if (result.success) cacheInvalidate('announcements:');
    res.json(result);
  } catch (err) {
    console.error('[DELETE /api/announcements/:id]', err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

// ── Orders API ──────────────────────────────────────────────────

async function callOrderApi(body) {
  return callCloudFunction('orderApi', body);
}

app.get('/api/orders', async (req, res) => {
  try {
    const { page, pageSize, status, keyword } = req.query;
    const result = await callOrderApi({
      action: 'adminGetOrders',
      data: {
        page: page ? Number(page) : 1,
        pageSize: pageSize ? Number(pageSize) : 20,
        status: status || 'all',
        keyword: keyword || '',
      },
    });
    res.json(result);
  } catch (err) {
    console.error('[GET /api/orders]', err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.get('/api/orders/:id', async (req, res) => {
  try {
    const result = await callOrderApi({
      action: 'adminGetDetail',
      data: { _id: req.params.id },
    });
    res.json(result);
  } catch (err) {
    console.error('[GET /api/orders/:id]', err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.put('/api/orders/:id/status', async (req, res) => {
  try {
    const result = await callOrderApi({
      action: 'adminUpdateStatus',
      data: { _id: req.params.id, ...req.body },
    });
    res.json(result);
  } catch (err) {
    console.error('[PUT /api/orders/:id/status]', err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.post('/api/orders/admin-create', async (req, res) => {
  try {
    const result = await callOrderApi({
      action: 'adminCreate',
      data: req.body,
    });
    res.json(result);
  } catch (err) {
    console.error('[POST /api/orders/admin-create]', err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

// ── Users API ───────────────────────────────────────────────────

app.get('/api/users', async (req, res) => {
  try {
    const { page, pageSize, keyword } = req.query;
    const result = await callOrderApi({
      action: 'adminGetUsers',
      data: {
        page: page ? Number(page) : 1,
        pageSize: pageSize ? Number(pageSize) : 20,
        keyword: keyword || '',
      },
    });

    if (result.success && result.data && result.data.list) {
      const avatarIds = [];
      result.data.list.forEach(u => {
        if (u.avatarUrl && u.avatarUrl.startsWith('cloud://')) {
          avatarIds.push(u.avatarUrl);
        }
      });
      if (avatarIds.length > 0) {
        const urlMap = await getTempFileURLs(avatarIds);
        result.data.list.forEach(u => {
          if (u.avatarUrl && urlMap[u.avatarUrl]) {
            u.avatarTempUrl = urlMap[u.avatarUrl];
          }
        });
      }
    }

    res.json(result);
  } catch (err) {
    console.error('[GET /api/users]', err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

// ── Stats API ───────────────────────────────────────────────────

app.get('/api/stats', async (req, res) => {
  try {
    const cached = cacheGet('stats:overview');
    if (cached) return res.json(cached);

    const result = await callCloudFunction('productApi', { action: 'getStats' });
    if (result.success) cacheSet('stats:overview', result, CACHE_TTL.stats);
    res.json(result);
  } catch (err) {
    console.error('[GET /api/stats]', err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

// ── File Upload to Cloud Storage ────────────────────────────────

app.post('/api/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, errMsg: 'No file uploaded' });

    let cloudPath = req.body.cloudPath;
    if (!cloudPath) return res.status(400).json({ success: false, errMsg: 'Missing cloudPath' });

    // Convert images to WebP for smaller file size and faster loading
    let fileBuffer = req.file.buffer;
    let fileMime = req.file.mimetype;
    let fileName = req.file.originalname;
    const isImage = /^image\/(jpeg|jpg|png|gif|bmp|tiff)$/i.test(fileMime);

    if (isImage) {
      try {
        const originalSize = fileBuffer.length;
        fileBuffer = await sharp(fileBuffer)
          .webp({ quality: 85 })
          .toBuffer();
        fileMime = 'image/webp';
        fileName = fileName.replace(/\.[^.]+$/, '.webp');
        cloudPath = cloudPath.replace(/\.[^.]+$/, '.webp');
        console.log(`[Upload] WebP conversion: ${originalSize} → ${fileBuffer.length} bytes (${Math.round(fileBuffer.length / originalSize * 100)}%)`);
      } catch (convErr) {
        console.warn('[Upload] WebP conversion failed, uploading original:', convErr.message);
      }
    }

    const token = await getAccessToken();

    const credUrl = `https://api.weixin.qq.com/tcb/uploadfile?access_token=${token}`;
    const credRes = await fetch(credUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ env: CLOUD_ENV, path: cloudPath }),
    });
    const cred = await credRes.json();

    if (cred.errcode && cred.errcode !== 0) {
      throw new Error(`Upload credential error: ${cred.errcode} ${cred.errmsg}`);
    }

    console.log('[Upload] Step 1 OK — got credentials, file_id:', cred.file_id);
    console.log('[Upload] File:', fileName, fileMime, fileBuffer.length, 'bytes');

    const cosForm = new FormDataNode();
    cosForm.append('key', cloudPath);
    cosForm.append('Signature', cred.authorization);
    cosForm.append('x-cos-security-token', cred.token);
    cosForm.append('x-cos-meta-fileid', cred.cos_file_id);
    cosForm.append('file', fileBuffer, {
      filename: fileName,
      contentType: fileMime,
      knownLength: fileBuffer.length,
    });

    const cosBody = cosForm.getBuffer();       // synchronous — no hanging
    const cosHeaders = cosForm.getHeaders();   // content-type with correct boundary

    console.log('[Upload] Step 2 — cosBody size:', cosBody.length, 'bytes');
    console.log('[Upload] Step 2 — Content-Type:', cosHeaders['content-type']);
    console.log('[Upload] Step 2 — POST to COS:', cred.url.slice(0, 80));

    const uploadRes = await fetch(cred.url, {
      method: 'POST',
      body: cosBody,
      headers: cosHeaders,
    });

    console.log('[Upload] Step 2 — COS response status:', uploadRes.status);

    if (!uploadRes.ok) {
      const errText = await uploadRes.text();
      console.error('[Upload] COS rejected:', uploadRes.status, errText.slice(0, 500));
      throw new Error(`COS upload failed: ${uploadRes.status}`);
    }

    console.log('[Upload] COS upload succeeded, fileID:', cred.file_id);
    res.json({
      success: true,
      data: {
        fileID: cred.file_id,
        cloudPath: cloudPath,
      },
    });
  } catch (err) {
    console.error('[POST /api/upload] Error:', err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

// ── Delete Cloud Files ──────────────────────────────────────────

app.post('/api/delete-files', async (req, res) => {
  try {
    const { fileIds } = req.body;
    const result = await callCloudFunction('productApi', {
      action: 'deleteFiles',
      data: { fileIds },
    });
    res.json(result);
  } catch (err) {
    console.error('[POST /api/delete-files]', err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

// ── Resolve cloud:// fileIDs → temp HTTPS URLs ─────────────────
// Used by the CMS editor to display cloud images in the Quill rich text editor.

app.post('/api/resolve-urls', async (req, res) => {
  try {
    const { fileIds } = req.body;
    if (!Array.isArray(fileIds) || fileIds.length === 0) {
      return res.json({ success: true, data: {} });
    }
    const urlMap = await getTempFileURLs(fileIds);
    res.json({ success: true, data: urlMap });
  } catch (err) {
    console.error('[POST /api/resolve-urls]', err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

// ── Serve Frontend (Production) ──────────────────────────────────

import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distPath = path.join(__dirname, '..', 'dist');

app.use(express.static(distPath));

app.get('/{*splat}', (req, res) => {
  res.sendFile(path.join(distPath, 'index.html'));
});

// ── Start ───────────────────────────────────────────────────────

const PORT = process.env.PORT || Number(API_PORT);

app.listen(PORT, () => {
  console.log(`[Server] Running on http://localhost:${PORT}`);
  console.log(`[Server] Cloud env: ${CLOUD_ENV}`);
});
