import "dotenv/config";
import express from "express";
import cors from "cors";
import multer from "multer";
import FormDataNode from "form-data";
import sharp from "sharp";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import path from "path";
import { fileURLToPath } from "url";

const app = express();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

const {
  CLOUD_ENV,
  API_PORT = "3001",
  ADMIN_USERNAME = "FairwayBeastAdmin",
  ADMIN_PASSWORD_HASH,
  JWT_SECRET,
  WX_APPID,
  WX_APPSECRET,
} = process.env;

// Inside WeChat Cloud Hosting: http:// = internal 云调用 (no access_token needed)
// Outside (e.g. Firebase): https:// = public API (requires access_token)
const WX_API = (WX_APPID && WX_APPSECRET)
  ? "https://api.weixin.qq.com"
  : "http://api.weixin.qq.com";

// ── WeChat access_token management ──────────────────────────────
// Required when deployed outside WeChat Cloud hosting (e.g. Firebase).
// Inside WeChat Cloud hosting, 云调用 works without access_token.

let _accessToken = null;
let _tokenExpiresAt = 0;
let _tokenPromise = null;

async function getAccessToken() {
  if (!WX_APPID || !WX_APPSECRET) {
    return "";
  }

  if (_accessToken && Date.now() < _tokenExpiresAt) {
    return _accessToken;
  }

  if (_tokenPromise) return _tokenPromise;

  _tokenPromise = (async () => {
    try {
      console.log("[Token] Fetching new access_token...");
      const url = `${WX_API}/cgi-bin/stable_token`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          grant_type: "client_credential",
          appid: WX_APPID,
          secret: WX_APPSECRET,
        }),
      });
      const data = await res.json();
      if (data.errcode) {
        console.error("[Token] Error:", data.errcode, data.errmsg);
        return _accessToken || "";
      }
      _accessToken = data.access_token;
      _tokenExpiresAt = Date.now() + (data.expires_in - 300) * 1000;
      console.log("[Token] OK, expires in", data.expires_in, "s");
      return _accessToken;
    } catch (err) {
      console.error("[Token] Fetch failed:", err.message);
      return _accessToken || "";
    } finally {
      _tokenPromise = null;
    }
  })();

  return _tokenPromise;
}

