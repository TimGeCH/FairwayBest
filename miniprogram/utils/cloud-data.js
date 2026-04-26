/**
 * Cloud database access layer - replaces mock-data.js
 *
 * READ operations: batchInit cloud function (single call returns all initial data)
 *   - First load: one cloud function call fetches products, ads, categories, etc.
 *   - Subsequent reads: in-memory cache
 *   - wx.storage cache: survives cold starts (TTL: 30 minutes)
 * WRITE operations: via productApi cloud function (admin privileges, validation)
 */

var PRODUCTS_CACHE_KEY = 'fw_products_cache';
var INIT_CACHE_KEY = 'fw_init_cache';
var PRODUCTS_CACHE_TTL = 30 * 60 * 1000;

var _db = null;
var _productCache = null;
var _initCache = null;
var _initPromise = null;

var _urlCache = {};
var _reverseUrlCache = {};

function toFileId(url) {
  if (!url) return '';
  if (url.indexOf('cloud://') === 0) return url;
  return _reverseUrlCache[url] || url;
}

function _getProductImageMap() {
  var map = {};
  if (_productCache) {
    _productCache.forEach(function (p) {
      if (p.id && p.image) map[p.id] = p.image;
    });
  }
  return map;
}

function _freshImage(storedUrl, productNumId, imageMap) {
  if (imageMap && productNumId && imageMap[productNumId]) {
    return imageMap[productNumId];
  }
  if (storedUrl && _urlCache[storedUrl]) return _urlCache[storedUrl];
  return storedUrl || '';
}

function _fetchTempUrlBatch(fileList) {
  return new Promise(function (resolve) {
    wx.cloud.getTempFileURL({
      fileList: fileList,
      success: function (res) {
        (res.fileList || []).forEach(function (item) {
          if (item.tempFileURL) {
            _urlCache[item.fileID] = item.tempFileURL;
            _reverseUrlCache[item.tempFileURL] = item.fileID;
          }
        });
        resolve();
      },
      fail: function (err) {
        console.warn('[cloud-data] getTempFileURL batch failed:', err);
        resolve();
      },
    });
  });
}

function _getDb() {
  if (!_db) {
    _db = wx.cloud.database();
  }
  return _db;
}

function _callProductApi(action, data) {
  return wx.cloud.callFunction({
    name: 'productApi',
    data: { action: action, data: data },
  }).then(function (res) {
    var result = res.result;
    if (!result.success) {
      throw new Error(result.errMsg || 'Cloud function error');
    }
    return result.data;
  });
}

function _invalidateCache() {
  _productCache = null;
  _initCache = null;
  _initPromise = null;
  try { wx.removeStorageSync(PRODUCTS_CACHE_KEY); } catch (e) {}
  try { wx.removeStorageSync(INIT_CACHE_KEY); } catch (e) {}
}

// ── Image URL resolution: cloud:// fileID → temp HTTPS URL ──────
// Uses a session-level _urlCache so the same fileID is never re-requested
// across multiple product-cache misses within one app session.

function _applyUrlCache(products) {
  return products.map(function (p) {
    var np = Object.assign({}, p);
    if (np.image && _urlCache[np.image]) np.image = _urlCache[np.image];
    if (Array.isArray(np.detailImages)) {
      np.detailImages = np.detailImages.map(function (fid) {
        return _urlCache[fid] || fid;
      });
    }
    return np;
  });
}

function _resolveProductImages(products) {
  // Collect only fileIDs not already in the URL cache
  var toFetch = [];
  products.forEach(function (p) {
    if (p.image && p.image.indexOf('cloud://') === 0 && !_urlCache[p.image]) {
      toFetch.push(p.image);
    }
    if (Array.isArray(p.detailImages)) {
      p.detailImages.forEach(function (fid) {
        if (fid && fid.indexOf('cloud://') === 0 && !_urlCache[fid]) toFetch.push(fid);
      });
    }
  });

  // Deduplicate
  var unique = toFetch.filter(function (fid, i, arr) { return arr.indexOf(fid) === i; });

  if (unique.length === 0) {
    console.log('[cloud-data] all image URLs from cache — 0 downloads');
    return Promise.resolve(_applyUrlCache(products));
  }

  console.log('[cloud-data] fetching ' + unique.length + ' new temp URL(s)');

  // getTempFileURL has a max of 50 files per call — batch if needed
  var BATCH_SIZE = 50;
  var batches = [];
  for (var i = 0; i < unique.length; i += BATCH_SIZE) {
    batches.push(unique.slice(i, i + BATCH_SIZE));
  }

  var chain = Promise.resolve();
  batches.forEach(function (batch) {
    chain = chain.then(function () { return _fetchTempUrlBatch(batch); });
  });
  return chain.then(function () { return _applyUrlCache(products); });
}

// ── Batch Init (single cloud function call for all data) ────────

