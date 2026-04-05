const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;
const COLLECTION = 'orders';

/*
 * Order status lifecycle:
 *   pending_payment → paid → shipped → received → reviewed
 *                   → cancelled (only from pending_payment)
 */

const STATUS = {
  PENDING_PAYMENT: 'pending_payment',
  PAID: 'paid',
  SHIPPED: 'shipped',
  RECEIVED: 'received',
  REVIEWED: 'reviewed',
  CANCELLED: 'cancelled',
};

const STATUS_LABEL = {
  pending_payment: '待付款',
  paid: '已付款',
  shipped: '待收货',
  received: '已收货',
  reviewed: '已评价',
  cancelled: '已取消',
};

exports.main = async (event, context) => {
  const { action, data } = event;
  const wxContext = cloud.getWXContext();

  try {
    switch (action) {
      // ── User-facing actions ───────────────────────────────────
      case 'create':
        return await createOrder(data, wxContext.OPENID);
      case 'getMyOrders':
        return await getMyOrders(data, wxContext.OPENID);
      case 'getDetail':
        return await getOrderDetail(data, wxContext.OPENID);
      case 'cancel':
        return await cancelOrder(data, wxContext.OPENID);
      case 'confirmReceipt':
        return await confirmReceipt(data, wxContext.OPENID);
      case 'review':
        return await reviewOrder(data, wxContext.OPENID);

      // ── Admin actions (called via HTTP API / Express proxy) ───
      case 'adminCreate':
        return await adminCreateOrder(data);
      case 'adminGetOrders':
        return await adminGetOrders(data);
      case 'adminGetDetail':
        return await adminGetDetail(data);
      case 'adminUpdateStatus':
        return await adminUpdateStatus(data);
      case 'adminGetUsers':
        return await adminGetUsers(data);
      case 'adminSetAdmin':
        return await adminSetAdmin(data);
      case 'adminRemoveAdmin':
        return await adminRemoveAdmin(data);
      case 'adminGetAdmins':
        return await adminGetAdmins();

      // ── Scan-to-login actions ────────────────────────────────────
      case 'scanLoginCreate':
        return await scanLoginCreate(data);
      case 'scanLoginConfirm':
        return await scanLoginConfirm(data, wxContext.OPENID);
      case 'scanLoginCheck':
        return await scanLoginCheck(data);
      case 'scanLoginQRCode':
        return await scanLoginQRCode(data);

      default:
        return fail('Unknown action: ' + action);
    }
  } catch (err) {
    console.error('[orderApi]', action, err);
    return fail(err.message || String(err));
  }
};

// ── Generate unique order number ─────────────────────────────────
// Format: FW + yyyyMMddHHmmss + 4 random digits
function generateOrderNo() {
  var now = new Date();
  var y = now.getFullYear();
  var M = String(now.getMonth() + 1).padStart(2, '0');
  var d = String(now.getDate()).padStart(2, '0');
  var h = String(now.getHours()).padStart(2, '0');
  var m = String(now.getMinutes()).padStart(2, '0');
  var s = String(now.getSeconds()).padStart(2, '0');
  var rand = String(Math.floor(1000 + Math.random() * 9000));
  return 'FW' + y + M + d + h + m + s + rand;
}

// ══════════════════════════════════════════════════════════════════
// USER ACTIONS
// ══════════════════════════════════════════════════════════════════

