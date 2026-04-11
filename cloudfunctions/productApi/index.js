const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;
const COLLECTION = 'products';

exports.main = async (event, context) => {
  const { action, data } = event;

  try {
    switch (action) {
      case 'list':
        return await listProducts(data);
      case 'listInventory':
        return await listInventory(data);
      case 'get':
        return await getProduct(data);
      case 'create':
        return await createProduct(data);
      case 'update':
        return await updateProduct(data);
      case 'delete':
        return await deleteProduct(data);
      case 'getCategories':
        return await getCategories();
      case 'createCategory':
        return await createCategory(data);
      case 'updateCategory':
        return await updateCategory(data);
      case 'deleteCategory':
        return await deleteCategory(data);
      case 'reorderCategories':
        return await reorderCollection('categories', data);
      case 'getBrands':
        return await getBrands();
      case 'createBrand':
        return await createBrand(data);
      case 'updateBrand':
        return await updateBrand(data);
      case 'deleteBrand':
        return await deleteBrand(data);
      case 'reorderBrands':
        return await reorderCollection('brands', data);
      case 'getStats':
        return await getStats();
      case 'deleteFiles':
        return await deleteFiles(data);
      case 'getAnnouncements':
        return await getAnnouncements();
      case 'createAnnouncement':
        return await createAnnouncement(data);
      case 'updateAnnouncement':
        return await updateAnnouncement(data);
      case 'deleteAnnouncement':
        return await deleteAnnouncement(data);
      // Labels
      case 'getLabels':
        return await getLabels();
      case 'createLabel':
        return await createLabel(data);
      case 'updateLabel':
        return await updateLabel(data);
      case 'deleteLabel':
        return await deleteLabel(data);
      case 'reorderLabels':
        return await reorderCollection('labels', data);
      // Ads (home banner)
      case 'getAds':
        return await getAds();
      case 'createAd':
        return await createAd(data);
      case 'updateAd':
        return await updateAd(data);
      case 'deleteAd':
        return await deleteAd(data);
      // Site config (help page)
      case 'getSiteConfig':
        return await getSiteConfig();
      case 'updateSiteConfig':
        return await updateSiteConfig(data);
      case 'batchInit':
        return await batchInit();
      default:
        return fail('Unknown action: ' + action);
    }
  } catch (err) {
    console.error('[productApi]', action, err);
    return fail(err.message || String(err));
  }
};

// ── List ────────────────────────────────────────────────────────

const LIST_FIELDS = {
  _id: true, id: true, name: true, price: true, salePrice: true, unit: true,
  category: true, brand: true, labels: true, image: true, images: true,
  inCarousel: true, isListed: true, isNew: true, isHot: true, isFeatured: true,
  stock: true, variants: true, createdAt: true, updatedAt: true,
};

const INVENTORY_FIELDS = {
  _id: true, id: true, name: true, price: true, salePrice: true, unit: true,
  category: true, brand: true, labels: true, image: true,
  stock: true, costPrice: true, gst: true, variants: true,
  createdAt: true, updatedAt: true,
};

function slimProduct(doc) {
  const slim = {};
  for (const key in LIST_FIELDS) {
    if (doc[key] !== undefined) slim[key] = doc[key];
  }
  if (Array.isArray(slim.images) && slim.images.length > 0) {
    slim.image = slim.images[0];
    slim.images = [slim.images[0]];
  }
  return slim;
}

async function listProducts(params) {
  params = params || {};
  const page = params.page || 1;
  const pageSize = Math.min(params.pageSize || 20, 100);
  const skip = (page - 1) * pageSize;
  const withCount = Boolean(params.withCount);

  let query = db.collection(COLLECTION);

  const conditions = {};
  if (params.category) {
    conditions.category = params.category;
  }
  if (params.brand) {
    conditions.brand = params.brand;
  }
  if (params.keyword) {
    conditions.name = db.RegExp({ regexp: params.keyword, options: 'i' });
  }
  if (params.isListed === true || params.isListed === 'true') {
    conditions.isListed = db.command.neq(false);
  } else if (params.isListed === false || params.isListed === 'false') {
    conditions.isListed = false;
  }
  if (params.inCarousel === true || params.inCarousel === 'true') {
    conditions.inCarousel = true;
  }

  if (Object.keys(conditions).length > 0) {
    query = query.where(conditions);
  }

  var countQuery = query;
  const listRes = await query
    .orderBy('createdAt', 'desc')
    .skip(skip)
    .limit(pageSize)
    .field(LIST_FIELDS)
    .get();

  let total = listRes.data.length + skip;
  if (withCount || listRes.data.length === pageSize) {
    try {
      const countRes = await countQuery.count();
      total = countRes.total;
    } catch (_) {}
  }

  return ok({
    list: listRes.data.map(slimProduct),
    total: total,
    page: page,
    pageSize: pageSize,
  });
}