function _runBatchInit() {
  if (_initPromise) return _initPromise;

  if (!_initCache) {
    try {
      var stored = wx.getStorageSync(INIT_CACHE_KEY);
      if (stored && stored.ts && (Date.now() - stored.ts) < PRODUCTS_CACHE_TTL) {
        _initCache = stored.data;
        console.log('[cloud-data] init from storage cache');
      }
    } catch (e) {}
  }

  if (_initCache) {
    _applyInitCache(_initCache);
    return Promise.resolve(_initCache);
  }

  console.log('[cloud-data] calling batchInit...');
  var t0 = Date.now();
  _initPromise = _callProductApi('batchInit', {})
    .then(function (data) {
      console.log('[cloud-data] batchInit done in ' + (Date.now() - t0) + 'ms');
      _initCache = data;
      _applyInitCache(data);
      try {
        wx.setStorageSync(INIT_CACHE_KEY, { data: data, ts: Date.now() });
      } catch (e) {}
      _initPromise = null;
      return data;
    })
    .catch(function (err) {
      console.error('[cloud-data] batchInit failed:', err);
      _initPromise = null;
      return null;
    });
  return _initPromise;
}

function _applyInitCache(data) {
  if (!data) return;
  if (data.products) {
    var products = data.products.map(function (p) {
      var np = Object.assign({}, p);
      if (np.imageUrl) {
        _urlCache[np.image] = np.imageUrl;
        _reverseUrlCache[np.imageUrl] = np.image;
        np.image = np.imageUrl;
      }
      return np;
    });
    _productCache = products;
    try {
      wx.setStorageSync(PRODUCTS_CACHE_KEY, { data: _productCache, ts: Date.now() });
    } catch (e) {}
  }
  if (data.ads) {
    data.ads.forEach(function (a) {
      if (a.imageUrl && a.image) {
        _urlCache[a.image] = a.imageUrl;
        _reverseUrlCache[a.imageUrl] = a.image;
      }
    });
  }
  if (data.categories) {
    data.categories.forEach(function (c) {
      if (c.iconUrl && c.icon) {
        _urlCache[c.icon] = c.iconUrl;
        _reverseUrlCache[c.iconUrl] = c.icon;
      }
    });
  }
  if (data.labels) {
    _labelsCache = data.labels.filter(function (l) { return l.isActive !== false; });
  }
}

// ── READ (via batchInit, fallback to direct DB) ─────────────────

function getAllProducts(forceRefresh) {
  if (_productCache && !forceRefresh) {
    return Promise.resolve(_productCache);
  }

  if (!forceRefresh) {
    try {
      var stored = wx.getStorageSync(PRODUCTS_CACHE_KEY);
      if (stored && stored.ts && (Date.now() - stored.ts) < PRODUCTS_CACHE_TTL) {
        _productCache = stored.data;
        console.log('[cloud-data] products from storage cache (' + stored.data.length + ' items)');
        return Promise.resolve(_productCache);
      }
    } catch (e) {}
  }

  return _runBatchInit().then(function (data) {
    if (_productCache && _productCache.length > 0) {
      return _productCache;
    }
    return _fallbackFetchProducts();
  });
}

function _fallbackFetchProducts() {
  console.log('[cloud-data] fallback: fetching products from DB directly');
  var BATCH = 20;
  var LIST_FIELD = {
    _id: true, id: true, name: true, price: true, salePrice: true, unit: true,
    category: true, brand: true, labels: true, image: true, images: true,
    inCarousel: true, isListed: true, isNew: true, isHot: true, isFeatured: true,
    stock: true, createdAt: true,
  };

  function fetchBatch(skip) {
    return _getDb()
      .collection('products')
      .field(LIST_FIELD)
      .orderBy('id', 'asc')
      .skip(skip)
      .limit(BATCH)
      .get()
      .then(function (res) { return res.data || []; });
  }

  function fetchAll() {
    var all = [];
    function next(skip) {
      return fetchBatch(skip).then(function (batch) {
        all = all.concat(batch);
        if (batch.length < BATCH) return all;
        return next(skip + BATCH);
      });
    }
    return next(0);
  }

  return fetchAll()
    .then(function (data) {
      var listed = data.filter(function (p) { return p.isListed !== false; });
      return _resolveProductImages(listed);
    })
    .then(function (products) {
      _productCache = products;
      try {
        wx.setStorageSync(PRODUCTS_CACHE_KEY, { data: _productCache, ts: Date.now() });
      } catch (e) {}
      console.log('[cloud-data] products fetched from DB (' + _productCache.length + ' items)');
      return _productCache;
    })
    .catch(function (err) {
      console.warn('[cloud-data] products fetch failed:', err.errCode || err.message);
      return _productCache || [];
    });
}

function getCarouselProducts() {
  return getAllProducts().then(function (products) {
    return products.filter(function (p) { return p.inCarousel; });
  });
}

function getProductsByFilter(filterKey) {
  return getAllProducts().then(function (products) {
    return products.filter(function (p) { return p[filterKey]; });
  });
}

function getProductsByCategory(categoryValue) {
  return getAllProducts().then(function (products) {
    return products.filter(function (p) { return p.category === categoryValue; });
  });
}