async function createOrder(data, openid) {
  if (!data) return fail('Missing order data');
  if (!Array.isArray(data.items) || data.items.length === 0) {
    return fail('Order must have at least one item');
  }
  if (!data.address || !data.address.name) {
    return fail('Delivery address is required');
  }

  var items = data.items.map(function (item) {
    var orderItem = {
      productId: item.productId || '',
      productNumId: item.productNumId || item.id || 0,
      name: String(item.name || ''),
      image: item.image || '',
      variant: item.variant || '',
      price: Number(item.price) || 0,
      quantity: Number(item.quantity) || 1,
    };
    if (Array.isArray(item.variantPath) && item.variantPath.length > 0) {
      orderItem.variantPath = item.variantPath;
    }
    return orderItem;
  });

  var subtotal = items.reduce(function (sum, i) {
    return sum + i.price * i.quantity;
  }, 0);
  var shippingFee = Number(data.shippingFee) || 0;
  var totalAmount = subtotal + shippingFee;

  var now = db.serverDate();
  var orderNo = generateOrderNo();

  var doc = {
    _openid: openid,
    orderNo: orderNo,
    status: STATUS.PENDING_PAYMENT,
    statusLabel: STATUS_LABEL[STATUS.PENDING_PAYMENT],
    items: items,
    subtotal: subtotal,
    shippingFee: shippingFee,
    totalAmount: totalAmount,
    address: {
      name: String(data.address.name || ''),
      phone: String(data.address.phone || ''),
      province: String(data.address.province || ''),
      city: String(data.address.city || ''),
      district: String(data.address.district || ''),
      detail: String(data.address.detail || ''),
    },
    paymentMethod: data.paymentMethod || 'wechat',
    remark: data.remark || '',
    adminNote: '',
    createdBy: 'user',
    createdAt: now,
    paidAt: null,
    shippedAt: null,
    receivedAt: null,
    reviewedAt: null,
    cancelledAt: null,
    trackingCompany: '',
    trackingNumber: '',
    review: null,
  };

  var res = await db.collection(COLLECTION).add({ data: doc });
  return ok({ _id: res._id, orderNo: orderNo });
}

async function getMyOrders(data, openid) {
  var query = db.collection(COLLECTION).where({ _openid: openid });

  if (data && data.status && data.status !== 'all') {
    query = query.where({ _openid: openid, status: data.status });
  }

  var res = await query
    .orderBy('createdAt', 'desc')
    .limit(50)
    .get();

  return ok(res.data || []);
}

async function getOrderDetail(data, openid) {
  if (!data || !data._id) return fail('Missing _id');

  var res = await db.collection(COLLECTION).doc(data._id).get();
  var order = res.data;

  if (!order || order._openid !== openid) {
    return fail('Order not found');
  }

  return ok(order);
}

async function cancelOrder(data, openid) {
  if (!data || !data._id) return fail('Missing _id');

  var res = await db.collection(COLLECTION).doc(data._id).get();
  var order = res.data;

  if (!order || order._openid !== openid) return fail('Order not found');
  if (order.status !== STATUS.PENDING_PAYMENT) {
    return fail('Only unpaid orders can be cancelled');
  }

  await db.collection(COLLECTION).doc(data._id).update({
    data: {
      status: STATUS.CANCELLED,
      statusLabel: STATUS_LABEL[STATUS.CANCELLED],
      cancelledAt: db.serverDate(),
    },
  });

  return ok({ cancelled: true });
}

async function confirmReceipt(data, openid) {
  if (!data || !data._id) return fail('Missing _id');

  var res = await db.collection(COLLECTION).doc(data._id).get();
  var order = res.data;

  if (!order || order._openid !== openid) return fail('Order not found');
  if (order.status !== STATUS.SHIPPED) {
    return fail('Order is not in shipped status');
  }

  await db.collection(COLLECTION).doc(data._id).update({
    data: {
      status: STATUS.RECEIVED,
      statusLabel: STATUS_LABEL[STATUS.RECEIVED],
      receivedAt: db.serverDate(),
    },
  });

  return ok({ received: true });
}

async function reviewOrder(data, openid) {
  if (!data || !data._id) return fail('Missing _id');
  if (!data.rating || data.rating < 1 || data.rating > 5) {
    return fail('Rating must be between 1 and 5');
  }

  var res = await db.collection(COLLECTION).doc(data._id).get();
  var order = res.data;

  if (!order || order._openid !== openid) return fail('Order not found');
  if (order.status !== STATUS.RECEIVED) {
    return fail('Order must be received before reviewing');
  }

  await db.collection(COLLECTION).doc(data._id).update({
    data: {
      status: STATUS.REVIEWED,
      statusLabel: STATUS_LABEL[STATUS.REVIEWED],
      reviewedAt: db.serverDate(),
      review: {
        rating: Number(data.rating),
        content: String(data.content || ''),
      },
    },
  });

  return ok({ reviewed: true });
}