// ── Inventory List (includes variants, excludes heavy fields) ────

async function listInventory(params) {
  params = params || {};
  const page = params.page || 1;
  const pageSize = Math.min(params.pageSize || 200, 200);
  const skip = (page - 1) * pageSize;

  let query = db.collection(COLLECTION);
  if (params.category) {
    query = query.where({ category: params.category });
  }

  const listRes = await query
    .orderBy('id', 'asc')
    .skip(skip)
    .limit(pageSize)
    .field(INVENTORY_FIELDS)
    .get();

  return ok({
    list: listRes.data,
    total: listRes.data.length,
    page: page,
    pageSize: pageSize,
  });
}

// ── Get ─────────────────────────────────────────────────────────

async function getProduct(params) {
  params = params || {};
  if (!params._id) return fail('Missing _id');

  const res = await db.collection(COLLECTION).doc(params._id).get();
  return ok(res.data);
}

// ── Create ──────────────────────────────────────────────────────

async function createProduct(data) {
  if (!data) return fail('Missing product data');

  const errors = validateProduct(data);
  if (errors.length > 0) return fail('Validation failed: ' + errors.join('; '));

  const nextId = await getNextId();
  const now = db.serverDate();

  const images = Array.isArray(data.images) ? data.images : (data.image ? [data.image] : []);
  const doc = {
    id: nextId,
    name: String(data.name).trim(),
    price: Number(data.price),
    category: String(data.category).trim(),
    brand: data.brand ? String(data.brand).trim() : '',
    images: images,
    image: images[0] || '',           // backward compat: first image = primary
    detailImages: Array.isArray(data.detailImages) ? data.detailImages : [],
    description: data.description || '',
    salePrice: (data.salePrice !== undefined && data.salePrice !== null && data.salePrice !== '') ? Number(data.salePrice) : null,
    unit: data.unit ? String(data.unit).trim() : '件',
    labels: Array.isArray(data.labels) ? data.labels : [],
    inCarousel: Boolean(data.inCarousel),
    isNew: Boolean(data.isNew),
    isHot: Boolean(data.isHot),
    isFeatured: Boolean(data.isFeatured),
    isListed: data.isListed !== undefined ? Boolean(data.isListed) : true,
    variants: Array.isArray(data.variants) ? data.variants : [],
    stock: (data.stock !== undefined && data.stock !== null && data.stock !== '') ? Number(data.stock) : 0,
    costPrice: (data.costPrice !== undefined && data.costPrice !== null && data.costPrice !== '') ? Number(data.costPrice) : 0,
    gst: (data.gst !== undefined && data.gst !== null && data.gst !== '') ? Number(data.gst) : 10,
    createdAt: now,
    updatedAt: now,
  };

  const res = await db.collection(COLLECTION).add({ data: doc });
  return ok({ _id: res._id, id: nextId });
}

// ── Update ──────────────────────────────────────────────────────