function getProductById(id) {
  return getAllProducts().then(function (products) {
    var numId = Number(id);
    return products.find(function (p) {
      return p.id === numId || p.id === id || p._id === id;
    }) || null;
  });
}

// Always fetches fresh from DB — used by product detail page to show latest data
// (bypasses the products-list cache which may be stale after admin edits)
function getProductByIdFresh(id) {
  var numId = Number(id);
  var query;
  if (!isNaN(numId)) {
    query = _getDb().collection('products').where({ id: numId }).limit(1).get()
      .then(function (res) { return res.data || []; });
  } else {
    query = _getDb().collection('products').doc(id).get()
      .then(function (res) { return res.data ? [res.data] : []; })
      .catch(function () { return []; });
  }
  return query.then(function (products) {
    if (products.length === 0) {
      // Fallback to cached list
      return getProductById(id);
    }
    return _resolveProductImages(products).then(function (resolved) {
      return resolved[0] || null;
    });
  });
}

// Resolves cloud:// fileIDs inside an HTML string (description) to temp HTTPS URLs.
// Also injects responsive inline styles so content wraps correctly inside <rich-text>.
function resolveHtmlImages(html) {
  if (!html) return Promise.resolve('');

  var cloudPattern = /src="(cloud:\/\/[^"]+)"/g;
  var toFetch = [];
  var match;
  while ((match = cloudPattern.exec(html)) !== null) {
    var fid = match[1];
    if (!_urlCache[fid]) toFetch.push(fid);
  }

  var unique = toFetch.filter(function (fid, i, arr) { return arr.indexOf(fid) === i; });

  function applyToHtml(h) {
    // Replace cloud:// with temp HTTPS URLs
    var resolved = h.replace(/src="(cloud:\/\/[^"]+)"/g, function (_, fid) {
      return 'src="' + (_urlCache[fid] || fid) + '"';
    });
    // Make all images responsive — prevents horizontal overflow in rich-text
    resolved = resolved.replace(/<img([^>]*?)>/gi, function (_, attrs) {
      // Remove any existing width/height attributes that force fixed size
      var cleaned = attrs.replace(/\s*(width|height)\s*=\s*["']?[^"'\s>]*["']?/gi, '');
      return '<img' + cleaned + ' style="max-width:100%;width:auto;height:auto;display:block;">';
    });
    return resolved;
  }

  if (unique.length === 0) return Promise.resolve(applyToHtml(html));

  return new Promise(function (resolve) {
    wx.cloud.getTempFileURL({
      fileList: unique,
      success: function (res) {
        (res.fileList || []).forEach(function (item) {
          if (item.tempFileURL) _urlCache[item.fileID] = item.tempFileURL;
        });
        resolve(applyToHtml(html));
      },
      fail: function () { resolve(applyToHtml(html)); },
    });
  });
}

// ── USER LOGIN / UPSERT ─────────────────────────────────────────
// Note: initial user creation is now handled by the login cloud function
// (which has admin privileges and can create the collection).
// loginUser() here is kept for any future client-side re-sync needs.
function loginUser() {
  var db = _getDb();
  return db.collection('users').limit(1).get()
    .then(function (res) {
      if (res.data && res.data.length > 0) {
        var existing = res.data[0];
        return db.collection('users').doc(existing._id).update({
          data: { lastLoginAt: db.serverDate() },
        }).then(function () {
          console.log('[cloud-data] returning user, lastLoginAt updated');
          return existing;
        });
      }
      return db.collection('users').add({
        data: {
          nickname: '',
          avatarUrl: '',
          points: 0,
          balance: 0,
          createdAt: db.serverDate(),
          lastLoginAt: db.serverDate(),
        },
      }).then(function (addRes) {
        console.log('[cloud-data] new user created, _id:', addRes._id);
        return { _id: addRes._id, nickname: '', avatarUrl: '', points: 0, balance: 0 };
      });
    })
    .catch(function (err) {
      console.warn('[cloud-data] loginUser failed:', err.errMsg || err.message || err);
      return null;
    });
}

// ── USER PROFILE ─────────────────────────────────────────────────
// Reads the current user's record from the users collection.
// _openid filtering is automatic on the miniprogram client side.

function getUserProfile() {
  return _getDb().collection('users').limit(1).get()
    .then(function (res) {
      return (res.data && res.data[0]) || null;
    })
    .catch(function (err) {
      console.warn('[cloud-data] getUserProfile failed:', err);
      return null;
    });
}

function updateUserProfile(data) {
  return _getDb().collection('users').limit(1).get()
    .then(function (res) {
      if (!res.data || res.data.length === 0) return;
      return _getDb().collection('users').doc(res.data[0]._id).update({ data: data });
    })
    .catch(function (err) {
      console.warn('[cloud-data] updateUserProfile failed:', err);
    });
}

// ── ADDRESSES ────────────────────────────────────────────────────

