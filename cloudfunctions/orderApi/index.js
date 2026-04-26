const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const nodemailer = require('nodemailer');

const db = cloud.database();
const _ = db.command;
const COLLECTION = 'orders';

// ── Email notification config (read from environment variables) ──
const SMTP_HOST = process.env.SMTP_HOST || '';
const SMTP_PORT = Number(process.env.SMTP_PORT) || 465;
const SMTP_USER = process.env.SMTP_USER || '';
const SMTP_PASS = process.env.SMTP_PASS || '';
const NOTIFY_TO = process.env.NOTIFY_TO || '';

var _transporter = null;
function _getTransporter() {
  if (_transporter) return _transporter;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) return null;
  _transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure: SMTP_PORT === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
  return _transporter;
}

function _sendNotification(subject, html) {
  var transporter = _getTransporter();
  if (!transporter || !NOTIFY_TO) return;
  transporter.sendMail({
    from: '"Fairway Beast" <' + SMTP_USER + '>',
    to: NOTIFY_TO,
    subject: subject,
    html: html,
  }).catch(function (err) {
    console.error('[orderApi] Email notification failed:', err.message);
  });
}

function _buildNewOrderEmail(orderNo, items, addressDoc, deliveryMethod, subtotal, shippingFee, totalAmount, remark) {
  var itemRows = items.map(function (item) {
    return '<tr>'
      + '<td style="padding:8px 12px;border-bottom:1px solid #eee;">' + item.name + (item.variant ? ' <span style="color:#888;">(' + item.variant + ')</span>' : '') + '</td>'
      + '<td style="padding:8px 12px;border-bottom:1px solid #eee;text-align:center;">' + item.quantity + '</td>'
      + '<td style="padding:8px 12px;border-bottom:1px solid #eee;text-align:right;">$' + item.price.toFixed(2) + '</td>'
      + '<td style="padding:8px 12px;border-bottom:1px solid #eee;text-align:right;">$' + (item.price * item.quantity).toFixed(2) + '</td>'
      + '</tr>';
  }).join('');

  var addr = addressDoc || {};
  var addressLine = [addr.streetAddress, addr.city, addr.state, addr.postcode].filter(Boolean).join(', ') || '—';
  var methodLabel = deliveryMethod === 'pickup' ? '自提 Pickup' : '邮寄 Delivery';

  return '<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;max-width:600px;margin:0 auto;padding:20px;color:#333;">'
    + '<div style="background:#000;color:#fff;padding:20px 24px;text-align:center;letter-spacing:2px;font-size:18px;font-weight:700;">FAIRWAY BEAST</div>'
    + '<div style="padding:24px 0;">'
    + '<h2 style="margin:0 0 4px;font-size:16px;color:#000;">New Order / 新订单通知</h2>'
    + '<p style="margin:0 0 20px;color:#888;font-size:13px;">Order No: <strong style="color:#000;">' + orderNo + '</strong></p>'
    + '<table style="width:100%;border-collapse:collapse;font-size:13px;">'
    + '<thead><tr style="background:#f5f5f5;">'
    + '<th style="padding:8px 12px;text-align:left;">Item</th>'
    + '<th style="padding:8px 12px;text-align:center;">Qty</th>'
    + '<th style="padding:8px 12px;text-align:right;">Price</th>'
    + '<th style="padding:8px 12px;text-align:right;">Subtotal</th>'
    + '</tr></thead><tbody>' + itemRows + '</tbody></table>'
    + '<div style="margin-top:16px;padding:16px;background:#fafafa;font-size:13px;">'
    + '<div style="margin-bottom:6px;"><strong>Subtotal:</strong> $' + subtotal.toFixed(2) + '</div>'
    + '<div style="margin-bottom:6px;"><strong>Shipping:</strong> $' + shippingFee.toFixed(2) + '</div>'
    + '<div style="font-size:15px;font-weight:700;color:#000;"><strong>Total: $' + totalAmount.toFixed(2) + '</strong></div>'
    + '</div>'
    + '<div style="margin-top:16px;padding:16px;background:#fafafa;font-size:13px;">'
    + '<div style="margin-bottom:6px;"><strong>Delivery:</strong> ' + methodLabel + '</div>'
    + '<div style="margin-bottom:6px;"><strong>Contact:</strong> ' + (addr.name || '—') + ' / ' + (addr.phone || '—') + '</div>'
    + '<div><strong>Address:</strong> ' + addressLine + '</div>'
    + (remark ? '<div style="margin-top:6px;"><strong>Remark:</strong> ' + remark + '</div>' : '')
    + '</div>'
    + '</div>'
    + '<div style="padding:16px 0;border-top:1px solid #eee;text-align:center;color:#aaa;font-size:11px;">This is an automated notification from Fairway Beast Admin System.</div>'
    + '</body></html>';
}