async function updateProduct(data) {
  if (!data || !data._id) return fail('Missing _id');

  const { _id, ...fields } = data;

  const updateFields = {};
  if (fields.name !== undefined) updateFields.name = String(fields.name).trim();
  if (fields.price !== undefined) updateFields.price = Number(fields.price);
  if (fields.category !== undefined) updateFields.category = String(fields.category).trim();
  if (fields.brand !== undefined) updateFields.brand = fields.brand ? String(fields.brand).trim() : '';
  if (fields.images !== undefined) {
    const imgs = Array.isArray(fields.images) ? fields.images : [];
    updateFields.images = imgs;
    updateFields.image = imgs[0] || '';  // keep image in sync with images[0]
  } else if (fields.image !== undefined) {
    updateFields.image = fields.image;
  }
  if (fields.detailImages !== undefined) updateFields.detailImages = Array.isArray(fields.detailImages) ? fields.detailImages : [];
  if (fields.description !== undefined) updateFields.description = fields.description;
  if (fields.salePrice !== undefined) updateFields.salePrice = (fields.salePrice !== null && fields.salePrice !== '') ? Number(fields.salePrice) : null;
  if (fields.unit !== undefined) updateFields.unit = fields.unit ? String(fields.unit).trim() : '件';
  if (fields.labels !== undefined) updateFields.labels = Array.isArray(fields.labels) ? fields.labels : [];
  if (fields.inCarousel !== undefined) updateFields.inCarousel = Boolean(fields.inCarousel);
  if (fields.isNew !== undefined) updateFields.isNew = Boolean(fields.isNew);
  if (fields.isHot !== undefined) updateFields.isHot = Boolean(fields.isHot);
  if (fields.isFeatured !== undefined) updateFields.isFeatured = Boolean(fields.isFeatured);
  if (fields.isListed !== undefined) updateFields.isListed = Boolean(fields.isListed);
  if (fields.variants !== undefined) updateFields.variants = Array.isArray(fields.variants) ? fields.variants : [];
  if (fields.stock !== undefined) updateFields.stock = Number(fields.stock) || 0;
  if (fields.costPrice !== undefined) updateFields.costPrice = Number(fields.costPrice) || 0;
  if (fields.gst !== undefined) updateFields.gst = Number(fields.gst) || 0;

  if (Object.keys(updateFields).length === 0) return fail('No fields to update');

  updateFields.updatedAt = db.serverDate();

  const res = await db.collection(COLLECTION).doc(_id).update({ data: updateFields });
  return ok({ updated: res.stats.updated });
}

// ── Delete ──────────────────────────────────────────────────────

async function deleteProduct(data) {
  if (!data || !data._id) return fail('Missing _id');

  const doc = await db.collection(COLLECTION).doc(data._id).get();
  const product = doc.data;

  const res = await db.collection(COLLECTION).doc(data._id).remove();

  if (product) {
    const fileList = [];
    if (product.image && product.image.startsWith('cloud://')) {
      fileList.push(product.image);
    }
    if (Array.isArray(product.detailImages)) {
      product.detailImages.forEach(function (fid) {
        if (fid && fid.startsWith('cloud://')) fileList.push(fid);
      });
    }
    if (fileList.length > 0) {
      try {
        await cloud.deleteFile({ fileList: fileList });
      } catch (e) {
        console.warn('[productApi] Failed to delete images:', e.message);
      }
    }
  }

  return ok({ removed: res.stats.removed });
}

// ── Get Categories ──────────────────────────────────────────────

async function getCategories() {
  try {
    const res = await db.collection('categories').orderBy('sortOrder', 'asc').orderBy('id', 'asc').limit(100).get();
    if (res.data && res.data.length > 0) {
      return ok(res.data);
    }
  } catch (e) {
    console.warn('[productApi] categories collection not found, deriving from products');
  }

  const allProducts = await fetchAllDocs(COLLECTION, { field: { category: true } });
  const categorySet = {};
  allProducts.forEach(function (p) {
    if (p.category) categorySet[p.category] = true;
  });
  const categories = Object.keys(categorySet).map(function (name, index) {
    return { id: index + 1, name: name, sortOrder: index + 1 };
  });
  return ok(categories);
}

// ── Create Category ─────────────────────────────────────────────

async function createCategory(data) {
  if (!data || !String(data.name || '').trim()) return fail('name is required');

  const name = String(data.name).trim();

  const existing = await db.collection('categories').where({ name: name }).get();
  if (existing.data.length > 0) return fail('Category "' + name + '" already exists');

  const countRes = await db.collection('categories').count();
  const nextId = countRes.total + 1;
  const sortOrder = typeof data.sortOrder === 'number' ? data.sortOrder : nextId;
  const now = db.serverDate();

  const doc = {
    id: nextId,
    name: name,
    icon: data.icon || '',
    sortOrder: sortOrder,
    createdAt: now,
    updatedAt: now,
  };

  const res = await db.collection('categories').add({ data: doc });
  return ok({ _id: res._id, id: nextId, name: name, sortOrder: sortOrder });
}