function getAddresses() {
  return _getDb().collection('addresses').orderBy('createdAt', 'asc').get()
    .then(function (res) { return res.data || []; })
    .catch(function (err) {
      console.warn('[cloud-data] getAddresses failed:', err);
      return [];
    });
}

function getDefaultAddress() {
  return getAddresses().then(function (list) {
    if (list.length === 0) return null;
    return list.find(function (a) { return a.isDefault; }) || list[0];
  });
}

function addAddress(data) {
  var db = _getDb();
  return db.collection('addresses').add({
    data: Object.assign({}, data, { createdAt: db.serverDate() }),
  });
}

function updateAddress(id, data) {
  return _getDb().collection('addresses').doc(id).update({ data: data });
}

function deleteAddress(id) {
  return _getDb().collection('addresses').doc(id).remove();
}

// Sets one address as default; clears isDefault on all others.
function setDefaultAddress(targetId) {
  return _getDb().collection('addresses').get()
    .then(function (res) {
      var tasks = (res.data || []).map(function (addr) {
        return _getDb().collection('addresses').doc(addr._id).update({
          data: { isDefault: addr._id === targetId },
        });
      });
      return Promise.all(tasks);
    });
}

// ── FAVORITES ────────────────────────────────────────────────────

function getFavorites() {
  return Promise.all([
    _getDb().collection('favorites').orderBy('createdAt', 'desc').get(),
    getAllProducts(false),
  ]).then(function (results) {
    var list = results[0].data || [];
    if (list.length === 0) return list;
    var imageMap = _getProductImageMap();

    var toResolve = [];
    list.forEach(function (f) {
      if (!imageMap[f.productNumId] && f.image && f.image.indexOf('cloud://') === 0 && !_urlCache[f.image]) {
        toResolve.push(f.image);
      }
    });
    var unique = toResolve.filter(function (f, i, a) { return a.indexOf(f) === i; });

    function applyImages() {
      return list.map(function (f) {
        return Object.assign({}, f, { image: _freshImage(f.image, f.productNumId, imageMap) });
      });
    }

    if (unique.length === 0) return applyImages();

    var BATCH_SIZE = 50;
    var batches = [];
    for (var i = 0; i < unique.length; i += BATCH_SIZE) {
      batches.push(unique.slice(i, i + BATCH_SIZE));
    }
    var chain = Promise.resolve();
    batches.forEach(function (batch) {
      chain = chain.then(function () { return _fetchTempUrlBatch(batch); });
    });
    return chain.then(applyImages);
  }).catch(function (err) {
    console.warn('[cloud-data] getFavorites failed:', err);
    return [];
  });
}

// Checks if a product (by numeric id) is in favorites.
// Returns the favorite doc _id if found, null otherwise.
function checkFavorite(productNumId) {
  return _getDb().collection('favorites')
    .where({ productNumId: Number(productNumId) })
    .limit(1).get()
    .then(function (res) {
      return (res.data && res.data[0] && res.data[0]._id) || null;
    })
    .catch(function () { return null; });
}

// Saves a product snapshot to favorites; stores productNumId for navigation.
function addFavorite(product) {
  var db = _getDb();
  return db.collection('favorites').add({
    data: {
      productId: product._id,
      productNumId: product.id,
      name: product.name,
      price: product.price,
      image: toFileId(product.image || (Array.isArray(product.images) && product.images[0]) || ''),
      createdAt: db.serverDate(),
    },
  });
}

function removeFavorite(favoriteId) {
  return _getDb().collection('favorites').doc(favoriteId).remove();
}

// ── CART (cloud DB persistence) ──────────────────────────────────

var CART_COLLECTION = 'carts';

function getCartItems() {
  return Promise.all([
    _getDb().collection(CART_COLLECTION).orderBy('updatedAt', 'desc').limit(100).get(),
    getAllProducts(false),
  ]).then(function (results) {
    var list = results[0].data || [];
    if (list.length === 0) return list;
    var imageMap = _getProductImageMap();

    var toResolve = [];
    list.forEach(function (c) {
      if (!imageMap[c.productNumId] && c.image && c.image.indexOf('cloud://') === 0 && !_urlCache[c.image]) {
        toResolve.push(c.image);
      }
    });
    var unique = toResolve.filter(function (f, i, a) { return a.indexOf(f) === i; });

    function applyImages() {
      return list.map(function (c) {
        return Object.assign({}, c, { image: _freshImage(c.image, c.productNumId, imageMap) });
      });
    }

    if (unique.length === 0) return applyImages();

    var BATCH_SIZE = 50;
    var batches = [];
    for (var i = 0; i < unique.length; i += BATCH_SIZE) {
      batches.push(unique.slice(i, i + BATCH_SIZE));
    }
    var chain = Promise.resolve();
    batches.forEach(function (batch) {
      chain = chain.then(function () { return _fetchTempUrlBatch(batch); });
    });
    return chain.then(applyImages);
  }).catch(function (err) {
    console.warn('[cloud-data] getCartItems failed:', err);
    return [];
  });
}