// ══════════════════════════════════════════════════════════════════
// ADMIN ACTIONS (bypass _openid checks, full control)
// ══════════════════════════════════════════════════════════════════

async function adminCreateOrder(data) {
  if (!data) return fail('Missing order data');
  if (!data.buyerOpenid) return fail('buyerOpenid is required');
  if (!Array.isArray(data.items) || data.items.length === 0) {
    return fail('Order must have at least one item');
  }

  var items = data.items.map(function (item) {
    var orderItem = {
      productId: item.productId || '',
      productNumId: item.productNumId || item.id || 0,
      name: String(item.name || ''),
      image: item.image || '',
      variant: item.variant || '',
      price: Number(item.price) || 0,
      quantity: Number(item.quantity) || 1,
    };
    if (Array.isArray(item.variantPath) && item.variantPath.length > 0) {
      orderItem.variantPath = item.variantPath;
    }
    return orderItem;
  });

  var subtotal = items.reduce(function (sum, i) {
    return sum + i.price * i.quantity;
  }, 0);
  var shippingFee = Number(data.shippingFee) || 0;
  var totalAmount = subtotal + shippingFee;
  var orderNo = generateOrderNo();
  var now = db.serverDate();

  var doc = {
    _openid: data.buyerOpenid,
    orderNo: orderNo,
    status: data.status || STATUS.PENDING_PAYMENT,
    statusLabel: STATUS_LABEL[data.status || STATUS.PENDING_PAYMENT],
    items: items,
    subtotal: subtotal,
    shippingFee: shippingFee,
    totalAmount: totalAmount,
    address: data.address || { name: '', phone: '', province: '', city: '', district: '', detail: '' },
    paymentMethod: data.paymentMethod || 'admin',
    remark: data.remark || '',
    adminNote: data.adminNote || '',
    createdBy: 'admin',
    createdAt: now,
    paidAt: null,
    shippedAt: null,
    receivedAt: null,
    reviewedAt: null,
    cancelledAt: null,
    trackingCompany: '',
    trackingNumber: '',
    review: null,
  };

  var res = await db.collection(COLLECTION).add({ data: doc });
  return ok({ _id: res._id, orderNo: orderNo });
}

async function adminGetOrders(data) {
  data = data || {};
  var page = data.page || 1;
  var pageSize = data.pageSize || 20;
  var skip = (page - 1) * pageSize;

  var conditions = {};
  if (data.status && data.status !== 'all') conditions.status = data.status;
  if (data.keyword) {
    conditions.orderNo = db.RegExp({ regexp: data.keyword, options: 'i' });
  }

  var query = db.collection(COLLECTION);
  if (Object.keys(conditions).length > 0) {
    query = query.where(conditions);
  }

  var listRes = await query
    .orderBy('createdAt', 'desc')
    .skip(skip)
    .limit(pageSize)
    .get();

  var countRes = await query.count();

  return ok({
    list: listRes.data || [],
    total: countRes.total,
    page: page,
    pageSize: pageSize,
  });
}

async function adminGetDetail(data) {
  if (!data || !data._id) return fail('Missing _id');
  var res = await db.collection(COLLECTION).doc(data._id).get();
  return ok(res.data);
}

async function adminUpdateStatus(data) {
  if (!data || !data._id) return fail('Missing _id');
  if (!data.status) return fail('Missing status');

  var validStatuses = Object.values(STATUS);
  if (validStatuses.indexOf(data.status) === -1) {
    return fail('Invalid status: ' + data.status);
  }

  var updateFields = {
    status: data.status,
    statusLabel: STATUS_LABEL[data.status],
  };

  // Auto-set timestamps based on status transition
  if (data.status === STATUS.PAID) updateFields.paidAt = db.serverDate();
  if (data.status === STATUS.SHIPPED) {
    updateFields.shippedAt = db.serverDate();
    if (data.trackingCompany) updateFields.trackingCompany = data.trackingCompany;
    if (data.trackingNumber) updateFields.trackingNumber = data.trackingNumber;
  }
  if (data.status === STATUS.RECEIVED) updateFields.receivedAt = db.serverDate();
  if (data.status === STATUS.CANCELLED) updateFields.cancelledAt = db.serverDate();

  if (data.adminNote !== undefined) updateFields.adminNote = data.adminNote;

  await db.collection(COLLECTION).doc(data._id).update({ data: updateFields });

  if (data.status === STATUS.PAID) {
    await deductStock(data._id);
  }

  return ok({ updated: true });
}