// ── Update Category ─────────────────────────────────────────────

async function updateCategory(data) {
  if (!data || !data._id) return fail('Missing _id');

  const fields = { updatedAt: db.serverDate() };

  if (data.name !== undefined) {
    var name = String(data.name).trim();
    if (!name) return fail('name is required');
    var existing = await db.collection('categories').where({ name: name }).get();
    if (existing.data.length > 0 && existing.data[0]._id !== data._id) {
      return fail('Category "' + name + '" already exists');
    }
    fields.name = name;
  }

  if (data.icon !== undefined) fields.icon = data.icon;

  if (Object.keys(fields).length <= 1) return fail('No fields to update');

  const res = await db.collection('categories').doc(data._id).update({ data: fields });
  return ok({ updated: res.stats.updated });
}

// ── Delete Category ─────────────────────────────────────────────

async function deleteCategory(data) {
  if (!data || !data._id) return fail('Missing _id');

  const doc = await db.collection('categories').doc(data._id).get();
  const catName = doc.data && doc.data.name;

  const productsUsing = catName
    ? await db.collection('products').where({ category: catName }).count()
    : { total: 0 };

  if (productsUsing.total > 0) {
    return fail('Cannot delete: ' + productsUsing.total + ' products use this category');
  }

  const res = await db.collection('categories').doc(data._id).remove();
  return ok({ removed: res.stats.removed });
}

// ── Brands ──────────────────────────────────────────────────────

async function getBrands() {
  var res = await db.collection('brands').orderBy('sortOrder', 'asc').orderBy('id', 'asc').limit(100).get();
  return ok(res.data || []);
}

async function createBrand(data) {
  if (!data || !String(data.name || '').trim()) return fail('name is required');

  var name = String(data.name).trim();

  var existing = await db.collection('brands').where({ name: name }).get();
  if (existing.data.length > 0) return fail('Brand "' + name + '" already exists');

  var countRes = await db.collection('brands').count();
  var nextId = countRes.total + 1;
  var now = db.serverDate();

  var sortOrder = typeof data.sortOrder === 'number' ? data.sortOrder : nextId;
  var res = await db.collection('brands').add({
    data: { id: nextId, name: name, sortOrder: sortOrder, createdAt: now, updatedAt: now },
  });
  return ok({ _id: res._id, id: nextId, name: name, sortOrder: sortOrder });
}

async function updateBrand(data) {
  if (!data || !data._id) return fail('Missing _id');
  if (!String(data.name || '').trim()) return fail('name is required');

  var name = String(data.name).trim();

  var existing = await db.collection('brands').where({ name: name }).get();
  if (existing.data.length > 0 && existing.data[0]._id !== data._id) {
    return fail('Brand "' + name + '" already exists');
  }

  var res = await db.collection('brands').doc(data._id).update({
    data: { name: name, updatedAt: db.serverDate() },
  });
  return ok({ updated: res.stats.updated });
}

async function deleteBrand(data) {
  if (!data || !data._id) return fail('Missing _id');

  var doc = await db.collection('brands').doc(data._id).get();
  var brandName = doc.data && doc.data.name;

  var productsUsing = brandName
    ? await db.collection('products').where({ brand: brandName }).count()
    : { total: 0 };

  if (productsUsing.total > 0) {
    return fail('Cannot delete: ' + productsUsing.total + ' products use this brand');
  }

  var res = await db.collection('brands').doc(data._id).remove();
  return ok({ removed: res.stats.removed });
}

// ── Get Stats ───────────────────────────────────────────────────