function upsertCartItem(item) {
  var db = _getDb();
  return db.collection(CART_COLLECTION)
    .where({ cartItemId: item.cartItemId })
    .limit(1)
    .get()
    .then(function (res) {
      if (res.data && res.data.length > 0) {
        var existing = res.data[0];
        return db.collection(CART_COLLECTION).doc(existing._id).update({
          data: {
            quantity: existing.quantity + 1,
            updatedAt: db.serverDate(),
          },
        });
      }
      return db.collection(CART_COLLECTION).add({
        data: {
          productId: item._id || '',
          productNumId: item.id,
          name: item.name,
          price: item.price,
          category: item.category || '',
          image: toFileId(item.image || ''),
          variant: item.variant || null,
          variantPath: item.variantPath || null,
          variantLabel: item.variantLabel || '',
          cartItemId: item.cartItemId,
          quantity: item.quantity || 1,
          createdAt: db.serverDate(),
          updatedAt: db.serverDate(),
        },
      });
    })
    .catch(function (err) {
      console.warn('[cloud-data] upsertCartItem failed:', err);
    });
}

function updateCartItemQty(cartItemId, quantity) {
  var db = _getDb();
  return db.collection(CART_COLLECTION)
    .where({ cartItemId: cartItemId })
    .limit(1)
    .get()
    .then(function (res) {
      if (!res.data || res.data.length === 0) return;
      return db.collection(CART_COLLECTION).doc(res.data[0]._id).update({
        data: { quantity: quantity, updatedAt: db.serverDate() },
      });
    })
    .catch(function (err) {
      console.warn('[cloud-data] updateCartItemQty failed:', err);
    });
}

function removeCartItem(cartItemId) {
  var db = _getDb();
  return db.collection(CART_COLLECTION)
    .where({ cartItemId: cartItemId })
    .limit(1)
    .get()
    .then(function (res) {
      if (!res.data || res.data.length === 0) return;
      return db.collection(CART_COLLECTION).doc(res.data[0]._id).remove();
    })
    .catch(function (err) {
      console.warn('[cloud-data] removeCartItem failed:', err);
    });
}

function clearCartItems() {
  var db = _getDb();
  return db.collection(CART_COLLECTION)
    .limit(100)
    .get()
    .then(function (res) {
      var list = res.data || [];
      if (list.length === 0) return;
      var tasks = list.map(function (doc) {
        return db.collection(CART_COLLECTION).doc(doc._id).remove();
      });
      return Promise.all(tasks);
    })
    .catch(function (err) {
      console.warn('[cloud-data] clearCartItems failed:', err);
    });
}

// ── ORDERS ───────────────────────────────────────────────────────

function _callOrderApi(action, data) {
  return wx.cloud.callFunction({
    name: 'orderApi',
    data: { action: action, data: data },
  }).then(function (res) {
    var result = res.result;
    if (!result.success) {
      throw new Error(result.errMsg || 'Order API error');
    }
    return result.data;
  });
}

function createOrder(orderData) {
  return _callOrderApi('create', orderData);
}

function getOrders(status) {
  return Promise.all([
    _callOrderApi('getMyOrders', { status: status || 'all' }),
    getAllProducts(false),
  ]).then(function (results) {
    var list = results[0];
    if (!Array.isArray(list) || list.length === 0) return list || [];
    var imageMap = _getProductImageMap();

    var toFetch = [];
    list.forEach(function (o) {
      (o.items || []).forEach(function (item) {
        if (!imageMap[item.productNumId] && item.image && item.image.indexOf('cloud://') === 0 && !_urlCache[item.image]) {
          toFetch.push(item.image);
        }
      });
    });
    var unique = toFetch.filter(function (f, i, a) { return a.indexOf(f) === i; });

    function applyImages() {
      return list.map(function (order) {
        var o = Object.assign({}, order);
        if (Array.isArray(o.items)) {
          o.items = o.items.map(function (item) {
            var ni = Object.assign({}, item);
            ni.image = _freshImage(ni.image, ni.productNumId, imageMap);
            return ni;
          });
        }
        return o;
      });
    }

    if (unique.length === 0) return applyImages();

    var BATCH_SIZE = 50;
    var batches = [];
    for (var bi = 0; bi < unique.length; bi += BATCH_SIZE) {
      batches.push(unique.slice(bi, bi + BATCH_SIZE));
    }
    var chain = Promise.resolve();
    batches.forEach(function (batch) {
      chain = chain.then(function () { return _fetchTempUrlBatch(batch); });
    });
    return chain.then(applyImages);
  }).catch(function (err) {
    console.warn('[cloud-data] getOrders failed:', err);
    return [];
  });
}

function getOrderDetail(orderId) {
  return Promise.all([
    _callOrderApi('getDetail', { _id: orderId }),
    getAllProducts(false),
  ]).then(function (results) {
    var order = results[0];
    if (!order) return order;
    var imageMap = _getProductImageMap();
    if (Array.isArray(order.items)) {
      order.items = order.items.map(function (item) {
        var ni = Object.assign({}, item);
        ni.image = _freshImage(ni.image, ni.productNumId, imageMap);
        return ni;
      });
    }
    return order;
  });
}

