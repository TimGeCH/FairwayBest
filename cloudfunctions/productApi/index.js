const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;
const COLLECTION = 'products';

// ── Action router ──────────────────────────────────────────────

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

  let query = db.collection(COLLECTION);

  if (params.category) {
    query = query.where({ category: params.category });
  }
  if (params.keyword) {
    query = query.where({
      name: db.RegExp({ regexp: params.keyword, options: 'i' }),
    });
  }

  const countRes = await query.count();
  const total = countRes.total;

  const listRes = await query
    .orderBy('createdAt', 'desc')
    .skip(skip)
    .limit(pageSize)
    .get();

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

  const doc = {
    id: nextId,
    name: String(data.name).trim(),
    price: Number(data.price),
    category: String(data.category).trim(),
    image: data.image || '',
    description: data.description || '',
    inCarousel: Boolean(data.inCarousel),
    isNew: Boolean(data.isNew),
    isHot: Boolean(data.isHot),
    isFeatured: Boolean(data.isFeatured),
    variants: Array.isArray(data.variants) ? data.variants : [],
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
  if (fields.image !== undefined) updateFields.image = fields.image;
  if (fields.description !== undefined) updateFields.description = fields.description;
  if (fields.inCarousel !== undefined) updateFields.inCarousel = Boolean(fields.inCarousel);
  if (fields.isNew !== undefined) updateFields.isNew = Boolean(fields.isNew);
  if (fields.isHot !== undefined) updateFields.isHot = Boolean(fields.isHot);
  if (fields.isFeatured !== undefined) updateFields.isFeatured = Boolean(fields.isFeatured);
  if (fields.variants !== undefined) updateFields.variants = Array.isArray(fields.variants) ? fields.variants : [];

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

  // Best-effort: clean up associated cloud storage image
  if (product && product.image && product.image.startsWith('cloud://')) {
    try {
      await cloud.deleteFile({ fileList: [product.image] });
    } catch (e) {
      console.warn('[productApi] Failed to delete image:', e.message);
    }
  }

  return ok({ removed: res.stats.removed });
}

// ── Helpers ─────────────────────────────────────────────────────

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

function ok(data) {
  return { success: true, data: data };
}

function fail(message) {
  return { success: false, errMsg: message };
}