// ── Stock Deduction ──────────────────────────────────────────────

function computeTotalVariantStock(variants) {
  if (!Array.isArray(variants) || variants.length === 0) return 0;
  var total = 0;
  for (var i = 0; i < variants.length; i++) {
    var v = variants[i];
    if (Array.isArray(v.children) && v.children.length > 0) {
      total += computeTotalVariantStock(v.children);
    } else {
      total += (v.stock || 0);
    }
  }
  return total;
}

function deductVariantStock(variants, variantPath, qty) {
  if (!Array.isArray(variantPath) || variantPath.length === 0) return variants;
  var targetId = variantPath[0].id || variantPath[0];
  var result = [];
  for (var i = 0; i < variants.length; i++) {
    var v = Object.assign({}, variants[i]);
    if (v.children) v.children = v.children.slice();
    if (v.id === targetId) {
      if (variantPath.length === 1) {
        v.stock = Math.max(0, (v.stock || 0) - qty);
      } else if (Array.isArray(v.children)) {
        v.children = deductVariantStock(v.children, variantPath.slice(1), qty);
      }
    }
    result.push(v);
  }
  return result;
}

async function deductStock(orderId) {
  try {
    var orderRes = await db.collection(COLLECTION).doc(orderId).get();
    var order = orderRes.data;
    if (!order || !Array.isArray(order.items)) return;

    for (var i = 0; i < order.items.length; i++) {
      var item = order.items[i];
      var qty = item.quantity || 1;
      var numId = item.productNumId || item.productId;
      if (!numId) continue;

      var prodQuery = await db.collection('products').where({ id: numId }).get();
      if (prodQuery.data.length === 0) continue;
      var prod = prodQuery.data[0];

      if (item.variantPath && Array.isArray(item.variantPath) && item.variantPath.length > 0) {
        var updatedVariants = deductVariantStock(prod.variants || [], item.variantPath, qty);
        var totalStock = computeTotalVariantStock(updatedVariants);
        await db.collection('products').doc(prod._id).update({
          data: { variants: updatedVariants, stock: totalStock },
        });
      } else {
        var newStock = Math.max(0, (prod.stock || 0) - qty);
        await db.collection('products').doc(prod._id).update({ data: { stock: newStock } });
      }
    }
  } catch (e) {
    console.error('[orderApi] deductStock failed:', e);
  }
}

// ══════════════════════════════════════════════════════════════════
// ADMIN: USERS
// ══════════════════════════════════════════════════════════════════

async function adminGetUsers(data) {
  data = data || {};
  var page = data.page || 1;
  var pageSize = data.pageSize || 20;
  var skip = (page - 1) * pageSize;

  var conditions = {};
  if (data.keyword) {
    conditions._openid = db.RegExp({ regexp: data.keyword, options: 'i' });
  }
  if (data.nicknameKeyword) {
    conditions.nickname = db.RegExp({ regexp: data.nicknameKeyword, options: 'i' });
  }

  var query = db.collection('users');
  if (Object.keys(conditions).length > 0) {
    query = query.where(conditions);
  }

  var listRes = await query
    .orderBy('createdAt', 'desc')
    .skip(skip)
    .limit(pageSize)
    .get();

  var countRes = await db.collection('users').count();

  return ok({
    list: listRes.data || [],
    total: countRes.total,
    page: page,
    pageSize: pageSize,
  });
}

// ── Admin User Management ────────────────────────────────────────

async function adminSetAdmin(data) {
  if (!data || !data._id) return fail('Missing user _id');
  await db.collection('users').doc(data._id).update({
    data: { isAdmin: true, adminSetAt: db.serverDate() },
  });
  return ok({ updated: true });
}