async function getStats() {
  const productCount = await db.collection(COLLECTION).count();

  var orderCount = 0;
  var cashRevenue = 0;
  var pointsRevenue = 0;
  var refundedCash = 0;
  var refundedPoints = 0;
  var todayCash = 0;
  var todayPoints = 0;
  var todayOrders = 0;
  var recentOrders = [];

  try {
    var oc = await db.collection('orders').count();
    orderCount = oc.total;
  } catch (e) {}

  var activeStatuses = ['paid', 'shipped', 'received', 'completed'];
  var MAX_LIMIT = 100;

  try {
    var activeCount = await db.collection('orders')
      .where({ status: _.in(activeStatuses) })
      .count();
    var batches = Math.ceil(activeCount.total / MAX_LIMIT);
    for (var i = 0; i < batches; i++) {
      var batch = await db.collection('orders')
        .where({ status: _.in(activeStatuses) })
        .skip(i * MAX_LIMIT).limit(MAX_LIMIT)
        .field({ totalAmount: true, paymentMethod: true })
        .get();
      for (var j = 0; j < batch.data.length; j++) {
        var amt = batch.data[j].totalAmount || 0;
        if (batch.data[j].paymentMethod === 'points') {
          pointsRevenue += amt;
        } else {
          cashRevenue += amt;
        }
      }
    }
  } catch (e) {
    console.error('[getStats] revenue calc error:', e);
  }

  try {
    var refundCount = await db.collection('orders')
      .where({ status: 'refunded' })
      .count();
    var rBatches = Math.ceil(refundCount.total / MAX_LIMIT);
    for (var ri = 0; ri < rBatches; ri++) {
      var rBatch = await db.collection('orders')
        .where({ status: 'refunded' })
        .skip(ri * MAX_LIMIT).limit(MAX_LIMIT)
        .field({ totalAmount: true, paymentMethod: true })
        .get();
      for (var rj = 0; rj < rBatch.data.length; rj++) {
        var rAmt = rBatch.data[rj].totalAmount || 0;
        if (rBatch.data[rj].paymentMethod === 'points') {
          refundedPoints += rAmt;
        } else {
          refundedCash += rAmt;
        }
      }
    }
  } catch (e) {}

  try {
    var now = new Date();
    var todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var todayPaid = await db.collection('orders')
      .where({ status: _.in(activeStatuses), createdAt: _.gte(todayStart) })
      .field({ totalAmount: true, paymentMethod: true })
      .get();
    todayOrders = todayPaid.data.length;
    for (var k = 0; k < todayPaid.data.length; k++) {
      var tAmt = todayPaid.data[k].totalAmount || 0;
      if (todayPaid.data[k].paymentMethod === 'points') {
        todayPoints += tAmt;
      } else {
        todayCash += tAmt;
      }
    }
  } catch (e) {}

  try {
    var recent = await db.collection('orders')
      .orderBy('createdAt', 'desc')
      .limit(5)
      .field({
        orderNo: true, status: true, statusLabel: true,
        totalAmount: true, createdAt: true, paymentMethod: true,
        items: true, createdBy: true,
      })
      .get();
    recentOrders = recent.data;
  } catch (e) {}

  var r = function (v) { return Math.round(v * 100) / 100; };
  return ok({
    productCount: productCount.total,
    orderCount: orderCount,
    cashRevenue: r(cashRevenue),
    pointsRevenue: r(pointsRevenue),
    refundedCash: r(refundedCash),
    refundedPoints: r(refundedPoints),
    totalRevenue: r(cashRevenue + pointsRevenue),
    todayCash: r(todayCash),
    todayPoints: r(todayPoints),
    todayOrders: todayOrders,
    recentOrders: recentOrders,
  });
}

// ── Delete Files ────────────────────────────────────────────────

async function deleteFiles(data) {
  if (!data || !Array.isArray(data.fileIds) || data.fileIds.length === 0) {
    return fail('Missing fileIds array');
  }

  const validIds = data.fileIds.filter(function (fid) {
    return fid && fid.startsWith('cloud://');
  });

  if (validIds.length === 0) return ok({ deleted: 0 });

  const res = await cloud.deleteFile({ fileList: validIds });
  return ok({ deleted: validIds.length, fileList: res.fileList });
}

// ── Helpers ─────────────────────────────────────────────────────

async function fetchAllDocs(collectionName, options) {
  const countRes = await db.collection(collectionName).count();
  const total = countRes.total;
  const batchSize = 100;
  const tasks = [];
  for (var i = 0; i < total; i += batchSize) {
    var q = db.collection(collectionName).skip(i).limit(batchSize);
    if (options && options.field) q = q.field(options.field);
    tasks.push(q.get());
  }
  const results = await Promise.all(tasks);
  return results.reduce(function (acc, r) { return acc.concat(r.data); }, []);
}