function cancelOrder(orderId) {
  return _callOrderApi('cancel', { _id: orderId });
}

function confirmReceipt(orderId) {
  return _callOrderApi('confirmReceipt', { _id: orderId });
}

function getMyPoints() {
  return _callOrderApi('getMyPoints', {}).then(function (data) {
    return (data && data.points) || 0;
  });
}

function payWithPoints(orderId) {
  return _callOrderApi('payWithPoints', { orderId: orderId });
}

function updateOrderDelivery(orderId, deliveryMethod, address) {
  return _callOrderApi('updateDelivery', {
    _id: orderId,
    deliveryMethod: deliveryMethod,
    address: address || null,
  });
}

// ── PAYMENT ─────────────────────────────────────────────────────

function _callPaymentApi(action, data) {
  return wx.cloud.callFunction({
    name: 'paymentApi',
    data: { action: action, data: data },
  }).then(function (res) {
    var result = res.result;
    if (!result.success) {
      throw new Error(result.errMsg || 'Payment API error');
    }
    return result.data;
  });
}

function createPayment(orderId) {
  return _callPaymentApi('createPayment', { orderId: orderId });
}

function queryPaymentStatus(orderId) {
  return _callPaymentApi('queryPaymentStatus', { orderId: orderId });
}

function getExchangeRate() {
  return _callPaymentApi('getExchangeRate', {});
}

// ── WRITE (via cloud function) ──────────────────────────────────

function createProduct(data) {
  return _callProductApi('create', data).then(function (result) {
    _invalidateCache();
    return result;
  });
}

function updateProduct(data) {
  return _callProductApi('update', data).then(function (result) {
    _invalidateCache();
    return result;
  });
}

function deleteProduct(_id) {
  return _callProductApi('delete', { _id: _id }).then(function (result) {
    _invalidateCache();
    return result;
  });
}

function listProducts(params) {
  return _callProductApi('list', params);
}

// Static fallback data for collections not yet in the database

// Removed hardcoded announcements — now fetched from DB via getAnnouncements()
var announcements = [];

var specialCategories = [
  { id: 'new', name: '新品上市', filterKey: 'isNew' },
  { id: 'hot', name: '热门推荐', filterKey: 'isHot' },
  { id: 'featured', name: '精选商品', filterKey: 'isFeatured' },
];

// Fallback if cloud call fails
var _defaultCategories = [
  { id: 'clubs', name: '球杆', value: '球杆' },
  { id: 'apparel', name: '服饰', value: '服饰' },
  { id: 'accessories', name: '配件', value: '配件' },
  { id: 'custom', name: '定制', value: '定制' },
  { id: 'services', name: '服务', value: '服务' },
];

var _defaultBrands = [];

// Keep a reference for legacy code that reads cloudData.categories synchronously
var categories = _defaultCategories;

// Fetch active announcements from DB, returns array of text strings for the banner
function getAnnouncements() {
  return _runBatchInit().then(function (data) {
    if (data && data.announcements) return data.announcements;
    return _callProductApi('getAnnouncements', {})
      .then(function (data) {
        var list = Array.isArray(data) ? data : [];
        return list
          .filter(function (a) { return a.active !== false; })
          .map(function (a) { return a.text || ''; })
          .filter(Boolean);
      });
  }).catch(function (err) {
    console.warn('[cloud-data] getAnnouncements failed:', err);
    return [];
  });
}

function getAds() {
  return _runBatchInit().then(function (data) {
    if (data && data.ads) {
      var active = data.ads.filter(function (a) { return a.active !== false; });
      return active.map(function (a) {
        var ad = Object.assign({}, a);
        if (ad.imageUrl) ad.image = ad.imageUrl;
        else if (ad.image && _urlCache[ad.image]) ad.image = _urlCache[ad.image];
        return ad;
      });
    }
    return _callProductApi('getAds', {})
      .then(function (data) {
        var list = Array.isArray(data) ? data : [];
        var active = list.filter(function (a) { return a.active !== false; });
        if (active.length === 0) return active;
        var placeholders = active.map(function (a) {
          return { image: a.image, images: [], detailImages: [] };
        });
        return _resolveProductImages(placeholders).then(function (resolved) {
          return active.map(function (a, i) {
            return Object.assign({}, a, { image: resolved[i].image });
          });
        });
      });
  }).catch(function (err) {
    console.warn('[cloud-data] getAds failed:', err);
    return [];
  });
}

function getCategories() {
  return _runBatchInit().then(function (data) {
    if (data && data.categories && data.categories.length > 0) {
      var result = data.categories.map(function (c) {
        var icon = c.iconUrl || _urlCache[c.icon] || c.icon || '';
        return {
          id: String(c._id || c.id),
          name: c.name,
          value: c.name,
          icon: icon,
        };
      });
      if (result.length > 0) categories = result;
      return result;
    }
    return _fallbackGetCategories();
  }).catch(function (err) {
    console.warn('[cloud-data] getCategories failed:', err);
    return _defaultCategories;
  });
}