async function adminRemoveAdmin(data) {
  if (!data || !data._id) return fail('Missing user _id');
  await db.collection('users').doc(data._id).update({
    data: { isAdmin: false },
  });
  return ok({ updated: true });
}

async function adminGetAdmins() {
  var res = await db.collection('users')
    .where({ isAdmin: true })
    .orderBy('adminSetAt', 'desc')
    .limit(100)
    .get();
  return ok(res.data || []);
}

// ── Scan-to-Login ────────────────────────────────────────────────

var SCAN_LOGIN_COLLECTION = 'scan_login_tokens';

async function scanLoginCreate(data) {
  var token = 'SL' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  var expiresAt = new Date(Date.now() + 5 * 60 * 1000);
  await db.collection(SCAN_LOGIN_COLLECTION).add({
    data: {
      token: token,
      status: 'pending',
      openid: null,
      nickname: null,
      avatarUrl: null,
      createdAt: db.serverDate(),
      expiresAt: expiresAt,
    },
  });
  return ok({ token: token, expiresAt: expiresAt.toISOString() });
}

async function scanLoginConfirm(data, openid) {
  if (!data || !data.token) return fail('Missing token');
  if (!openid) return fail('Cannot identify user');

  var tokenRes = await db.collection(SCAN_LOGIN_COLLECTION)
    .where({ token: data.token, status: 'pending' })
    .limit(1)
    .get();

  if (tokenRes.data.length === 0) return fail('Token invalid or expired');

  var tokenDoc = tokenRes.data[0];
  if (new Date(tokenDoc.expiresAt) < new Date()) {
    await db.collection(SCAN_LOGIN_COLLECTION).doc(tokenDoc._id).update({ data: { status: 'expired' } });
    return fail('Token expired');
  }

  var userRes = await db.collection('users')
    .where({ _openid: openid })
    .limit(1)
    .get();

  if (userRes.data.length === 0) return fail('User not found');
  var user = userRes.data[0];

  if (!user.isAdmin) return fail('NOT_ADMIN');

  await db.collection(SCAN_LOGIN_COLLECTION).doc(tokenDoc._id).update({
    data: {
      status: 'confirmed',
      openid: openid,
      nickname: user.nickname || '',
      avatarUrl: user.avatarUrl || '',
      confirmedAt: db.serverDate(),
    },
  });
  return ok({ confirmed: true });
}

async function scanLoginCheck(data) {
  if (!data || !data.token) return fail('Missing token');

  var res = await db.collection(SCAN_LOGIN_COLLECTION)
    .where({ token: data.token })
    .limit(1)
    .get();

  if (res.data.length === 0) return ok({ status: 'not_found' });

  var doc = res.data[0];
  if (doc.status === 'confirmed') {
    await db.collection(SCAN_LOGIN_COLLECTION).doc(doc._id).remove();
    return ok({
      status: 'confirmed',
      openid: doc.openid,
      nickname: doc.nickname,
      avatarUrl: doc.avatarUrl,
    });
  }

  if (new Date(doc.expiresAt) < new Date()) {
    await db.collection(SCAN_LOGIN_COLLECTION).doc(doc._id).remove();
    return ok({ status: 'expired' });
  }

  return ok({ status: 'pending' });
}

async function scanLoginQRCode(data) {
  if (!data || !data.token) return fail('Missing token');

  try {
    var result = await cloud.openapi.wxacode.getUnlimited({
      scene: data.token,
      page: 'pages/scan-login/index',
      width: 280,
      autoColor: false,
      lineColor: { r: 0, g: 0, b: 0 },
      isHyaline: false,
    });

    if (result.errCode !== 0 && result.errCode !== undefined) {
      return fail('QR code generation failed: ' + (result.errMsg || result.errCode));
    }

    var base64 = result.buffer.toString('base64');
    return ok({ qrcode: 'data:image/png;base64,' + base64 });
  } catch (err) {
    console.error('[scanLoginQRCode]', err);
    return fail('QR code generation error: ' + (err.message || String(err)));
  }
}

// ── Helpers ─────────────────────────────────────────────────────

function ok(data) {
  return { success: true, data: data };
}

function fail(message) {
  return { success: false, errMsg: message };
}