async function getNextId() {
  const res = await db
    .collection(COLLECTION)
    .orderBy('id', 'desc')
    .limit(1)
    .field({ id: true })
    .get();

  if (res.data.length === 0 || typeof res.data[0].id !== 'number') {
    return 1;
  }
  return res.data[0].id + 1;
}

function validateProduct(data) {
  const errors = [];
  if (!data.name || !String(data.name).trim()) errors.push('name is required');
  if (data.price === undefined || data.price === null || isNaN(Number(data.price))) {
    errors.push('price must be a number');
  } else if (Number(data.price) < 0) {
    errors.push('price must be >= 0');
  }
  if (!data.category || !String(data.category).trim()) errors.push('category is required');
  return errors;
}

// ── Labels ───────────────────────────────────────────────────────

async function getLabels() {
  var res = await db.collection('labels').orderBy('sortOrder', 'asc').limit(100).get();
  return ok(res.data || []);
}

async function createLabel(data) {
  if (!data || !String(data.name || '').trim()) return fail('name is required');

  var name = String(data.name).trim();

  var existing = await db.collection('labels').where({ name: name }).get();
  if (existing.data.length > 0) return fail('Label "' + name + '" already exists');

  var countRes = await db.collection('labels').count();
  var now = db.serverDate();

  var res = await db.collection('labels').add({
    data: {
      name: name,
      color: String(data.color || '#000000').trim(),
      textColor: String(data.textColor || '#FFFFFF').trim(),
      sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : countRes.total + 1,
      isActive: data.isActive !== false,
      createdAt: now,
      updatedAt: now,
    },
  });
  return ok({ _id: res._id, name: name });
}

async function updateLabel(data) {
  if (!data || !data._id) return fail('Missing _id');

  var fields = {};
  if (data.name !== undefined) fields.name = String(data.name).trim();
  if (data.color !== undefined) fields.color = String(data.color).trim();
  if (data.textColor !== undefined) fields.textColor = String(data.textColor).trim();
  if (data.sortOrder !== undefined) fields.sortOrder = Number(data.sortOrder);
  if (data.isActive !== undefined) fields.isActive = Boolean(data.isActive);
  if (Object.keys(fields).length === 0) return fail('No fields to update');
  fields.updatedAt = db.serverDate();

  var res = await db.collection('labels').doc(data._id).update({ data: fields });
  return ok({ updated: res.stats.updated });
}

async function deleteLabel(data) {
  if (!data || !data._id) return fail('Missing _id');
  var res = await db.collection('labels').doc(data._id).remove();
  return ok({ removed: res.stats.removed });
}

async function reorderCollection(collectionName, data) {
  if (!data || !Array.isArray(data.items)) return fail('items array required');
  var items = data.items;
  var now = db.serverDate();
  for (var i = 0; i < items.length; i++) {
    await db.collection(collectionName).doc(items[i]._id).update({
      data: { sortOrder: items[i].sortOrder, updatedAt: now },
    });
  }
  return ok({ updated: items.length });
}

// ── Announcements ────────────────────────────────────────────────

async function getAnnouncements() {
  const res = await db.collection('announcements')
    .orderBy('order', 'asc')
    .orderBy('createdAt', 'asc')
    .limit(50)
    .get();
  return ok(res.data);
}

async function createAnnouncement(data) {
  if (!data || !String(data.text || '').trim()) return fail('text is required');

  const countRes = await db.collection('announcements').count();
  const now = db.serverDate();

  const res = await db.collection('announcements').add({
    data: {
      text: String(data.text).trim(),
      active: data.active !== false,
      order: typeof data.order === 'number' ? data.order : countRes.total + 1,
      createdAt: now,
      updatedAt: now,
    },
  });
  return ok({ _id: res._id });
}

async function updateAnnouncement(data) {
  if (!data || !data._id) return fail('Missing _id');

  const fields = {};
  if (data.text !== undefined) fields.text = String(data.text).trim();
  if (data.active !== undefined) fields.active = Boolean(data.active);
  if (data.order !== undefined) fields.order = Number(data.order);
  if (Object.keys(fields).length === 0) return fail('No fields to update');
  fields.updatedAt = db.serverDate();

  const res = await db.collection('announcements').doc(data._id).update({ data: fields });
  return ok({ updated: res.stats.updated });
}