function _fallbackGetCategories() {
  return _callProductApi('getCategories', {})
    .then(function (data) {
      var list = Array.isArray(data) ? data : (data.list || []);
      var result = list.map(function (c) {
        return {
          id: String(c._id || c.id),
          name: c.name,
          value: c.name,
          icon: c.icon || '',
        };
      });
      if (result.length > 0) categories = result;
      var cats = result.length > 0 ? result : _defaultCategories;

      var iconIds = [];
      cats.forEach(function (c) {
        if (c.icon && c.icon.indexOf('cloud://') === 0 && !_urlCache[c.icon]) {
          iconIds.push(c.icon);
        }
      });
      if (iconIds.length === 0) {
        return cats.map(function (c) {
          return Object.assign({}, c, { icon: _urlCache[c.icon] || c.icon });
        });
      }
      return new Promise(function (resolve) {
        wx.cloud.getTempFileURL({
          fileList: iconIds,
          success: function (res) {
            (res.fileList || []).forEach(function (item) {
              if (item.tempFileURL) _urlCache[item.fileID] = item.tempFileURL;
            });
            resolve(cats.map(function (c) {
              return Object.assign({}, c, { icon: _urlCache[c.icon] || c.icon });
            }));
          },
          fail: function () {
            resolve(cats);
          },
        });
      });
    });
}

function getBrands() {
  return _runBatchInit().then(function (data) {
    if (data && data.brands) {
      var list = Array.isArray(data.brands) ? data.brands : [];
      return list.map(function (b) {
        return {
          id: String(b._id || b.id),
          name: b.name,
          value: b.name,
        };
      });
    }
    return _callProductApi('getBrands', {})
      .then(function (data) {
        var list = Array.isArray(data) ? data : [];
        return list.map(function (b) {
          return {
            id: String(b._id || b.id),
            name: b.name,
            value: b.name,
          };
        });
      });
  }).catch(function (err) {
    console.warn('[cloud-data] getBrands failed:', err);
    return _defaultBrands;
  });
}

var _labelsCache = null;

function getLabels() {
  if (_labelsCache) return Promise.resolve(_labelsCache);
  return _runBatchInit().then(function (data) {
    if (_labelsCache) return _labelsCache;
    if (data && data.labels) {
      _labelsCache = data.labels;
      return _labelsCache;
    }
    return _callProductApi('getLabels', {})
      .then(function (data) {
        var list = Array.isArray(data) ? data : [];
        _labelsCache = list.filter(function (l) { return l.isActive !== false; });
        return _labelsCache;
      });
  }).catch(function (err) {
    console.warn('[cloud-data] getLabels failed:', err);
    return [];
  });
}

function getLabelMap() {
  return getLabels().then(function (labels) {
    var map = {};
    labels.forEach(function (l) { map[l.name] = l; });
    return map;
  });
}

// Combined filter: category (品类) + brand or special flag
function getProductsFiltered(options) {
  return getAllProducts().then(function (products) {
    var result = products;

    if (options.category) {
      result = result.filter(function (p) { return p.category === options.category; });
    }

    if (options.filterKey) {
      result = result.filter(function (p) { return p[options.filterKey]; });
    }

    if (options.brand) {
      result = result.filter(function (p) { return p.brand === options.brand; });
    }

    return result;
  });
}

var userOrders = [];

var mockAddresses = [];

var _defaultFaqs = [
  { id: 1, question: '如何查询订单状态？', answer: '您可以在"我的"页面点击"全部订单"，在订单列表中查看每个订单的实时状态。发货后也可以点击"查看物流"获取详细配送信息。' },
  { id: 2, question: '支持哪些支付方式？', answer: '我们目前支持微信支付和线下转账，所有商品均以澳币 (AUD) 标价结算。' },
  { id: 3, question: '退换货政策是什么？', answer: '商品在不影响二次销售的情况下，支持7天无理由退换货。定制类商品（如球杆定制服务）除质量问题外不支持退换。' },
  { id: 4, question: '发货需要多长时间？', answer: '现货商品通常在支付成功后48小时内发货。预售或定制商品请参考商品详情页的预计发货时间。' },
  { id: 5, question: '如何联系人工客服？', answer: '您可以点击页面下方的"在线客服"按钮，或拨打我们的客服热线。工作时间为周一至周日 9:00-22:00。' },
];

var faqs = _defaultFaqs;

function getSiteConfig() {
  return _callProductApi('getSiteConfig', {})
    .then(function (data) {
      return {
        wechatId: data && data.wechatId ? data.wechatId : '',
        phone: data && data.phone ? data.phone : '',
        faqs: data && Array.isArray(data.faqs) && data.faqs.length > 0 ? data.faqs : _defaultFaqs,
      };
    })
    .catch(function (err) {
      console.warn('[cloud-data] getSiteConfig failed:', err);
      return { wechatId: '', phone: '', faqs: _defaultFaqs };
    });
}

