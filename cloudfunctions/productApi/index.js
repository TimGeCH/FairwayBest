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
      // New actions for schema v2
      case 'getProductRelations':
        return await getProductRelations(data);
      case 'createProductRelation':
        return await createProductRelation(data);
      case 'deleteProductRelation':
        return await deleteProductRelation(data);
      case 'getCompatibleComponents':
        return await getCompatibleComponents(data);
      case 'searchComponentProducts':
        return await searchComponentProducts(data);
      default:
        return fail('Unknown action: ' + action);
    }
  } catch (err) {
    console.error('[productApi]', action, err);
    return fail(err.message || String(err));
  }
};

// ── List ────────────────────────────────────────────────────────

async function listProducts(params) {
  params = params || {};
  const page = params.page || 1;
  const pageSize = params.pageSize || 20;
  const skip = (page - 1) * pageSize;
  const withCount = Boolean(params.withCount);

  let query = db.collection(COLLECTION);

  const conditions = {};
  if (params.category) {
    conditions.category = params.category;
  }
  if (params.productType) {
    conditions.productType = params.productType;
  }
  if (params.clubType) {
    conditions.clubType = params.clubType;
  }
  if (params.keyword) {
    conditions.name = db.RegExp({ regexp: params.keyword, options: 'i' });
  }

  if (Object.keys(conditions).length > 0) {
    query = query.where(conditions);
  }

  const listRes = await query
    .orderBy('createdAt', 'desc')
    .skip(skip)
    .limit(pageSize)
    .get();

  let total = listRes.data.length;
  if (withCount) {
    const countRes = await query.count();
    total = countRes.total;
  }

  return ok({
    list: listRes.data,
    total: total,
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
    brand: String(data.brand || '').trim(),
    model: String(data.model || '').trim(),
    sku: String(data.sku || '').trim(),
    price: Number(data.price),
    compareAtPrice: Number(data.compareAtPrice) || 0,
    // New category fields
    categoryId: String(data.categoryId || '').trim(),
    subCategoryId: String(data.subCategoryId || '').trim(),
    productType: String(data.productType || 'accessory').trim(),
    clubType: String(data.clubType || 'universal').trim(),
    specs: data.specs && typeof data.specs === 'object' ? data.specs : {},
    // Legacy field
    category: String(data.category || '').trim(),
    // Images
    images: images,
    image: images[0] || '',
    detailImages: Array.isArray(data.detailImages) ? data.detailImages : [],
    // Content
    description: data.description || '',
    features: Array.isArray(data.features) ? data.features : [],
    // Display flags
    inCarousel: Boolean(data.inCarousel),
    isNew: Boolean(data.isNew),
    isHot: Boolean(data.isHot),
    isFeatured: Boolean(data.isFeatured),
    isActive: data.isActive !== false,
    // Variants with variantId
    variants: Array.isArray(data.variants)
      ? data.variants.map(function (v, i) {
          return {
            variantId: v.variantId || (nextId + '_v' + i),
            name: v.name || '',
            price: Number(v.price) || 0,
            specs: v.specs || {},
            stock: Number(v.stock) || 0,
            sku: v.sku || '',
          };
        })
      : [],
    // Component slots
    componentSlots: Array.isArray(data.componentSlots) ? data.componentSlots : [],
    sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : nextId,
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
  if (fields.brand !== undefined) updateFields.brand = String(fields.brand).trim();
  if (fields.model !== undefined) updateFields.model = String(fields.model).trim();
  if (fields.sku !== undefined) updateFields.sku = String(fields.sku).trim();
  if (fields.price !== undefined) updateFields.price = Number(fields.price);
  if (fields.compareAtPrice !== undefined) updateFields.compareAtPrice = Number(fields.compareAtPrice) || 0;
  if (fields.categoryId !== undefined) updateFields.categoryId = String(fields.categoryId).trim();
  if (fields.subCategoryId !== undefined) updateFields.subCategoryId = String(fields.subCategoryId).trim();
  if (fields.productType !== undefined) updateFields.productType = String(fields.productType).trim();
  if (fields.clubType !== undefined) updateFields.clubType = String(fields.clubType).trim();
  if (fields.specs !== undefined) updateFields.specs = fields.specs || {};
  if (fields.category !== undefined) updateFields.category = String(fields.category).trim();
  if (fields.images !== undefined) {
    const imgs = Array.isArray(fields.images) ? fields.images : [];
    updateFields.images = imgs;
    updateFields.image = imgs[0] || '';
  } else if (fields.image !== undefined) {
    updateFields.image = fields.image;
  }
  if (fields.detailImages !== undefined) updateFields.detailImages = Array.isArray(fields.detailImages) ? fields.detailImages : [];
  if (fields.description !== undefined) updateFields.description = fields.description;
  if (fields.features !== undefined) updateFields.features = Array.isArray(fields.features) ? fields.features : [];
  if (fields.inCarousel !== undefined) updateFields.inCarousel = Boolean(fields.inCarousel);
  if (fields.isNew !== undefined) updateFields.isNew = Boolean(fields.isNew);
  if (fields.isHot !== undefined) updateFields.isHot = Boolean(fields.isHot);
  if (fields.isFeatured !== undefined) updateFields.isFeatured = Boolean(fields.isFeatured);
  if (fields.isActive !== undefined) updateFields.isActive = Boolean(fields.isActive);
  if (fields.variants !== undefined) {
    updateFields.variants = Array.isArray(fields.variants)
      ? fields.variants.map(function (v, i) {
          return {
            variantId: v.variantId || (_id + '_v' + i),
            name: v.name || '',
            price: Number(v.price) || 0,
            specs: v.specs || {},
            stock: Number(v.stock) || 0,
            sku: v.sku || '',
          };
        })
      : [];
  }
  if (fields.componentSlots !== undefined) updateFields.componentSlots = Array.isArray(fields.componentSlots) ? fields.componentSlots : [];
  if (fields.sortOrder !== undefined) updateFields.sortOrder = Number(fields.sortOrder);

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

  // Also remove any relations involving this product
  try {
    const relsA = await db.collection('productRelations').where({ productIdA: data._id }).get();
    const relsB = await db.collection('productRelations').where({ productIdB: data._id }).get();
    const allRels = [].concat(relsA.data || [], relsB.data || []);
    for (var i = 0; i < allRels.length; i++) {
      await db.collection('productRelations').doc(allRels[i]._id).remove();
    }
  } catch (e) {
    console.warn('[productApi] Failed to clean up relations:', e.message);
  }

  if (product) {
    const fileList = [];
    if (product.image && product.image.startsWith('cloud://')) {
      fileList.push(product.image);
    }
    if (Array.isArray(product.images)) {
      product.images.forEach(function (fid) {
        if (fid && fid.startsWith('cloud://') && fileList.indexOf(fid) === -1) fileList.push(fid);
      });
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
    const res = await db.collection('categories')
      .orderBy('sortOrder', 'asc')
      .orderBy('createdAt', 'asc')
      .limit(100)
      .get();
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
    return { id: index + 1, name: name, parentId: null, level: 1, sortOrder: index, isActive: true };
  });
  return ok(categories);
}

// ── Create Category ─────────────────────────────────────────────

async function createCategory(data) {
  if (!data || !String(data.name || '').trim()) return fail('name is required');

  const name = String(data.name).trim();

  const countRes = await db.collection('categories').count();
  const nextId = countRes.total + 1;
  const now = db.serverDate();

  const doc = {
    id: nextId,
    name: name,
    nameEn: String(data.nameEn || '').trim(),
    parentId: data.parentId || null,
    level: Number(data.level) || 1,
    productType: String(data.productType || '').trim(),
    clubType: String(data.clubType || '').trim(),
    icon: String(data.icon || '').trim(),
    sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : nextId,
    isActive: data.isActive !== false,
    createdAt: now,
    updatedAt: now,
  };

  const res = await db.collection('categories').add({ data: doc });
  return ok({ _id: res._id, id: nextId, name: name });
}

// ── Update Category ─────────────────────────────────────────────

async function updateCategory(data) {
  if (!data || !data._id) return fail('Missing _id');

  const fields = {};
  if (data.name !== undefined) fields.name = String(data.name).trim();
  if (data.nameEn !== undefined) fields.nameEn = String(data.nameEn).trim();
  if (data.parentId !== undefined) fields.parentId = data.parentId || null;
  if (data.level !== undefined) fields.level = Number(data.level) || 1;
  if (data.productType !== undefined) fields.productType = String(data.productType).trim();
  if (data.clubType !== undefined) fields.clubType = String(data.clubType).trim();
  if (data.icon !== undefined) fields.icon = String(data.icon).trim();
  if (data.sortOrder !== undefined) fields.sortOrder = Number(data.sortOrder);
  if (data.isActive !== undefined) fields.isActive = Boolean(data.isActive);

  if (Object.keys(fields).length === 0) return fail('No fields to update');
  fields.updatedAt = db.serverDate();

  const res = await db.collection('categories').doc(data._id).update({ data: fields });
  return ok({ updated: res.stats.updated });
}

// ── Delete Category ─────────────────────────────────────────────

async function deleteCategory(data) {
  if (!data || !data._id) return fail('Missing _id');

  // Check for child categories
  const children = await db.collection('categories').where({ parentId: data._id }).count();
  if (children.total > 0) {
    return fail('Cannot delete: has ' + children.total + ' sub-categories. Delete them first.');
  }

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

// ── Product Relations ───────────────────────────────────────────

async function getProductRelations(data) {
  if (!data || !data.productId) return fail('Missing productId');

  const productId = data.productId;
  const relsA = await db.collection('productRelations')
    .where({ productIdA: productId })
    .limit(100)
    .get();
  const relsB = await db.collection('productRelations')
    .where({ productIdB: productId })
    .limit(100)
    .get();

  const all = [].concat(relsA.data || [], relsB.data || []);
  // Deduplicate by _id
  const seen = {};
  const unique = all.filter(function (r) {
    if (seen[r._id]) return false;
    seen[r._id] = true;
    return true;
  });

  return ok(unique);
}

async function createProductRelation(data) {
  if (!data || !data.productIdA || !data.productIdB) {
    return fail('productIdA and productIdB are required');
  }
  if (data.productIdA === data.productIdB) {
    return fail('Cannot create relation with self');
  }

  const now = db.serverDate();
  const doc = {
    productIdA: data.productIdA,
    productIdB: data.productIdB,
    relationType: data.relationType || 'generic',
    slotKeyForA: data.slotKeyForA || '',
    slotKeyForB: data.slotKeyForB || '',
    compatibility: data.compatibility || 'good',
    notes: data.notes || '',
    assemblyFeeOverride: data.assemblyFeeOverride !== undefined ? data.assemblyFeeOverride : null,
    createdAt: now,
    updatedAt: now,
  };

  const res = await db.collection('productRelations').add({ data: doc });
  return ok({ _id: res._id });
}

async function deleteProductRelation(data) {
  if (!data || !data._id) return fail('Missing _id');
  const res = await db.collection('productRelations').doc(data._id).remove();
  return ok({ removed: res.stats.removed });
}

async function getCompatibleComponents(data) {
  if (!data || !data.productId) return fail('Missing productId');

  const productId = data.productId;
  const relsA = await db.collection('productRelations').where({ productIdA: productId }).limit(100).get();
  const relsB = await db.collection('productRelations').where({ productIdB: productId }).limit(100).get();

  var componentMap = {};
  (relsA.data || []).forEach(function (rel) {
    var slotKey = rel.slotKeyForA;
    if (!slotKey) return;
    if (!componentMap[slotKey]) componentMap[slotKey] = [];
    componentMap[slotKey].push({
      productId: rel.productIdB,
      compatibility: rel.compatibility,
      notes: rel.notes,
      assemblyFeeOverride: rel.assemblyFeeOverride,
    });
  });
  (relsB.data || []).forEach(function (rel) {
    var slotKey = rel.slotKeyForB;
    if (!slotKey) return;
    if (!componentMap[slotKey]) componentMap[slotKey] = [];
    componentMap[slotKey].push({
      productId: rel.productIdA,
      compatibility: rel.compatibility,
      notes: rel.notes,
      assemblyFeeOverride: rel.assemblyFeeOverride,
    });
  });

  // Fetch product details for each component
  var result = {};
  var slotKeys = Object.keys(componentMap);
  for (var i = 0; i < slotKeys.length; i++) {
    var sk = slotKeys[i];
    var entries = componentMap[sk];
    var ids = entries.map(function (e) { return e.productId; });
    // Deduplicate ids
    ids = ids.filter(function (id, idx) { return ids.indexOf(id) === idx; });

    if (ids.length > 0) {
      var productsRes = await db.collection(COLLECTION)
        .where({ _id: _.in(ids), isActive: true })
        .limit(100)
        .get();

      var productsById = {};
      (productsRes.data || []).forEach(function (p) { productsById[p._id] = p; });

      result[sk] = entries
        .filter(function (e) { return productsById[e.productId]; })
        .map(function (e) {
          return Object.assign({}, productsById[e.productId], {
            _compatibility: e.compatibility,
            _notes: e.notes,
            _assemblyFeeOverride: e.assemblyFeeOverride,
          });
        });
    } else {
      result[sk] = [];
    }
  }

  return ok(result);
}

async function searchComponentProducts(data) {
  data = data || {};
  var conditions = { isActive: true };
  if (data.productType) conditions.productType = data.productType;
  if (data.clubType && data.clubType !== 'universal') {
    conditions.clubType = _.in([data.clubType, 'universal']);
  }
  if (data.keyword) {
    conditions.name = db.RegExp({ regexp: data.keyword, options: 'i' });
  }

  var page = data.page || 1;
  var pageSize = data.pageSize || 20;
  var skip = (page - 1) * pageSize;

  var listRes = await db.collection(COLLECTION)
    .where(conditions)
    .orderBy('sortOrder', 'asc')
    .skip(skip)
    .limit(pageSize)
    .get();

  return ok({
    list: listRes.data || [],
    page: page,
    pageSize: pageSize,
  });
}

// ── Get Stats ───────────────────────────────────────────────────

async function getStats() {
  const productCount = await db.collection(COLLECTION).count();

  let orderCount = 0;
  let totalRevenue = 0;
  try {
    const oc = await db.collection('orders').count();
    orderCount = oc.total;
  } catch (e) {
    // orders collection may not exist yet
  }

  return ok({
    productCount: productCount.total,
    orderCount: orderCount,
    totalRevenue: totalRevenue,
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
  return errors;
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

// ── Response Helpers ─────────────────────────────────────────────

function ok(data) {
  return { success: true, data: data };
}

function fail(message) {
  return { success: false, errMsg: message };
}