async function deleteAnnouncement(data) {
  if (!data || !data._id) return fail('Missing _id');
  const res = await db.collection('announcements').doc(data._id).remove();
  return ok({ removed: res.stats.removed });
}

// ── Ads (home banners) ───────────────────────────────────────────

const ADS_COLLECTION = 'ads';

async function getAds() {
  const res = await db.collection(ADS_COLLECTION)
    .orderBy('order', 'asc')
    .orderBy('createdAt', 'asc')
    .limit(50)
    .get();
  return ok(res.data);
}

async function createAd(data) {
  if (!data || !data.image) return fail('image is required');

  const adType = data.type === 'secondary' ? 'secondary' : 'primary';
  const countRes = await db.collection(ADS_COLLECTION).count();
  const now = db.serverDate();

  var navType = data.navType === 'internal' ? 'internal' : 'external';
  var navBrand = navType === 'internal' ? String(data.navBrand || '').trim() : '';

  const res = await db.collection(ADS_COLLECTION).add({
    data: {
      image: data.image || '',
      title: String(data.title || '').trim(),
      titleColor: data.titleColor || '#FFFFFF',
      linkUrl: String(data.linkUrl || '').trim(),
      navType: navType,
      navBrand: navBrand,
      active: data.active !== false,
      type: adType,
      order: typeof data.order === 'number' ? data.order : countRes.total + 1,
      createdAt: now,
      updatedAt: now,
    },
  });
  return ok({ _id: res._id });
}

async function updateAd(data) {
  if (!data || !data._id) return fail('Missing _id');

  const fields = {};
  if (data.image !== undefined) fields.image = data.image;
  if (data.title !== undefined) fields.title = String(data.title).trim();
  if (data.titleColor !== undefined) fields.titleColor = data.titleColor;
  if (data.linkUrl !== undefined) fields.linkUrl = String(data.linkUrl).trim();
  if (data.navType !== undefined) fields.navType = data.navType === 'internal' ? 'internal' : 'external';
  if (data.navBrand !== undefined) fields.navBrand = String(data.navBrand || '').trim();
  if (data.active !== undefined) fields.active = Boolean(data.active);
  if (data.type !== undefined) fields.type = data.type;
  if (data.order !== undefined) fields.order = Number(data.order);
  if (Object.keys(fields).length === 0) return fail('No fields to update');
  fields.updatedAt = db.serverDate();

  const res = await db.collection(ADS_COLLECTION).doc(data._id).update({ data: fields });
  return ok({ updated: res.stats.updated });
}

async function deleteAd(data) {
  if (!data || !data._id) return fail('Missing _id');
  if (data.image) {
    try { await cloud.deleteFile({ fileList: [data.image] }); } catch (e) {}
  }
  const res = await db.collection(ADS_COLLECTION).doc(data._id).remove();
  return ok({ removed: res.stats.removed });
}

// ── Site Config (help page) ──────────────────────────────────────

const SITE_CONFIG_COLLECTION = 'site_config';
const SITE_CONFIG_KEY = 'help_page';

async function getSiteConfig() {
  var res = await db.collection(SITE_CONFIG_COLLECTION)
    .where({ configKey: SITE_CONFIG_KEY })
    .limit(1)
    .get();

  if (res.data && res.data.length > 0) {
    return ok(res.data[0]);
  }
  return ok({
    configKey: SITE_CONFIG_KEY,
    wechatId: '',
    phone: '',
    faqs: [],
  });
}

async function updateSiteConfig(data) {
  if (!data) return fail('No data provided');

  var fields = {};
  if (data.wechatId !== undefined) fields.wechatId = String(data.wechatId || '').trim();
  if (data.phone !== undefined) fields.phone = String(data.phone || '').trim();
  if (data.faqs !== undefined) {
    if (!Array.isArray(data.faqs)) return fail('faqs must be an array');
    fields.faqs = data.faqs.map(function (f, i) {
      return {
        id: f.id || (i + 1),
        question: String(f.question || '').trim(),
        answer: String(f.answer || '').trim(),
      };
    });
  }
  if (Object.keys(fields).length === 0) return fail('No fields to update');
  fields.updatedAt = db.serverDate();

  var existing = await db.collection(SITE_CONFIG_COLLECTION)
    .where({ configKey: SITE_CONFIG_KEY })
    .limit(1)
    .get();

  if (existing.data && existing.data.length > 0) {
    var docId = existing.data[0]._id;
    await db.collection(SITE_CONFIG_COLLECTION).doc(docId).update({ data: fields });
  } else {
    fields.configKey = SITE_CONFIG_KEY;
    fields.createdAt = db.serverDate();
    await db.collection(SITE_CONFIG_COLLECTION).add({ data: fields });
  }
  return ok({ updated: 1 });
}