// ── Direct DB Query — bypasses cloud function 1 MB response limit ─
// Used as fallback when a product's rich-text description exceeds the
// cloud function response size limit.
async function queryProductById(docId) {
  const token = await getAccessToken();
  const tokenQs = token ? `?access_token=${token}` : "";
  const res = await fetch(`${WX_API}/tcb/databasequery${tokenQs}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      env: CLOUD_ENV,
      query: `db.collection('products').doc('${docId}').get()`,
    }),
  });
  const raw = await res.json();
  if (raw.errcode && raw.errcode !== 0) {
    throw new Error(`DB query error: ${raw.errcode} ${raw.errmsg}`);
  }
  if (!raw.data || raw.data.length === 0) return null;
  return JSON.parse(raw.data[0]);
}

app.use(cors());
app.use(express.json({ limit: "10mb" }));

process.on("uncaughtException", (err) => {
  console.error("[FATAL] Uncaught exception:", err);
});
process.on("unhandledRejection", (err) => {
  console.error("[FATAL] Unhandled rejection:", err);
});

app.get("/health", (req, res) => {
  res.json({ status: "ok", uptime: process.uptime() });
});

// ── Admin Authentication ─────────────────────────────────────────

function authMiddleware(req, res, next) {
  const publicPaths = ["/auth/login"];
  if (publicPaths.includes(req.path)) return next();

  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({ success: false, errMsg: "Unauthorized" });
  }

  try {
    const decoded = jwt.verify(header.slice(7), JWT_SECRET);
    req.admin = decoded;
    next();
  } catch {
    return res
      .status(401)
      .json({ success: false, errMsg: "Token expired or invalid" });
  }
}

app.use("/api", authMiddleware);

app.post("/api/auth/login", async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res
        .status(400)
        .json({ success: false, errMsg: "Missing credentials" });
    }

    // 1. Try env-based login (legacy fallback)
    if (
      ADMIN_USERNAME &&
      ADMIN_PASSWORD_HASH &&
      username === ADMIN_USERNAME
    ) {
      const valid = await bcrypt.compare(password, ADMIN_PASSWORD_HASH);
      if (valid) {
        const token = jwt.sign(
          { username, role: "owner", source: "env" },
          JWT_SECRET,
          { expiresIn: "7d" }
        );
        return res.json({
          success: true,
          data: { token, username, role: "owner", mustChangePassword: false },
        });
      }
    }

    // 2. Try database admin account
    const dbResult = await callOrderApi({
      action: "adminAccountGetByUsername",
      data: { username },
    });

    if (dbResult.success && dbResult.data) {
      const account = dbResult.data;
      const valid = await bcrypt.compare(password, account.passwordHash);
      if (valid) {
        const accountRole = account.role || "admin";
        const token = jwt.sign(
          {
            username: account.username,
            role: accountRole,
            source: "db",
            accountId: account._id,
          },
          JWT_SECRET,
          { expiresIn: "7d" }
        );
        return res.json({
          success: true,
          data: {
            token,
            username: account.username,
            role: accountRole,
            mustChangePassword: !!account.mustChangePassword,
            accountId: account._id,
          },
        });
      }
    }

    return res
      .status(401)
      .json({ success: false, errMsg: "Invalid credentials" });
  } catch (err) {
    console.error("[POST /api/auth/login]", err.message);
    res.status(500).json({ success: false, errMsg: "Server error" });
  }
});

// ── Change Password ─────────────────────────────────────────────

app.post("/api/auth/change-password", async (req, res) => {
  try {
    const { accountId, newPassword } = req.body;
    if (!accountId || !newPassword) {
      return res
        .status(400)
        .json({ success: false, errMsg: "Missing accountId or newPassword" });
    }

    if (newPassword.length < 8) {
      return res
        .status(400)
        .json({ success: false, errMsg: "Password must be at least 8 characters" });
    }

    const dbResult = await callOrderApi({
      action: "adminAccountGetByUsername",
      data: { username: req.admin?.username || "" },
    });

    if (dbResult.success && dbResult.data) {
      const prevPasswords = dbResult.data.previousPasswords || [];
      for (const prev of prevPasswords) {
        const reused = await bcrypt.compare(newPassword, prev);
        if (reused) {
          return res.status(400).json({
            success: false,
            errMsg: "Cannot reuse a previous password",
          });
        }
      }
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    const updateRes = await callOrderApi({
      action: "adminAccountUpdatePassword",
      data: { _id: accountId, newPasswordHash: newHash },
    });

    if (!updateRes.success) {
      return res
        .status(500)
        .json({ success: false, errMsg: updateRes.errMsg || "Update failed" });
    }

    const token = jwt.sign(
      {
        username: req.admin.username,
        role: req.admin.role || "admin",
        source: "db",
        accountId,
      },
      JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.json({ success: true, data: { token, username: req.admin.username, role: req.admin.role || "admin" } });
  } catch (err) {
    console.error("[POST /api/auth/change-password]", err.message);
    res.status(500).json({ success: false, errMsg: "Server error" });
  }
});

// ── Admin Account CRUD ──────────────────────────────────────────

app.get("/api/admin-accounts", async (req, res) => {
  try {
    const result = await callOrderApi({ action: "adminAccountList", data: {} });
    res.json(result);
  } catch (err) {
    console.error("[GET /api/admin-accounts]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.post("/api/admin-accounts", async (req, res) => {
  try {
    if (req.admin?.role !== "owner") {
      return res.status(403).json({ success: false, errMsg: "Only owner can create accounts" });
    }

    const { username, role } = req.body;
    if (!username || username.length < 3) {
      return res
        .status(400)
        .json({ success: false, errMsg: "Username must be at least 3 characters" });
    }

    const validRoles = ["owner", "admin"];
    const accountRole = validRoles.includes(role) ? role : "admin";

    const chars =
      "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%&*";
    let rawPassword = "";
    for (let i = 0; i < 16; i++) {
      rawPassword += chars.charAt(Math.floor(Math.random() * chars.length));
    }

    const passwordHash = await bcrypt.hash(rawPassword, 10);
    const result = await callOrderApi({
      action: "adminAccountCreate",
      data: { username, passwordHash, role: accountRole },
    });

    if (!result.success) {
      return res
        .status(400)
        .json({ success: false, errMsg: result.errMsg });
    }

    res.json({
      success: true,
      data: {
        ...result.data,
        generatedPassword: rawPassword,
      },
    });
  } catch (err) {
    console.error("[POST /api/admin-accounts]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.delete("/api/admin-accounts/:id", async (req, res) => {
  try {
    if (req.admin?.role !== "owner") {
      return res.status(403).json({ success: false, errMsg: "Only owner can delete accounts" });
    }

    const result = await callOrderApi({
      action: "adminAccountDelete",
      data: { _id: req.params.id },
    });
    res.json(result);
  } catch (err) {
    console.error("[DELETE /api/admin-accounts/:id]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

// ── Cloud Function call ──────────────────────────────────────────

async function callCloudFunction(fnName, body) {
  const token = await getAccessToken();
  const tokenQs = token ? `&access_token=${token}` : "";
  const url = `${WX_API}/tcb/invokecloudfunction?env=${CLOUD_ENV}&name=${fnName}${tokenQs}`;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const raw = await res.json();

  if (raw.errcode && raw.errcode !== 0) {
    throw new Error(`Cloud function error: ${raw.errcode} ${raw.errmsg}`);
  }
  if (raw.error_code) {
    throw new Error(`Cloud call error: ${raw.error_code} ${raw.error_message}`);
  }

  const payload = raw.resp_data ?? raw.result ?? raw.data;
  if (payload == null) {
    throw new Error('Cloud function returned no data');
  }

  return typeof payload === 'string' ? JSON.parse(payload) : payload;
}

// ── Batch Convert cloud:// to HTTPS ─────────────────────────────

const _urlCache = new Map();
const URL_CACHE_TTL = 10 * 60 * 1000;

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
    console.log("[TempURL] All", fileIdList.length, "URL(s) from cache");
    return urlMap;
  }

  console.log("[TempURL] Fetching", toFetch.length, "new URL(s)");
  const token = await getAccessToken();
  const tokenQs = token ? `?access_token=${token}` : "";
  const url = `${WX_API}/tcb/batchdownloadfile${tokenQs}`;

  const fileList = toFetch.map((fid) => ({ fileid: fid, max_age: 7200 }));
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ env: CLOUD_ENV, file_list: fileList }),
  });

  const data = await res.json();
  if (data.errcode && data.errcode !== 0) {
    console.error("[TempURL] Error:", data.errcode, data.errmsg);
    return urlMap;
  }

  const expiresAt = Date.now() + URL_CACHE_TTL;
  (data.file_list || []).forEach((item) => {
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
  items.forEach((p) => {
    if (p.image && p.image.startsWith("cloud://")) ids.push(p.image);
    if (Array.isArray(p.images)) {
      p.images.forEach((fid) => {
        if (fid && fid.startsWith("cloud://")) ids.push(fid);
      });
    }
    if (Array.isArray(p.detailImages)) {
      p.detailImages.forEach((fid) => {
        if (fid && fid.startsWith("cloud://")) ids.push(fid);
      });
    }
  });
  return [...new Set(ids)];
}

function applyTempURLs(products, urlMap) {
  const items = Array.isArray(products) ? products : [products];
  items.forEach((p) => {
    if (p.image && urlMap[p.image]) p.imageUrl = urlMap[p.image];
    if (Array.isArray(p.images)) {
      p.imageUrls = p.images.map((fid) => urlMap[fid] || fid);
    }
    if (Array.isArray(p.detailImages)) {
      p.detailImageUrls = p.detailImages.map((fid) => urlMap[fid] || fid);
    }
  });
}

// ── Server-side Response Cache ──────────────────────────────────

const _cache = new Map();

function cacheGet(key) {
  const entry = _cache.get(key);
  if (entry && Date.now() < entry.expiresAt) {
    console.log("[Cache] HIT:", key);
    return entry.data;
  }
  return null;
}

function cacheSet(key, data, ttlMs) {
  _cache.set(key, { data, expiresAt: Date.now() + ttlMs });
  console.log("[Cache] SET:", key, `(TTL ${ttlMs / 1000}s)`);
}

function cacheInvalidate(...prefixes) {
  for (const key of _cache.keys()) {
    if (prefixes.some((p) => key.startsWith(p))) {
      _cache.delete(key);
      console.log("[Cache] INVALIDATED:", key);
    }
  }
}

const CACHE_TTL = {
  products: 2 * 60 * 1000,
  categories: 5 * 60 * 1000,
  stats: 60 * 1000,
  orders: 10 * 1000,
  users: 15 * 1000,
};

// ── CMS Batch Init ──────────────────────────────────────────────

app.get("/api/cms-init", async (req, res) => {
  try {
    const cached = cacheGet("cms-init");
    if (cached) return res.json(cached);

    const [statsResult, categoriesResult, brandsResult, labelsResult, announcementsResult, adsResult] =
      await Promise.all([
        callCloudFunction("productApi", { action: "getStats" }).catch(() => ({ success: false })),
        callCloudFunction("productApi", { action: "getCategories" }).catch(() => ({ success: true, data: [] })),
        callCloudFunction("productApi", { action: "getBrands" }).catch(() => ({ success: true, data: [] })),
        callCloudFunction("productApi", { action: "getLabels" }).catch(() => ({ success: true, data: [] })),
        callCloudFunction("productApi", { action: "getAnnouncements" }).catch(() => ({ success: true, data: [] })),
        callCloudFunction("productApi", { action: "getAds" }).catch(() => ({ success: true, data: [] })),
      ]);

    const catIcons = [];
    const catList = categoriesResult.success ? (categoriesResult.data || []) : [];
    catList.forEach(c => {
      if (c.icon && c.icon.startsWith("cloud://")) catIcons.push(c.icon);
    });

    const adImages = [];
    const adList = adsResult.success ? (adsResult.data || []) : [];
    adList.forEach(a => {
      if (a.image && a.image.startsWith("cloud://")) adImages.push(a.image);
    });

    const allFileIds = [...new Set([...catIcons, ...adImages])];
    let urlMap = {};
    if (allFileIds.length > 0) {
      urlMap = await getTempFileURLs(allFileIds);
    }

    catList.forEach(c => {
      if (c.icon && urlMap[c.icon]) c.iconUrl = urlMap[c.icon];
    });
    adList.forEach(a => {
      if (a.image && urlMap[a.image]) a.imageUrl = urlMap[a.image];
    });

    const result = {
      success: true,
      data: {
        stats: statsResult.success ? statsResult.data : null,
        categories: catList,
        brands: brandsResult.success ? (brandsResult.data || []) : [],
        labels: labelsResult.success ? (labelsResult.data || []) : [],
        announcements: announcementsResult.success ? (announcementsResult.data || []) : [],
        ads: adList,
      },
    };

    cacheSet("cms-init", result, 30 * 1000);
    res.json(result);
  } catch (err) {
    console.error("[GET /api/cms-init]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

// ── Inventory API ────────────────────────────────────────────────

app.get("/api/inventory", async (req, res) => {
  try {
    const { page, pageSize, category } = req.query;
    const result = await callCloudFunction("productApi", {
      action: "listInventory",
      data: {
        page: page ? Number(page) : 1,
        pageSize: pageSize ? Number(pageSize) : 200,
        category: category || "",
      },
    });
    res.json(result);
  } catch (err) {
    console.error("[GET /api/inventory]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

// ── Products API ────────────────────────────────────────────────

app.get("/api/products", async (req, res) => {
  try {
    const { page, pageSize, keyword, category, isListed, inCarousel, withCount } = req.query;
    const cacheKey = `products:${page || 1}:${pageSize || 20}:${keyword || ""}:${category || ""}:${isListed || ""}:${inCarousel || ""}`;

    const cached = cacheGet(cacheKey);
    if (cached) return res.json(cached);

    const reqData = {
      page: page ? Number(page) : 1,
      pageSize: pageSize ? Number(pageSize) : 20,
      keyword: keyword || "",
      category: category || "",
      withCount: withCount === "true",
    };
    if (isListed === "true") reqData.isListed = true;
    else if (isListed === "false") reqData.isListed = false;
    if (inCarousel === "true") reqData.inCarousel = true;

    const result = await callCloudFunction("productApi", {
      action: "list",
      data: reqData,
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
    console.error("[GET /api/products]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.get("/api/products/:id", async (req, res) => {
  try {
    let product = null;

    // Try cloud function first (works in both 云托管 and external hosting)
    try {
      const result = await callCloudFunction("productApi", {
        action: "get",
        data: { _id: req.params.id },
      });
      if (result.success && result.data) {
        product = result.data;
      }
    } catch (cfErr) {
      // Cloud function may fail if response exceeds 1 MB (large rich-text description).
      // Fall back to direct DB query API which has no such limit.
      console.warn("[GET /api/products/:id] Cloud function failed, trying direct DB query:", cfErr.message);
      product = await queryProductById(req.params.id);
    }

    if (!product) {
      return res.json({ success: false, errMsg: "Product not found" });
    }

    const fileIds = collectCloudFileIds(product);
    if (fileIds.length > 0) {
      const urlMap = await getTempFileURLs(fileIds);
      applyTempURLs(product, urlMap);
    }

    res.json({ success: true, data: product });
  } catch (err) {
    console.error("[GET /api/products/:id]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.post("/api/products", async (req, res) => {
  try {
    const result = await callCloudFunction("productApi", {
      action: "create",
      data: req.body,
    });
    if (result.success) cacheInvalidate("products:", "stats:", "cms-init");
    res.json(result);
  } catch (err) {
    console.error("[POST /api/products]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.put("/api/products/:id", async (req, res) => {
  try {
    const result = await callCloudFunction("productApi", {
      action: "update",
      data: { _id: req.params.id, ...req.body },
    });
    if (result.success) cacheInvalidate("products:", "cms-init");
    res.json(result);
  } catch (err) {
    console.error("[PUT /api/products/:id]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.delete("/api/products/:id", async (req, res) => {
  try {
    const result = await callCloudFunction("productApi", {
      action: "delete",
      data: { _id: req.params.id },
    });
    if (result.success) cacheInvalidate("products:", "stats:", "cms-init");
    res.json(result);
  } catch (err) {
    console.error("[DELETE /api/products/:id]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

// ── Categories API ──────────────────────────────────────────────

app.get("/api/categories", async (req, res) => {
  try {
    const cached = cacheGet("categories:all");
    if (cached) return res.json(cached);

    const result = await callCloudFunction("productApi", {
      action: "getCategories",
    });
    if (result.success)
      cacheSet("categories:all", result, CACHE_TTL.categories);
    res.json(result);
  } catch (err) {
    console.error("[GET /api/categories]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.post("/api/categories", async (req, res) => {
  try {
    const result = await callCloudFunction("productApi", {
      action: "createCategory",
      data: req.body,
    });
    if (result.success) cacheInvalidate("categories:", "cms-init");
    res.json(result);
  } catch (err) {
    console.error("[POST /api/categories]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.put("/api/categories/reorder", async (req, res) => {
  try {
    const result = await callCloudFunction("productApi", {
      action: "reorderCategories",
      data: req.body,
    });
    if (result.success) cacheInvalidate("categories:", "cms-init");
    res.json(result);
  } catch (err) {
    console.error("[PUT /api/categories/reorder]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.put("/api/categories/:id", async (req, res) => {
  try {
    const result = await callCloudFunction("productApi", {
      action: "updateCategory",
      data: { _id: req.params.id, ...req.body },
    });
    if (result.success) cacheInvalidate("categories:", "cms-init");
    res.json(result);
  } catch (err) {
    console.error("[PUT /api/categories/:id]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.delete("/api/categories/:id", async (req, res) => {
  try {
    const result = await callCloudFunction("productApi", {
      action: "deleteCategory",
      data: { _id: req.params.id },
    });
    if (result.success) cacheInvalidate("categories:", "cms-init");
    res.json(result);
  } catch (err) {
    console.error("[DELETE /api/categories/:id]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

// ── Brands API ──────────────────────────────────────────────────

app.get("/api/brands", async (req, res) => {
  try {
    const cached = cacheGet("brands:all");
    if (cached) return res.json(cached);
    const result = await callCloudFunction("productApi", {
      action: "getBrands",
    });
    if (result.success) cacheSet("brands:all", result, CACHE_TTL.categories);
    res.json(result);
  } catch (err) {
    console.error("[GET /api/brands]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.post("/api/brands", async (req, res) => {
  try {
    const result = await callCloudFunction("productApi", {
      action: "createBrand",
      data: req.body,
    });
    if (result.success) cacheInvalidate("brands:", "cms-init");
    res.json(result);
  } catch (err) {
    console.error("[POST /api/brands]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.put("/api/brands/reorder", async (req, res) => {
  try {
    const result = await callCloudFunction("productApi", {
      action: "reorderBrands",
      data: req.body,
    });
    if (result.success) cacheInvalidate("brands:", "cms-init");
    res.json(result);
  } catch (err) {
    console.error("[PUT /api/brands/reorder]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.put("/api/brands/:id", async (req, res) => {
  try {
    const result = await callCloudFunction("productApi", {
      action: "updateBrand",
      data: { _id: req.params.id, ...req.body },
    });
    if (result.success) cacheInvalidate("brands:", "cms-init");
    res.json(result);
  } catch (err) {
    console.error("[PUT /api/brands/:id]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.delete("/api/brands/:id", async (req, res) => {
  try {
    const result = await callCloudFunction("productApi", {
      action: "deleteBrand",
      data: { _id: req.params.id },
    });
    if (result.success) cacheInvalidate("brands:", "cms-init");
    res.json(result);
  } catch (err) {
    console.error("[DELETE /api/brands/:id]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

// ── Labels API ──────────────────────────────────────────────────

app.get("/api/labels", async (req, res) => {
  try {
    const cached = cacheGet("labels:all");
    if (cached) return res.json(cached);
    const result = await callCloudFunction("productApi", {
      action: "getLabels",
    });
    if (result.success) cacheSet("labels:all", result, CACHE_TTL.categories);
    res.json(result);
  } catch (err) {
    console.error("[GET /api/labels]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.post("/api/labels", async (req, res) => {
  try {
    const result = await callCloudFunction("productApi", {
      action: "createLabel",
      data: req.body,
    });
    if (result.success) cacheInvalidate("labels:", "cms-init");
    res.json(result);
  } catch (err) {
    console.error("[POST /api/labels]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.put("/api/labels/reorder", async (req, res) => {
  try {
    const result = await callCloudFunction("productApi", {
      action: "reorderLabels",
      data: req.body,
    });
    if (result.success) cacheInvalidate("labels:", "cms-init");
    res.json(result);
  } catch (err) {
    console.error("[PUT /api/labels/reorder]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.put("/api/labels/:id", async (req, res) => {
  try {
    const result = await callCloudFunction("productApi", {
      action: "updateLabel",
      data: { _id: req.params.id, ...req.body },
    });
    if (result.success) cacheInvalidate("labels:", "cms-init");
    res.json(result);
  } catch (err) {
    console.error("[PUT /api/labels/:id]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.delete("/api/labels/:id", async (req, res) => {
  try {
    const result = await callCloudFunction("productApi", {
      action: "deleteLabel",
      data: { _id: req.params.id },
    });
    if (result.success) cacheInvalidate("labels:", "cms-init");
    res.json(result);
  } catch (err) {
    console.error("[DELETE /api/labels/:id]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

// ── Announcements API ───────────────────────────────────────────

app.get("/api/announcements", async (req, res) => {
  try {
    const cached = cacheGet("announcements:all");
    if (cached) return res.json(cached);
    const result = await callCloudFunction("productApi", {
      action: "getAnnouncements",
    });
    if (result.success) cacheSet("announcements:all", result, 5 * 60 * 1000);
    res.json(result);
  } catch (err) {
    console.error("[GET /api/announcements]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.post("/api/announcements", async (req, res) => {
  try {
    const result = await callCloudFunction("productApi", {
      action: "createAnnouncement",
      data: req.body,
    });
    if (result.success) cacheInvalidate("announcements:", "cms-init");
    res.json(result);
  } catch (err) {
    console.error("[POST /api/announcements]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.put("/api/announcements/:id", async (req, res) => {
  try {
    const result = await callCloudFunction("productApi", {
      action: "updateAnnouncement",
      data: { _id: req.params.id, ...req.body },
    });
    if (result.success) cacheInvalidate("announcements:", "cms-init");
    res.json(result);
  } catch (err) {
    console.error("[PUT /api/announcements/:id]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.delete("/api/announcements/:id", async (req, res) => {
  try {
    const result = await callCloudFunction("productApi", {
      action: "deleteAnnouncement",
      data: { _id: req.params.id },
    });
    if (result.success) cacheInvalidate("announcements:", "cms-init");
    res.json(result);
  } catch (err) {
    console.error("[DELETE /api/announcements/:id]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

// ── Ads API ─────────────────────────────────────────────────────

app.get("/api/ads", async (req, res) => {
  try {
    const cached = cacheGet("ads:all");
    if (cached) return res.json(cached);
    const result = await callCloudFunction("productApi", {
      action: "getAds",
    });
    if (result.success) cacheSet("ads:all", result, 5 * 60 * 1000);
    res.json(result);
  } catch (err) {
    console.error("[GET /api/ads]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.post("/api/ads", async (req, res) => {
  try {
    const result = await callCloudFunction("productApi", {
      action: "createAd",
      data: req.body,
    });
    if (result.success) cacheInvalidate("ads:", "cms-init");
    res.json(result);
  } catch (err) {
    console.error("[POST /api/ads]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.put("/api/ads/:id", async (req, res) => {
  try {
    const result = await callCloudFunction("productApi", {
      action: "updateAd",
      data: { _id: req.params.id, ...req.body },
    });
    if (result.success) cacheInvalidate("ads:", "cms-init");
    res.json(result);
  } catch (err) {
    console.error("[PUT /api/ads/:id]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.delete("/api/ads/:id", async (req, res) => {
  try {
    const result = await callCloudFunction("productApi", {
      action: "deleteAd",
      data: { _id: req.params.id, image: req.query.image || "" },
    });
    if (result.success) cacheInvalidate("ads:", "cms-init");
    res.json(result);
  } catch (err) {
    console.error("[DELETE /api/ads/:id]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

// ── Site Config API (help page) ─────────────────────────────────

app.get("/api/site-config", async (req, res) => {
  try {
    const cached = cacheGet("site_config:help");
    if (cached) return res.json(cached);
    const result = await callCloudFunction("productApi", {
      action: "getSiteConfig",
    });
    if (result.success) cacheSet("site_config:help", result, 5 * 60 * 1000);
    res.json(result);
  } catch (err) {
    console.error("[GET /api/site-config]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.put("/api/site-config", async (req, res) => {
  try {
    const result = await callCloudFunction("productApi", {
      action: "updateSiteConfig",
      data: req.body,
    });
    if (result.success) cacheInvalidate("site_config:");
    res.json(result);
  } catch (err) {
    console.error("[PUT /api/site-config]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

// ── Orders API ──────────────────────────────────────────────────

async function callOrderApi(body) {
  return callCloudFunction("orderApi", body);
}

app.get("/api/orders", async (req, res) => {
  try {
    const { page, pageSize, status, keyword } = req.query;
    const cacheKey = `orders:${page || 1}:${pageSize || 20}:${status || "all"}:${keyword || ""}`;
    const cached = cacheGet(cacheKey);
    if (cached) return res.json(cached);

    const result = await callOrderApi({
      action: "adminGetOrders",
      data: {
        page: page ? Number(page) : 1,
        pageSize: pageSize ? Number(pageSize) : 20,
        status: status || "all",
        keyword: keyword || "",
      },
    });
    if (result.success) cacheSet(cacheKey, result, CACHE_TTL.orders);
    res.json(result);
  } catch (err) {
    console.error("[GET /api/orders]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.get("/api/orders/:id", async (req, res) => {
  try {
    const result = await callOrderApi({
      action: "adminGetDetail",
      data: { _id: req.params.id },
    });
    res.json(result);
  } catch (err) {
    console.error("[GET /api/orders/:id]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.put("/api/orders/:id/status", async (req, res) => {
  try {
    const result = await callOrderApi({
      action: "adminUpdateStatus",
      data: { _id: req.params.id, ...req.body },
    });
    if (result.success) cacheInvalidate("orders:", "stats:", "cms-init");
    res.json(result);
  } catch (err) {
    console.error("[PUT /api/orders/:id/status]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.post("/api/orders/admin-create", async (req, res) => {
  try {
    const result = await callOrderApi({
      action: "adminCreate",
      data: req.body,
    });
    if (result.success) cacheInvalidate("orders:", "stats:", "cms-init");
    res.json(result);
  } catch (err) {
    console.error("[POST /api/orders/admin-create]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

// ── Points (Beast Energy) API ───────────────────────────────────

app.get("/api/points/log/all", async (req, res) => {
  try {
    const result = await callOrderApi({
      action: "adminGetAllPointsLog",
      data: {
        openid: req.query.openid || '',
        page: Number(req.query.page) || 1,
        pageSize: Number(req.query.pageSize) || 30,
      },
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.get("/api/points/:openid/log", async (req, res) => {
  try {
    const result = await callOrderApi({
      action: "adminGetPointsLog",
      data: { openid: req.params.openid, page: Number(req.query.page) || 1 },
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.post("/api/points/:openid/add", async (req, res) => {
  try {
    const result = await callOrderApi({
      action: "adminAddPoints",
      data: { openid: req.params.openid, ...req.body },
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.put("/api/points/:openid/set", async (req, res) => {
  try {
    const result = await callOrderApi({
      action: "adminSetPoints",
      data: { openid: req.params.openid, ...req.body },
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.get("/api/points/:openid", async (req, res) => {
  try {
    const result = await callOrderApi({ action: "adminGetPoints", data: { openid: req.params.openid } });
    res.json(result);
  } catch (err) {
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

// ── Shipping API ────────────────────────────────────────────────

async function callShippingApi(body) {
  return callCloudFunction("shippingApi", body);
}

app.get("/api/shipping", async (req, res) => {
  try {
    const result = await callShippingApi({ action: "getRules" });
    res.json(result);
  } catch (err) {
    console.error("[GET /api/shipping]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.post("/api/shipping/init-defaults", async (req, res) => {
  try {
    const result = await callShippingApi({ action: "initDefaults" });
    res.json(result);
  } catch (err) {
    console.error("[POST /api/shipping/init-defaults]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.post("/api/shipping", async (req, res) => {
  try {
    const result = await callShippingApi({ action: "addRule", data: req.body });
    res.json(result);
  } catch (err) {
    console.error("[POST /api/shipping]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.put("/api/shipping/:id", async (req, res) => {
  try {
    const result = await callShippingApi({
      action: "updateRule",
      data: { _id: req.params.id, ...req.body },
    });
    res.json(result);
  } catch (err) {
    console.error("[PUT /api/shipping/:id]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.post("/api/shipping/batch-add", async (req, res) => {
  try {
    const result = await callShippingApi({ action: "batchAdd", data: req.body });
    res.json(result);
  } catch (err) {
    console.error("[POST /api/shipping/batch-add]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.delete("/api/shipping/all", async (req, res) => {
  try {
    const result = await callShippingApi({ action: "deleteAll" });
    res.json(result);
  } catch (err) {
    console.error("[DELETE /api/shipping/all]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.delete("/api/shipping/:id", async (req, res) => {
  try {
    const result = await callShippingApi({
      action: "deleteRule",
      data: { _id: req.params.id },
    });
    res.json(result);
  } catch (err) {
    console.error("[DELETE /api/shipping/:id]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

// ── Users API ───────────────────────────────────────────────────

app.get("/api/users", async (req, res) => {
  try {
    const { page, pageSize, keyword } = req.query;
    const cacheKey = `users:${page || 1}:${pageSize || 20}:${keyword || ""}`;
    const cached = cacheGet(cacheKey);
    if (cached) return res.json(cached);

    const result = await callOrderApi({
      action: "adminGetUsers",
      data: {
        page: page ? Number(page) : 1,
        pageSize: pageSize ? Number(pageSize) : 20,
        keyword: keyword || "",
      },
    });

    if (result.success && result.data && result.data.list) {
      const avatarIds = [];
      result.data.list.forEach((u) => {
        if (u.avatarUrl && u.avatarUrl.startsWith("cloud://"))
          avatarIds.push(u.avatarUrl);
      });
      if (avatarIds.length > 0) {
        const urlMap = await getTempFileURLs(avatarIds);
        result.data.list.forEach((u) => {
          if (u.avatarUrl && urlMap[u.avatarUrl])
            u.avatarTempUrl = urlMap[u.avatarUrl];
        });
      }
    }

    if (result.success) cacheSet(cacheKey, result, CACHE_TTL.users);
    res.json(result);
  } catch (err) {
    console.error("[GET /api/users]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

// ── Payment API ─────────────────────────────────────────────────

async function callPaymentApi(body) {
  return callCloudFunction('paymentApi', body);
}

app.get('/api/payment/exchange-rate', async (req, res) => {
  try {
    const result = await callPaymentApi({ action: 'getExchangeRate', data: {} });
    res.json(result);
  } catch (err) {
    console.error('[GET /api/payment/exchange-rate]', err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.post('/api/payment/query', async (req, res) => {
  try {
    const result = await callPaymentApi({
      action: 'adminQueryOmipay',
      data: req.body,
    });
    res.json(result);
  } catch (err) {
    console.error('[POST /api/payment/query]', err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.post('/api/payment/mock-confirm', async (req, res) => {
  try {
    const result = await callPaymentApi({
      action: 'adminQueryOmipay',
      data: { ...req.body, mockConfirm: true },
    });
    res.json(result);
  } catch (err) {
    console.error('[POST /api/payment/mock-confirm]', err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.post('/api/payment/refund', async (req, res) => {
  try {
    const result = await callPaymentApi({
      action: 'adminRefund',
      data: req.body,
    });
    res.json(result);
  } catch (err) {
    console.error('[POST /api/payment/refund]', err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.post('/api/payment/refund-points', async (req, res) => {
  try {
    const result = await callCloudFunction('orderApi', {
      action: 'refundPointsOrder',
      data: { orderId: req.body.orderId, adminUser: req.body.adminUser || 'admin' },
    });
    res.json(result);
  } catch (err) {
    console.error('[POST /api/payment/refund-points]', err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.post('/api/payment/webhook', async (req, res) => {
  try {
    const result = await callPaymentApi({
      action: 'webhook',
      data: req.body,
    });
    res.json(result);
  } catch (err) {
    console.error('[POST /api/payment/webhook]', err.message);
    res.json({ return_code: 'FAIL' });
  }
});

// ── Order Maintenance API ────────────────────────────────────────

app.post('/api/orders/auto-close-expired', async (req, res) => {
  try {
    const result = await callCloudFunction('orderApi', {
      action: 'autoCloseExpiredOrders',
      data: { timeoutMinutes: req.body.timeoutMinutes || 30 },
    });
    res.json(result);
  } catch (err) {
    console.error('[POST /api/orders/auto-close-expired]', err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.post('/api/orders/auto-complete-received', async (req, res) => {
  try {
    const result = await callCloudFunction('orderApi', {
      action: 'autoCompleteReceivedOrders',
      data: { days: req.body.days || 14 },
    });
    res.json(result);
  } catch (err) {
    console.error('[POST /api/orders/auto-complete-received]', err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

app.post('/api/payment/query-refund', async (req, res) => {
  try {
    const result = await callPaymentApi({
      action: 'queryRefund',
      data: req.body,
    });
    res.json(result);
  } catch (err) {
    console.error('[POST /api/payment/query-refund]', err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

// ── Stats API ───────────────────────────────────────────────────

app.get("/api/stats", async (req, res) => {
  try {
    const cached = cacheGet("stats:overview");
    if (cached) return res.json(cached);
    const result = await callCloudFunction("productApi", {
      action: "getStats",
    });
    if (result.success) cacheSet("stats:overview", result, CACHE_TTL.stats);
    res.json(result);
  } catch (err) {
    console.error("[GET /api/stats]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

// ── File Upload to Cloud Storage ────────────────────────────────

app.post("/api/upload", upload.single("file"), async (req, res) => {
  try {
    if (!req.file)
      return res
        .status(400)
        .json({ success: false, errMsg: "No file uploaded" });

    let cloudPath = req.body.cloudPath;
    if (!cloudPath)
      return res
        .status(400)
        .json({ success: false, errMsg: "Missing cloudPath" });

    let fileBuffer = req.file.buffer;
    let fileMime = req.file.mimetype;
    let fileName = req.file.originalname;
    const isImage = /^image\/(jpeg|jpg|png|gif|bmp|tiff)$/i.test(fileMime);

    if (isImage) {
      try {
        const originalSize = fileBuffer.length;
        fileBuffer = await sharp(fileBuffer).webp({ quality: 85 }).toBuffer();
        fileMime = "image/webp";
        fileName = fileName.replace(/\.[^.]+$/, ".webp");
        cloudPath = cloudPath.replace(/\.[^.]+$/, ".webp");
        console.log(
          `[Upload] WebP: ${originalSize} → ${fileBuffer.length} bytes`,
        );
      } catch (convErr) {
        console.warn("[Upload] WebP conversion failed:", convErr.message);
      }
    }

    const uploadToken = await getAccessToken();
    const uploadTokenQs = uploadToken ? `?access_token=${uploadToken}` : "";
    const credUrl = `${WX_API}/tcb/uploadfile${uploadTokenQs}`;
    const credRes = await fetch(credUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ env: CLOUD_ENV, path: cloudPath }),
    });
    const cred = await credRes.json();

    if (cred.errcode && cred.errcode !== 0) {
      throw new Error(
        `Upload credential error: ${cred.errcode} ${cred.errmsg}`,
      );
    }

    console.log("[Upload] Got credentials, file_id:", cred.file_id);

    const cosForm = new FormDataNode();
    cosForm.append("key", cloudPath);
    cosForm.append("Signature", cred.authorization);
    cosForm.append("x-cos-security-token", cred.token);
    cosForm.append("x-cos-meta-fileid", cred.cos_file_id);
    cosForm.append("file", fileBuffer, {
      filename: fileName,
      contentType: fileMime,
      knownLength: fileBuffer.length,
    });

    const cosBody = cosForm.getBuffer();
    const cosHeaders = cosForm.getHeaders();

    const uploadRes = await fetch(cred.url, {
      method: "POST",
      body: cosBody,
      headers: cosHeaders,
    });

    if (!uploadRes.ok) {
      const errText = await uploadRes.text();
      throw new Error(
        `COS upload failed: ${uploadRes.status} ${errText.slice(0, 200)}`,
      );
    }

    console.log("[Upload] Success, fileID:", cred.file_id);
    res.json({ success: true, data: { fileID: cred.file_id, cloudPath } });
  } catch (err) {
    console.error("[POST /api/upload] Error:", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

// ── Delete Cloud Files ──────────────────────────────────────────

app.post("/api/delete-files", async (req, res) => {
  try {
    const { fileIds } = req.body;
    const result = await callCloudFunction("productApi", {
      action: "deleteFiles",
      data: { fileIds },
    });
    res.json(result);
  } catch (err) {
    console.error("[POST /api/delete-files]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

// ── Resolve cloud:// fileIDs → temp HTTPS URLs ─────────────────

app.post("/api/resolve-urls", async (req, res) => {
  try {
    const { fileIds, forceRefresh } = req.body;
    if (!Array.isArray(fileIds) || fileIds.length === 0) {
      return res.json({ success: true, data: {} });
    }
    if (forceRefresh) {
      fileIds.forEach((fid) => _urlCache.delete(fid));
    }
    const urlMap = await getTempFileURLs(fileIds);
    res.json({ success: true, data: urlMap });
  } catch (err) {
    console.error("[POST /api/resolve-urls]", err.message);
    res.status(500).json({ success: false, errMsg: err.message });
  }
});

// ── Serve Frontend (Production) ──────────────────────────────────

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distPath = path.join(__dirname, "..", "dist");

app.use(express.static(distPath));

app.get("/{*splat}", (req, res) => {
  res.sendFile(path.join(distPath, "index.html"));
});

// ── Start ───────────────────────────────────────────────────────

const PORT = process.env.PORT || Number(API_PORT);

app.listen(PORT, () => {
  console.log(`[Server] Running on http://localhost:${PORT}`);
  console.log(`[Server] Cloud env: ${CLOUD_ENV}`);
  console.log(`[Server] Auth mode: ${WX_APPID ? "access_token" : "云调用 (no token)"}`);
});