function _buildPaidEmail(orderNo, totalAmount, paymentMethod) {
  var methodLabel = paymentMethod === 'points' ? 'Beast Energy Points' : (paymentMethod || 'Online Payment');
  return '<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;max-width:600px;margin:0 auto;padding:20px;color:#333;">'
    + '<div style="background:#000;color:#fff;padding:20px 24px;text-align:center;letter-spacing:2px;font-size:18px;font-weight:700;">FAIRWAY BEAST</div>'
    + '<div style="padding:24px 0;text-align:center;">'
    + '<h2 style="margin:0 0 8px;font-size:16px;color:#16a34a;">Payment Confirmed / 付款成功</h2>'
    + '<p style="margin:0 0 12px;color:#888;font-size:13px;">Order No: <strong style="color:#000;">' + orderNo + '</strong></p>'
    + '<div style="font-size:24px;font-weight:700;color:#000;">$' + totalAmount.toFixed(2) + '</div>'
    + '<div style="margin-top:8px;color:#888;font-size:13px;">Payment Method: ' + methodLabel + '</div>'
    + '</div>'
    + '<div style="padding:16px 0;border-top:1px solid #eee;text-align:center;color:#aaa;font-size:11px;">Please prepare the order for shipment/pickup.</div>'
    + '</body></html>';
}

/*
 * Order status lifecycle:
 *   pending_payment → paid → shipped → received → completed (auto after 14 days)
 *                   → cancelled (only from pending_payment)
 */

const STATUS = {
  PENDING_PAYMENT: 'pending_payment',
  PAID: 'paid',
  SHIPPED: 'shipped',
  RECEIVED: 'received',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
};