var logisticsTimeline = [];

var returnReasons = [
  '七天无理由退换',
  '商品质量问题',
  '商品与描述不符',
  '发错货/漏发',
  '其他原因',
];

var mockAddress = {
  name: '张三',
  phone: '138****1234',
  province: '广东省',
  city: '深圳市',
  district: '南山区',
  detail: '科技园南路XX号',
};

// ── SHIPPING ─────────────────────────────────────────────────────

function _callShippingApi(action, data) {
  return wx.cloud.callFunction({
    name: 'shippingApi',
    data: { action: action, data: data || {} },
  }).then(function (res) {
    var result = res.result;
    if (!result.success) {
      throw new Error(result.errMsg || 'Shipping API error');
    }
    return result.data;
  });
}

function getShippingRules() {
  return _callShippingApi('getRules');
}

// Resolve cart/order item images to fresh temp HTTPS URLs.
// Handles both cloud:// fileIDs and expired temp URLs (via reverse cache).
function resolveCartImages(items) {
  var toFetch = [];
  items.forEach(function (item) {
    if (!item.image) return;
    var fileId = toFileId(item.image);
    if (fileId && fileId.indexOf('cloud://') === 0 && !_urlCache[fileId]) {
      toFetch.push(fileId);
    }
  });
  var unique = toFetch.filter(function (f, i, a) { return a.indexOf(f) === i; });
  if (unique.length === 0) {
    return Promise.resolve(items.map(function (item) {
      if (!item.image) return item;
      var fid = toFileId(item.image);
      return Object.assign({}, item, { image: _urlCache[fid] || item.image });
    }));
  }
  var BATCH = 50;
  var batches = [];
  for (var i = 0; i < unique.length; i += BATCH) {
    batches.push(unique.slice(i, i + BATCH));
  }
  var chain = Promise.resolve();
  batches.forEach(function (batch) {
    chain = chain.then(function () { return _fetchTempUrlBatch(batch); });
  });
  return chain.then(function () {
    return items.map(function (item) {
      if (!item.image) return item;
      var fid = toFileId(item.image);
      return Object.assign({}, item, { image: _urlCache[fid] || item.image });
    });
  });
}

module.exports = {
  // Preload
  preloadInit: _runBatchInit,

  // Auth / user
  loginUser: loginUser,
  getUserProfile: getUserProfile,
  updateUserProfile: updateUserProfile,

  // Addresses
  getAddresses: getAddresses,
  getDefaultAddress: getDefaultAddress,
  addAddress: addAddress,
  updateAddress: updateAddress,
  deleteAddress: deleteAddress,
  setDefaultAddress: setDefaultAddress,

  // Cart
  getCartItems: getCartItems,
  upsertCartItem: upsertCartItem,
  updateCartItemQty: updateCartItemQty,
  removeCartItem: removeCartItem,
  clearCartItems: clearCartItems,

  // Favorites
  getFavorites: getFavorites,
  checkFavorite: checkFavorite,
  addFavorite: addFavorite,
  removeFavorite: removeFavorite,

  // Orders
  createOrder: createOrder,
  getOrders: getOrders,
  getOrderDetail: getOrderDetail,
  cancelOrder: cancelOrder,
  confirmReceipt: confirmReceipt,
  updateOrderDelivery: updateOrderDelivery,

  // Payment
  createPayment: createPayment,
  queryPaymentStatus: queryPaymentStatus,
  getExchangeRate: getExchangeRate,

  // Read (direct database)
  getAllProducts: getAllProducts,
  getCarouselProducts: getCarouselProducts,
  getProductsByFilter: getProductsByFilter,
  getProductsByCategory: getProductsByCategory,
  getProductById: getProductById,
  getProductByIdFresh: getProductByIdFresh,
  resolveHtmlImages: resolveHtmlImages,
  getAds: getAds,
  getAnnouncements: getAnnouncements,
  getCategories: getCategories,
  getBrands: getBrands,
  getLabels: getLabels,
  getLabelMap: getLabelMap,
  getProductsFiltered: getProductsFiltered,

  // Write (via cloud function)
  createProduct: createProduct,
  updateProduct: updateProduct,
  deleteProduct: deleteProduct,
  listProducts: listProducts,

  // Image resolution
  resolveCartImages: resolveCartImages,

  // Shipping
  getShippingRules: getShippingRules,

  // Points (Beast Energy)
  getMyPoints: getMyPoints,
  payWithPoints: payWithPoints,

  // URL utilities
  toFileId: toFileId,

  // Site config (help page)
  getSiteConfig: getSiteConfig,

  // Static fallback data
  announcements: announcements,
  specialCategories: specialCategories,
  categories: categories,
  userOrders: userOrders,
  mockAddresses: mockAddresses,
  faqs: faqs,
  logisticsTimeline: logisticsTimeline,
  returnReasons: returnReasons,
  mockAddress: mockAddress,
};