// ── Batch Init (single call returns all initial data) ────────────

const MINI_LIST_FIELDS = {
  _id: true, id: true, name: true, price: true, salePrice: true, unit: true,
  category: true, brand: true, labels: true, image: true,
  inCarousel: true, isListed: true, isNew: true, isHot: true, isFeatured: true,
  stock: true, createdAt: true,
};

async function batchInit() {
  const [productsRaw, adsRaw, announcementsRaw, categoriesRaw, brandsRaw, labelsRaw] =
    await Promise.all([
      fetchAllDocs(COLLECTION, { field: MINI_LIST_FIELDS }).catch(() => []),
      db.collection('ads').orderBy('order', 'asc').orderBy('createdAt', 'asc').limit(50).get().then(r => r.data || []).catch(() => []),
      db.collection('announcements').orderBy('order', 'asc').orderBy('createdAt', 'asc').limit(50).get().then(r => r.data || []).catch(() => []),
      db.collection('categories').orderBy('sortOrder', 'asc').orderBy('id', 'asc').limit(100).get().then(r => r.data || []).catch(() => []),
      db.collection('brands').orderBy('sortOrder', 'asc').orderBy('id', 'asc').limit(100).get().then(r => r.data || []).catch(() => []),
      db.collection('labels').orderBy('sortOrder', 'asc').limit(100).get().then(r => r.data || []).catch(() => []),
    ]);

  var products = productsRaw.filter(p => p.isListed !== false);

  var cloudFileIds = [];
  products.forEach(p => {
    if (p.image && p.image.startsWith('cloud://')) cloudFileIds.push(p.image);
  });
  adsRaw.forEach(a => {
    if (a.image && a.image.startsWith('cloud://')) cloudFileIds.push(a.image);
  });
  categoriesRaw.forEach(c => {
    if (c.icon && c.icon.startsWith('cloud://')) cloudFileIds.push(c.icon);
  });

  var unique = [...new Set(cloudFileIds)];
  var urlMap = {};

  if (unique.length > 0) {
    var BATCH = 50;
    var batches = [];
    for (var i = 0; i < unique.length; i += BATCH) {
      batches.push(unique.slice(i, i + BATCH));
    }
    var results = await Promise.all(batches.map(batch =>
      cloud.getTempFileURL({ fileList: batch })
    ));
    results.forEach(res => {
      (res.fileList || []).forEach(item => {
        if (item.tempFileURL) urlMap[item.fileID] = item.tempFileURL;
      });
    });
  }

  products.forEach(p => {
    if (p.image && urlMap[p.image]) p.imageUrl = urlMap[p.image];
  });

  var ads = adsRaw.map(a => {
    var ad = Object.assign({}, a);
    if (ad.image && urlMap[ad.image]) ad.imageUrl = urlMap[ad.image];
    return ad;
  });

  var categories = categoriesRaw.map(c => {
    var cat = Object.assign({}, c);
    if (cat.icon && urlMap[cat.icon]) cat.iconUrl = urlMap[cat.icon];
    return cat;
  });

  var announcements = announcementsRaw
    .filter(a => a.active !== false)
    .map(a => a.text || '')
    .filter(Boolean);

  var labels = (labelsRaw || []).filter(l => l.isActive !== false);

  return ok({
    products: products,
    ads: ads,
    announcements: announcements,
    categories: categories,
    brands: brandsRaw,
    labels: labels,
  });
}

// ── Helpers ─────────────────────────────────────────────────────

function ok(data) {
  return { success: true, data: data };
}

function fail(message) {
  return { success: false, errMsg: message };
}