const STATUS_LABEL = {
  pending_payment: '待付款',
  paid: '已付款',
  shipped: '待收货',
  received: '已收货',
  completed: '已完成',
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
      case 'updateDelivery':
        return await updateOrderDelivery(data, wxContext.OPENID);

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

      // ── Points management ─────────────────────────────────────
      case 'adminGetPoints':
        return await adminGetPoints(data);
      case 'adminAddPoints':
        return await adminAddPoints(data);
      case 'adminSetPoints':
        return await adminSetPoints(data);
      case 'adminGetPointsLog':
        return await adminGetPointsLog(data);
      case 'adminGetAllPointsLog':
        return await adminGetAllPointsLog(data);
      case 'getMyPoints':
        return await getMyPoints(wxContext.OPENID);
      case 'payWithPoints':
        return await payWithPoints(data, wxContext.OPENID);

      // ── Scheduled / maintenance actions ────────────────────────
      case 'refundPointsOrder':
        return await refundPointsOrder(data);
      case 'autoCloseExpiredOrders':
        return await autoCloseExpiredOrders(data);
      case 'autoCompleteReceivedOrders':
        return await autoCompleteReceivedOrders(data);

      // ── Admin account management ────────────────────────────────
      case 'adminAccountCreate':
        return await adminAccountCreate(data);
      case 'adminAccountList':
        return await adminAccountList();
      case 'adminAccountDelete':
        return await adminAccountDelete(data);
      case 'adminAccountGetByUsername':
        return await adminAccountGetByUsername(data);
      case 'adminAccountUpdatePassword':
        return await adminAccountUpdatePassword(data);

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

  var deliveryMethod = data.deliveryMethod || 'delivery';
  if (deliveryMethod !== 'delivery' && deliveryMethod !== 'pickup') {
    return fail('Invalid delivery method');
  }

  if (deliveryMethod === 'delivery' && (!data.address || !data.address.name)) {
    return fail('Delivery address is required');
  }
  if (deliveryMethod === 'pickup') {
    if (!data.address || !data.address.name) {
      return fail('Pickup contact name is required');
    }
    if (!data.address.phone) {
      return fail('Pickup contact phone is required');
    }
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

  var shippingFee = 0;
  if (deliveryMethod === 'delivery') {
    shippingFee = await _validateShippingFee(data.address, Number(data.shippingFee) || 0);
  }

  var totalAmount = subtotal + shippingFee;

  var now = db.serverDate();
  var orderNo = generateOrderNo();

  var addressDoc = {
    name: String(data.address.name || ''),
    phone: String(data.address.phone || ''),
    streetAddress: String(data.address.streetAddress || data.address.detail || ''),
    city: String(data.address.city || ''),
    state: String(data.address.state || data.address.province || ''),
    postcode: String(data.address.postcode || data.address.district || ''),
  };

  var doc = {
    _openid: openid,
    orderNo: orderNo,
    status: STATUS.PENDING_PAYMENT,
    statusLabel: STATUS_LABEL[STATUS.PENDING_PAYMENT],
    items: items,
    subtotal: subtotal,
    shippingFee: shippingFee,
    totalAmount: totalAmount,
    deliveryMethod: deliveryMethod,
    address: addressDoc,
    paymentMethod: data.paymentMethod || 'wechat',
    remark: data.remark || '',
    adminNote: '',
    createdBy: 'user',
    createdAt: now,
    paidAt: null,
    shippedAt: null,
    receivedAt: null,
    completedAt: null,
    cancelledAt: null,
    trackingCompany: '',
    trackingNumber: '',
    omipay: null,
  };

  var res = await db.collection(COLLECTION).add({ data: doc });

  _sendNotification(
    '🛒 New Order ' + orderNo,
    _buildNewOrderEmail(orderNo, items, addressDoc, deliveryMethod, subtotal, shippingFee, totalAmount, data.remark || ''),
  );

  return ok({ _id: res._id, orderNo: orderNo });
}

async function _validateShippingFee(address, clientFee) {
  var city = (address && address.city) ? address.city.trim().toLowerCase() : '';
  var rulesRes = await db.collection('shipping_rules').orderBy('sortOrder', 'asc').limit(100).get();
  var rules = rulesRes.data || [];

  if (rules.length === 0) return clientFee;

  var serverFee = 0;
  var matched = false;

  for (var i = 0; i < rules.length; i++) {
    if (rules[i].isDefault) continue;
    if ((rules[i].zoneName || '').toLowerCase() === city) {
      serverFee = rules[i].fee;
      matched = true;
      break;
    }
  }

  if (!matched) {
    for (var k = 0; k < rules.length; k++) {
      if (rules[k].isDefault) { serverFee = rules[k].fee; break; }
    }
  }

  return serverFee;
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

async function updateOrderDelivery(data, openid) {
  if (!data || !data._id) return fail('Missing _id');
  if (!data.deliveryMethod) return fail('Missing deliveryMethod');

  var res = await db.collection(COLLECTION).doc(data._id).get();
  var order = res.data;
  if (!order || order._openid !== openid) return fail('Order not found');
  if (order.status !== STATUS.PENDING_PAYMENT) {
    return fail('Only pending payment orders can be updated');
  }

  var addressObj = null;
  var shippingFee = 0;

  if (data.deliveryMethod === 'delivery') {
    if (!data.address || !data.address.name || !data.address.phone) {
      return fail('Delivery address is required');
    }
    addressObj = {
      name: String(data.address.name || ''),
      phone: String(data.address.phone || ''),
      streetAddress: String(data.address.streetAddress || ''),
      city: String(data.address.city || ''),
      state: String(data.address.state || ''),
      postcode: String(data.address.postcode || ''),
    };
  } else if (data.deliveryMethod === 'pickup') {
    if (!data.address || !data.address.name) return fail('Pickup contact name is required');
    addressObj = {
      name: String(data.address.name || ''),
      phone: String(data.address.phone || ''),
      streetAddress: String(data.address.streetAddress || ''),
      city: String(data.address.city || ''),
      state: String(data.address.state || ''),
      postcode: String(data.address.postcode || ''),
    };
  }

  if (data.deliveryMethod === 'delivery') {

    var rules = (await db.collection('shipping_rules').orderBy('sortOrder', 'asc').limit(100).get()).data || [];
    var city = (data.address.city || '').trim().toLowerCase();
    var matched = false;
    for (var i = 0; i < rules.length; i++) {
      if (rules[i].isDefault) continue;
      if ((rules[i].zoneName || '').toLowerCase() === city) {
        shippingFee = rules[i].fee;
        matched = true;
        break;
      }
    }
    if (!matched) {
      for (var j = 0; j < rules.length; j++) {
        if (rules[j].isDefault) { shippingFee = rules[j].fee; break; }
      }
    }
  }

  var discountVal = order.discount || 0;
  var totalAmount = Math.max(0, (order.subtotal || 0) + shippingFee - discountVal);

  await db.collection(COLLECTION).doc(data._id).update({
    data: {
      deliveryMethod: data.deliveryMethod,
      address: _.set(addressObj),
      shippingFee: shippingFee,
      totalAmount: totalAmount,
    },
  });
  return ok({ updated: true, shippingFee: shippingFee, totalAmount: totalAmount });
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
  var discountAmount = Math.min(Math.max(Number(data.discount) || 0, 0), subtotal);
  var totalAmount = Math.max(0, subtotal + shippingFee - discountAmount);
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
    discount: discountAmount,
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
    completedAt: null,
    cancelledAt: null,
    trackingCompany: '',
    trackingNumber: '',
    omipay: null,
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

  if (data.status === STATUS.PAID) {
    updateFields.paidAt = db.serverDate();
    updateFields.paymentMethod = data.paymentMethod || 'manual';
  }
  if (data.status === STATUS.SHIPPED) {
    updateFields.shippedAt = db.serverDate();
    if (data.trackingCompany) updateFields.trackingCompany = data.trackingCompany;
    if (data.trackingNumber) updateFields.trackingNumber = data.trackingNumber;
  }
  if (data.status === STATUS.RECEIVED) updateFields.receivedAt = db.serverDate();
  if (data.status === STATUS.COMPLETED) updateFields.completedAt = db.serverDate();
  if (data.status === STATUS.CANCELLED) updateFields.cancelledAt = db.serverDate();

  if (data.adminNote !== undefined) updateFields.adminNote = data.adminNote;

  await db.collection(COLLECTION).doc(data._id).update({ data: updateFields });

  if (data.status === STATUS.PAID) {
    await deductStock(data._id);
    try {
      var orderDoc = (await db.collection(COLLECTION).doc(data._id).get()).data;
      if (orderDoc) {
        _sendNotification(
          '💰 Payment Confirmed ' + (orderDoc.orderNo || ''),
          _buildPaidEmail(orderDoc.orderNo || '', orderDoc.totalAmount || 0, data.paymentMethod || 'manual'),
        );
      }
    } catch (e) { /* ignore fetch failure */ }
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

// ── Admin Account Management (adminusers collection) ─────────────

var ADMIN_COLLECTION = 'adminusers';
var _adminCollectionReady = false;

async function ensureAdminCollection() {
  if (_adminCollectionReady) return;
  try {
    await db.createCollection(ADMIN_COLLECTION);
  } catch (e) {
    if (e.errCode !== -502003 && !/already exist/i.test(e.message || '')) {
      console.warn('[ensureAdminCollection]', e.errCode, e.message);
    }
  }
  _adminCollectionReady = true;
}

async function adminAccountCreate(data) {
  if (!data || !data.username || !data.passwordHash) {
    return fail('Missing username or passwordHash');
  }
  await ensureAdminCollection();

  var existing = await db.collection(ADMIN_COLLECTION)
    .where({ username: data.username })
    .limit(1)
    .get();
  if (existing.data.length > 0) return fail('Username already exists');

  var role = data.role || 'admin';
  var addRes = await db.collection(ADMIN_COLLECTION).add({
    data: {
      username: data.username,
      passwordHash: data.passwordHash,
      role: role,
      mustChangePassword: true,
      previousPasswords: [data.passwordHash],
      createdAt: db.serverDate(),
      lastLoginAt: null,
    },
  });
  return ok({ _id: addRes._id, username: data.username, role: role });
}

async function adminAccountList() {
  await ensureAdminCollection();
  var res = await db.collection(ADMIN_COLLECTION)
    .field({ _id: true, username: true, role: true, mustChangePassword: true, createdAt: true, lastLoginAt: true })
    .orderBy('createdAt', 'desc')
    .limit(100)
    .get();
  return ok(res.data || []);
}

async function adminAccountDelete(data) {
  if (!data || !data._id) return fail('Missing _id');
  var doc = await db.collection(ADMIN_COLLECTION).doc(data._id).get();
  if (doc.data && doc.data.role === 'owner') return fail('Cannot delete owner account');
  await db.collection(ADMIN_COLLECTION).doc(data._id).remove();
  return ok({ deleted: true });
}

async function adminAccountGetByUsername(data) {
  if (!data || !data.username) return fail('Missing username');
  await ensureAdminCollection();
  var res = await db.collection(ADMIN_COLLECTION)
    .where({ username: data.username })
    .limit(1)
    .get();
  if (res.data.length === 0) return ok(null);

  var account = res.data[0];
  await db.collection(ADMIN_COLLECTION).doc(account._id).update({
    data: { lastLoginAt: db.serverDate() },
  });
  return ok(account);
}

async function adminAccountUpdatePassword(data) {
  if (!data || !data._id || !data.newPasswordHash) return fail('Missing _id or newPasswordHash');
  await ensureAdminCollection();

  var res = await db.collection(ADMIN_COLLECTION).doc(data._id).get();
  var account = res.data;
  var prev = account.previousPasswords || [];

  await db.collection(ADMIN_COLLECTION).doc(data._id).update({
    data: {
      passwordHash: data.newPasswordHash,
      mustChangePassword: false,
      previousPasswords: _.push(data.newPasswordHash),
    },
  });
  return ok({ updated: true, previousCount: prev.length });
}

// ══════════════════════════════════════════════════════════════════
// AUTO-CLOSE EXPIRED UNPAID ORDERS
// Can be triggered by: WeChat cloud timer trigger, admin API, or cron
// Default timeout: 30 minutes
// ══════════════════════════════════════════════════════════════════

async function autoCloseExpiredOrders(data) {
  var timeoutMinutes = (data && data.timeoutMinutes) || 30;
  var cutoff = new Date(Date.now() - timeoutMinutes * 60 * 1000);

  var BATCH = 20;
  var totalClosed = 0;

  async function closeBatch() {
    var res = await db.collection(COLLECTION)
      .where({
        status: STATUS.PENDING_PAYMENT,
        createdAt: _.lt(cutoff),
      })
      .limit(BATCH)
      .get();

    var orders = res.data || [];
    if (orders.length === 0) return;

    for (var i = 0; i < orders.length; i++) {
      await db.collection(COLLECTION).doc(orders[i]._id).update({
        data: {
          status: STATUS.CANCELLED,
          statusLabel: STATUS_LABEL[STATUS.CANCELLED],
          cancelledAt: db.serverDate(),
          adminNote: (orders[i].adminNote ? orders[i].adminNote + ' | ' : '') +
            'Auto-closed: unpaid for ' + timeoutMinutes + ' min',
        },
      });
      totalClosed++;
    }

    if (orders.length === BATCH) {
      await closeBatch();
    }
  }

  await closeBatch();
  console.log('[orderApi] autoCloseExpiredOrders: closed', totalClosed, 'orders (timeout:', timeoutMinutes, 'min)');
  return ok({ closed: totalClosed, timeoutMinutes: timeoutMinutes });
}

// ══════════════════════════════════════════════════════════════════
// AUTO-COMPLETE RECEIVED ORDERS
// Transitions received orders to completed after N days (default 14)
// ══════════════════════════════════════════════════════════════════

async function autoCompleteReceivedOrders(data) {
  var days = (data && data.days) || 14;
  var cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  var BATCH = 20;
  var totalCompleted = 0;

  async function completeBatch() {
    var res = await db.collection(COLLECTION)
      .where({
        status: STATUS.RECEIVED,
        receivedAt: _.lt(cutoff),
      })
      .limit(BATCH)
      .get();

    var orders = res.data || [];
    if (orders.length === 0) return;

    for (var i = 0; i < orders.length; i++) {
      await db.collection(COLLECTION).doc(orders[i]._id).update({
        data: {
          status: STATUS.COMPLETED,
          statusLabel: STATUS_LABEL[STATUS.COMPLETED],
          completedAt: db.serverDate(),
          adminNote: (orders[i].adminNote ? orders[i].adminNote + ' | ' : '') +
            'Auto-completed: received for ' + days + ' days',
        },
      });
      totalCompleted++;
    }

    if (orders.length === BATCH) {
      await completeBatch();
    }
  }

  await completeBatch();
  console.log('[orderApi] autoCompleteReceivedOrders: completed', totalCompleted, 'orders (days:', days, ')');
  return ok({ completed: totalCompleted, days: days });
}

// ── Points management ────────────────────────────────────────────

var POINTS_LOG = 'points_log';

async function getMyPoints(openid) {
  if (!openid) return fail('Not logged in');
  var res = await db.collection('users').where({ _openid: openid }).limit(1).get();
  var user = (res.data || [])[0];
  return ok({ points: (user && user.points) || 0 });
}

async function adminGetPoints(data) {
  if (!data || !data.openid) return fail('Missing openid');
  var res = await db.collection('users').where({ _openid: data.openid }).limit(1).get();
  var user = (res.data || [])[0];
  return ok({ points: (user && user.points) || 0 });
}

async function adminAddPoints(data) {
  if (!data || !data.openid) return fail('Missing openid');
  var amount = Number(data.amount);
  if (!amount || amount === 0) return fail('Invalid amount');

  var res = await db.collection('users').where({ _openid: data.openid }).limit(1).get();
  var user = (res.data || [])[0];
  if (!user) return fail('User not found');

  var oldPoints = user.points || 0;
  var newPoints = oldPoints + amount;
  if (newPoints < 0) return fail('Points cannot be negative');

  await db.collection('users').doc(user._id).update({
    data: { points: newPoints },
  });

  await db.collection(POINTS_LOG).add({
    data: {
      _openid: data.openid,
      type: amount > 0 ? 'add' : 'deduct',
      amount: amount,
      oldPoints: oldPoints,
      newPoints: newPoints,
      reason: data.reason || '',
      adminUser: data.adminUser || 'admin',
      createdAt: db.serverDate(),
    },
  });

  return ok({ oldPoints: oldPoints, newPoints: newPoints });
}

async function adminSetPoints(data) {
  if (!data || !data.openid) return fail('Missing openid');
  var newPoints = Number(data.points);
  if (isNaN(newPoints) || newPoints < 0) return fail('Invalid points value');

  var res = await db.collection('users').where({ _openid: data.openid }).limit(1).get();
  var user = (res.data || [])[0];
  if (!user) return fail('User not found');

  var oldPoints = user.points || 0;

  await db.collection('users').doc(user._id).update({
    data: { points: newPoints },
  });

  await db.collection(POINTS_LOG).add({
    data: {
      _openid: data.openid,
      type: 'set',
      amount: newPoints - oldPoints,
      oldPoints: oldPoints,
      newPoints: newPoints,
      reason: data.reason || '管理员手动修改',
      adminUser: data.adminUser || 'admin',
      createdAt: db.serverDate(),
    },
  });

  return ok({ oldPoints: oldPoints, newPoints: newPoints });
}

async function adminGetPointsLog(data) {
  if (!data || !data.openid) return fail('Missing openid');
  var page = data.page || 1;
  var pageSize = Math.min(data.pageSize || 20, 50);
  var skip = (page - 1) * pageSize;

  var res = await db.collection(POINTS_LOG)
    .where({ _openid: data.openid })
    .orderBy('createdAt', 'desc')
    .skip(skip)
    .limit(pageSize)
    .get();

  return ok({ list: res.data || [] });
}

async function adminGetAllPointsLog(data) {
  var page = (data && data.page) || 1;
  var pageSize = Math.min((data && data.pageSize) || 30, 50);
  var skip = (page - 1) * pageSize;

  var query = {};
  if (data && data.openid) {
    query._openid = data.openid;
  }

  var countRes = await db.collection(POINTS_LOG).where(query).count();
  var total = countRes.total || 0;

  var res = await db.collection(POINTS_LOG)
    .where(query)
    .orderBy('createdAt', 'desc')
    .skip(skip)
    .limit(pageSize)
    .get();

  return ok({ list: res.data || [], total: total, page: page, pageSize: pageSize });
}

async function payWithPoints(data, openid) {
  if (!data || !data.orderId) return fail('Missing orderId');
  if (!openid) return fail('Not logged in');

  var orderRes = await db.collection(COLLECTION).doc(data.orderId).get();
  var order = orderRes.data;
  if (!order) return fail('Order not found');
  if (order._openid !== openid) return fail('Not your order');
  if (order.status !== STATUS.PENDING_PAYMENT) return fail('Order is not pending payment');

  var totalAmount = order.totalAmount || 0;
  var pointsNeeded = Math.ceil(totalAmount);

  var userRes = await db.collection('users').where({ _openid: openid }).limit(1).get();
  var user = (userRes.data || [])[0];
  if (!user) return fail('User not found');

  var currentPoints = user.points || 0;
  if (currentPoints < pointsNeeded) {
    return fail('INSUFFICIENT_POINTS:' + currentPoints + ':' + pointsNeeded);
  }

  var newPoints = currentPoints - pointsNeeded;
  await db.collection('users').doc(user._id).update({
    data: { points: newPoints },
  });

  await db.collection(POINTS_LOG).add({
    data: {
      _openid: openid,
      type: 'deduct',
      amount: -pointsNeeded,
      oldPoints: currentPoints,
      newPoints: newPoints,
      reason: '野兽能量支付 订单' + (order.orderNo || data.orderId),
      adminUser: 'system',
      createdAt: db.serverDate(),
    },
  });

  await db.collection(COLLECTION).doc(data.orderId).update({
    data: {
      status: STATUS.PAID,
      statusLabel: STATUS_LABEL[STATUS.PAID],
      paidAt: db.serverDate(),
      paymentMethod: 'points',
    },
  });

  await deductStock(data.orderId);

  _sendNotification(
    '💰 Payment Confirmed ' + (order.orderNo || ''),
    _buildPaidEmail(order.orderNo || '', totalAmount, 'points'),
  );

  return ok({ paid: true, pointsUsed: pointsNeeded, remainingPoints: newPoints });
}

// ── Refund Points Order (admin) ─────────────────────────────────

async function refundPointsOrder(data) {
  if (!data || !data.orderId) return fail('Missing orderId');

  var order = (await db.collection(COLLECTION).doc(data.orderId).get()).data;
  if (!order) return fail('Order not found');
  if (order.paymentMethod !== 'points') return fail('Not a points payment order');
  if (order.status === 'refunded') return fail('Already refunded');

  var refundPoints = Math.ceil(order.totalAmount || 0);
  if (refundPoints <= 0) return fail('Invalid refund amount');

  var userOpenid = order._openid;
  var userRes = await db.collection('users').where({ _openid: userOpenid }).limit(1).get();
  var user = (userRes.data || [])[0];
  if (!user) return fail('User not found');

  var currentPoints = user.points || 0;
  var newPoints = currentPoints + refundPoints;

  await db.collection('users').doc(user._id).update({
    data: { points: newPoints },
  });

  await db.collection(POINTS_LOG).add({
    data: {
      _openid: userOpenid,
      type: 'refund',
      amount: refundPoints,
      oldPoints: currentPoints,
      newPoints: newPoints,
      reason: '退款 订单' + (order.orderNo || data.orderId),
      adminUser: data.adminUser || 'system',
      createdAt: db.serverDate(),
    },
  });

  await db.collection(COLLECTION).doc(data.orderId).update({
    data: { status: 'refunded', statusLabel: '已退款' },
  });

  return ok({ refunded: true, refundPoints: refundPoints, newPoints: newPoints });
}

// ── Helpers ─────────────────────────────────────────────────────

function ok(data) {
  return { success: true, data: data };
}

function fail(message) {
  return { success: false, errMsg: message };
}
