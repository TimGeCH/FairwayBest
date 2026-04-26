const cloud = require('wx-server-sdk');
const crypto = require('crypto');
const https = require('https');
const url = require('url');
const nodemailer = require('nodemailer');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const dbCmd = db.command;

// OmiPay configuration — set via cloud environment variables
const OMIPAY_M_NUMBER = process.env.OMIPAY_M_NUMBER || '';
const OMIPAY_SECRET_KEY = process.env.OMIPAY_SECRET_KEY || '';
const OMIPAY_APP_ID = process.env.OMIPAY_APP_ID || '';
const OMIPAY_NOTIFY_URL = process.env.OMIPAY_NOTIFY_URL || 'https://placeholder.fairwaybest.com.au/api/payment/webhook';
const OMIPAY_BASE_URL = 'https://www.omipay.com.au/omipay/api/v2';

// When no merchant credentials, run in mock mode
const IS_MOCK = !OMIPAY_M_NUMBER || !OMIPAY_SECRET_KEY;

// ── Email notification (shares env vars with orderApi) ──
const SMTP_HOST = process.env.SMTP_HOST || '';
const SMTP_PORT = Number(process.env.SMTP_PORT) || 465;
const SMTP_USER = process.env.SMTP_USER || '';
const SMTP_PASS = process.env.SMTP_PASS || '';
const NOTIFY_TO = process.env.NOTIFY_TO || '';

var _mailTransporter = null;
function _notifyAdmin(subject, html) {
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS || !NOTIFY_TO) return;
  if (!_mailTransporter) {
    _mailTransporter = nodemailer.createTransport({
      host: SMTP_HOST, port: SMTP_PORT, secure: SMTP_PORT === 465,
      auth: { user: SMTP_USER, pass: SMTP_PASS },
    });
  }
  _mailTransporter.sendMail({
    from: '"Fairway Beast" <' + SMTP_USER + '>',
    to: NOTIFY_TO,
    subject: subject,
    html: html,
  }).catch(function (err) {
    console.error('[paymentApi] Email notification failed:', err.message);
  });
}

function _paidEmailHtml(orderNo, totalAmount, paymentMethod) {
  return '<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;max-width:600px;margin:0 auto;padding:20px;color:#333;">'
    + '<div style="background:#000;color:#fff;padding:20px 24px;text-align:center;letter-spacing:2px;font-size:18px;font-weight:700;">FAIRWAY BEAST</div>'
    + '<div style="padding:24px 0;text-align:center;">'
    + '<h2 style="margin:0 0 8px;font-size:16px;color:#16a34a;">Payment Confirmed / 付款成功</h2>'
    + '<p style="margin:0 0 12px;color:#888;font-size:13px;">Order No: <strong style="color:#000;">' + orderNo + '</strong></p>'
    + '<div style="font-size:24px;font-weight:700;color:#000;">$' + totalAmount.toFixed(2) + '</div>'
    + '<div style="margin-top:8px;color:#888;font-size:13px;">Payment Method: ' + (paymentMethod || 'Online') + '</div>'
    + '</div>'
    + '<div style="padding:16px 0;border-top:1px solid #eee;text-align:center;color:#aaa;font-size:11px;">Please prepare the order for shipment/pickup.</div>'
    + '</body></html>';
}

exports.main = async (event, context) => {
  // HTTP trigger: OmiPay webhook calls this cloud function via public HTTPS URL
  // When called via HTTP, event contains httpMethod, queryStringParameters, body, etc.
  if (event.httpMethod) {
    console.log('[paymentApi] HTTP trigger:', event.httpMethod, event.path);
    try {
      var webhookData = {};
      if (event.body) {
        try {
          webhookData = typeof event.body === 'string' ? JSON.parse(event.body) : event.body;
        } catch (e) {
          // OmiPay may send as query string in body
          webhookData = Object.fromEntries(new URLSearchParams(event.body));
        }
      }
      // Merge query params (OmiPay sends data as query string)
      if (event.queryStringParameters) {
        Object.assign(webhookData, event.queryStringParameters);
      }
      var result = await handleWebhook(webhookData);
      return {
        statusCode: 200,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(result),
      };
    } catch (err) {
      console.error('[paymentApi] HTTP webhook error:', err);
      return {
        statusCode: 200,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ return_code: 'FAIL' }),
      };
    }
  }

  // Normal cloud function call (from mini program or Express)
  const { action, data } = event;
  const wxContext = cloud.getWXContext();

  try {
    switch (action) {
      case 'createPayment':
        return await createPayment(data, wxContext.OPENID);
      case 'queryPaymentStatus':
        return await queryPaymentStatus(data, wxContext.OPENID);
      case 'getExchangeRate':
        return await getExchangeRate(data);
      case 'webhook':
        return await handleWebhook(data);

      // Admin actions (called from Express)
      case 'adminQueryOmipay':
        return await adminQueryOmipay(data);
      case 'adminRefund':
        return await adminRefund(data);
      case 'queryRefund':
        return await queryRefundStatus(data);

      default:
        return fail('Unknown action: ' + action);
    }
  } catch (err) {
    console.error('[paymentApi]', action, err);
    return fail(err.message || String(err));
  }
};

// ═══════════════════════════════════════════════════════════════
// OmiPay Signature
// ═══════════════════════════════════════════════════════════════

function generateSign(m_number, secret_key) {
  var timestamp = Date.now();
  var nonce_str = crypto.randomBytes(16).toString('hex');
  var raw = m_number + '&' + timestamp + '&' + nonce_str + '&' + secret_key;
  var sign = crypto.createHash('md5').update(raw).digest('hex').toUpperCase();
  return { m_number: m_number, timestamp: timestamp, nonce_str: nonce_str, sign: sign };
}

function verifySign(data) {
  if (!data || !data.timestamp || !data.nonce_str || !data.sign) return false;
  var raw = OMIPAY_M_NUMBER + '&' + data.timestamp + '&' + data.nonce_str + '&' + OMIPAY_SECRET_KEY;
  var expected = crypto.createHash('md5').update(raw).digest('hex').toUpperCase();
  return expected === data.sign;
}

// ═══════════════════════════════════════════════════════════════
// HTTP Request Helper
// ═══════════════════════════════════════════════════════════════

function httpGet(requestUrl) {
  return new Promise(function (resolve, reject) {
    https.get(requestUrl, function (res) {
      var chunks = [];
      res.on('data', function (chunk) { chunks.push(chunk); });
      res.on('end', function () {
        try {
          resolve(JSON.parse(Buffer.concat(chunks).toString()));
        } catch (e) {
          reject(new Error('Invalid JSON response'));
        }
      });
    }).on('error', reject);
  });
}

// ═══════════════════════════════════════════════════════════════
// CREATE PAYMENT — Called from mini-program payment page
// ═══════════════════════════════════════════════════════════════

async function createPayment(data, openid) {
  if (!data || !data.orderId) return fail('Missing orderId');

  var order = (await db.collection('orders').doc(data.orderId).get()).data;
  if (!order) return fail('Order not found');
  if (order._openid !== openid) return fail('Permission denied');
  if (order.status !== 'pending_payment') return fail('Order is not pending payment');

  var amountCents = Math.round(order.totalAmount * 100);
  var outOrderNo = order.orderNo;

  if (IS_MOCK) {
    return await createMockPayment(data.orderId, order, amountCents);
  }

  // Real OmiPay: MakeAppletOrder
  var signParams = generateSign(OMIPAY_M_NUMBER, OMIPAY_SECRET_KEY);
  var params = new url.URLSearchParams({
    m_number: signParams.m_number,
    timestamp: String(signParams.timestamp),
    nonce_str: signParams.nonce_str,
    sign: signParams.sign,
    order_name: 'FairwayBest Order ' + outOrderNo,
    currency: 'AUD',
    amount: String(amountCents),
    out_order_no: outOrderNo,
    notify_url: OMIPAY_NOTIFY_URL,
    platform: 'WECHATPAY',
    app_id: OMIPAY_APP_ID,
    customer_id: openid,
  });

  var apiUrl = OMIPAY_BASE_URL + '/MakeAppletOrder?' + params.toString();
  var result = await httpGet(apiUrl);

  if (result.return_code !== 'SUCCESS') {
    console.error('[paymentApi] MakeAppletOrder failed:', result);
    return fail('Payment creation failed: ' + (result.error_msg || result.error_code || 'Unknown'));
  }

  // Save OmiPay order number to our order
  // Must use dbCmd.set() — cloud DB update() merges nested objects by default,
  // which fails when omipay is null (can't create fields inside null)
  await db.collection('orders').doc(data.orderId).update({
    data: {
      omipay: dbCmd.set({
        orderNo: result.order_no,
        outOrderNo: outOrderNo,
        paymentStatus: 'READY',
        platform: 'WECHATPAY',
        amountAUD: amountCents,
        amountCNY: 0,
        payCurrency: '',
        exchangeRate: 0,
        orderTime: '',
        payTime: '',
        refundNo: '',
        refundStatus: '',
        refundAmount: 0,
      }),
    },
  });

  return ok({
    mode: 'real',
    omipayOrderNo: result.order_no,
    paymentParams: {
      timeStamp: result.timeStamp,
      nonceStr: result.nonceStr,
      package: result.package,
      signType: result.signType,
      paySign: result.paySign,
    },
  });
}

// ═══════════════════════════════════════════════════════════════
// MOCK PAYMENT — Simulates OmiPay for development
// ═══════════════════════════════════════════════════════════════

async function createMockPayment(orderId, order, amountCents) {
  var mockOrderNo = 'MOCK' + Date.now() + Math.floor(Math.random() * 10000);
  var mockRate = 4.75;
  var cnyCents = Math.round(amountCents * mockRate);

  await db.collection('orders').doc(orderId).update({
    data: {
      omipay: dbCmd.set({
        orderNo: mockOrderNo,
        outOrderNo: order.orderNo,
        paymentStatus: 'READY',
        platform: 'WECHATPAY',
        amountAUD: amountCents,
        amountCNY: 0,
        payCurrency: '',
        exchangeRate: 0,
        orderTime: '',
        payTime: '',
        refundNo: '',
        refundStatus: '',
        refundAmount: 0,
      }),
    },
  });

  return ok({
    mode: 'mock',
    omipayOrderNo: mockOrderNo,
    mockRate: mockRate,
    estimatedCNY: (cnyCents / 100).toFixed(2),
    paymentParams: null,
  });
}

// ═══════════════════════════════════════════════════════════════
// MOCK CONFIRM — Simulates payment success in dev mode
// ═══════════════════════════════════════════════════════════════

async function simulateMockPaymentSuccess(orderId) {
  var order = (await db.collection('orders').doc(orderId).get()).data;
  if (!order || !order.omipay) return fail('Order or payment info not found');

  var amountCents = order.omipay.amountAUD || Math.round(order.totalAmount * 100);
  var mockRate = 4.75;
  var cnyCents = Math.round(amountCents * mockRate);
  var now = new Date();
  var timeStr = now.getFullYear() +
    String(now.getMonth() + 1).padStart(2, '0') +
    String(now.getDate()).padStart(2, '0') +
    String(now.getHours()).padStart(2, '0') +
    String(now.getMinutes()).padStart(2, '0') +
    String(now.getSeconds()).padStart(2, '0');

  await updateOmipayFields(orderId, {
    paymentStatus: 'PAID',
    amountCNY: cnyCents,
    payCurrency: 'CNY',
    exchangeRate: Math.round(mockRate * 100000000),
    payTime: timeStr,
    orderTime: timeStr,
  });
  await db.collection('orders').doc(orderId).update({
    data: {
      status: 'paid',
      statusLabel: '已付款',
      paidAt: db.serverDate(),
      paymentMethod: 'wechat',
    },
  });

  return ok({ paid: true, mock: true });
}

// ═══════════════════════════════════════════════════════════════
// QUERY PAYMENT STATUS
// ═══════════════════════════════════════════════════════════════

async function queryPaymentStatus(data, openid) {
  if (!data || !data.orderId) return fail('Missing orderId');

  var order = (await db.collection('orders').doc(data.orderId).get()).data;
  if (!order) return fail('Order not found');
  if (order._openid !== openid) return fail('Permission denied');

  // If already paid AND omipay info is already synced, no need to query again
  if (order.status === 'paid' && (!order.omipay || order.omipay.paymentStatus === 'PAID')) {
    return ok({
      status: 'paid',
      omipay: order.omipay || null,
    });
  }

  // Query OmiPay for real-time status (covers both pending_payment AND paid-but-not-synced)
  if (!IS_MOCK && order.omipay && order.omipay.orderNo && !order.omipay.orderNo.startsWith('MOCK')) {
    var signParams = generateSign(OMIPAY_M_NUMBER, OMIPAY_SECRET_KEY);
    var params = new url.URLSearchParams({
      m_number: signParams.m_number,
      timestamp: String(signParams.timestamp),
      nonce_str: signParams.nonce_str,
      sign: signParams.sign,
      order_no: order.omipay.orderNo,
    });
    var apiUrl = OMIPAY_BASE_URL + '/QueryOrder?' + params.toString();
    var result = await httpGet(apiUrl);

    if (result.return_code === 'SUCCESS' && result.result_code === 'PAID') {
      var omipayUpdate = {
        paymentStatus: 'PAID',
        amountCNY: result.pay_amount || 0,
        payCurrency: result.pay_currency || 'CNY',
        exchangeRate: result.exchange_rate || 0,
        payTime: result.pay_time || '',
        orderTime: result.order_time || '',
      };
      await updateOmipayFields(data.orderId, omipayUpdate);

      if (order.status !== 'paid') {
        await db.collection('orders').doc(data.orderId).update({
          data: {
            status: 'paid',
            statusLabel: '已付款',
            paidAt: db.serverDate(),
            paymentMethod: 'wechat',
          },
        });
      }

      var updatedOmipay = Object.assign({}, order.omipay, omipayUpdate);
      return ok({ status: 'paid', omipay: updatedOmipay });
    }

    return ok({
      status: order.status,
      omipayStatus: result.result_code || 'UNKNOWN',
      omipay: order.omipay,
    });
  }

  return ok({
    status: order.status,
    omipay: order.omipay || null,
  });
}

// ═══════════════════════════════════════════════════════════════
// EXCHANGE RATE
// ═══════════════════════════════════════════════════════════════

async function getExchangeRate() {
  if (IS_MOCK) {
    return ok({ rate: 4.75, mock: true });
  }

  var signParams = generateSign(OMIPAY_M_NUMBER, OMIPAY_SECRET_KEY);
  var params = new url.URLSearchParams({
    m_number: signParams.m_number,
    timestamp: String(signParams.timestamp),
    nonce_str: signParams.nonce_str,
    sign: signParams.sign,
    currency: 'AUD',
    base_currency: 'CNY',
  });
  var apiUrl = OMIPAY_BASE_URL + '/GetExchangeRate?' + params.toString();
  var result = await httpGet(apiUrl);

  if (result.return_code !== 'SUCCESS') {
    return fail('Failed to get exchange rate: ' + (result.error_msg || 'Unknown'));
  }

  return ok({ rate: parseFloat(result.rate), mock: false });
}

// ═══════════════════════════════════════════════════════════════
// WEBHOOK — Called by OmiPay when payment succeeds
// ═══════════════════════════════════════════════════════════════

async function handleWebhook(data) {
  if (!data) return fail('Empty webhook data');

  // Verify signature
  if (!verifySign(data)) {
    console.error('[paymentApi] Webhook signature verification failed');
    return { return_code: 'FAIL' };
  }

  var outOrderNo = data.out_order_no;
  if (!outOrderNo) {
    console.error('[paymentApi] Webhook missing out_order_no');
    return { return_code: 'FAIL' };
  }

  // Find order by orderNo
  var orders = (await db.collection('orders').where({ orderNo: outOrderNo }).limit(1).get()).data;
  if (!orders || orders.length === 0) {
    console.error('[paymentApi] Webhook: order not found:', outOrderNo);
    return { return_code: 'FAIL' };
  }

  var order = orders[0];

  // Idempotent: if already paid, just return success
  if (order.status !== 'pending_payment') {
    return { return_code: 'SUCCESS' };
  }

  await updateOmipayFields(order._id, {
    paymentStatus: 'PAID',
    amountCNY: data.pay_amount || 0,
    payCurrency: data.pay_currency || 'CNY',
    exchangeRate: data.exchange_rate || 0,
    payTime: data.pay_time || '',
    orderTime: data.order_time || '',
  });
  await db.collection('orders').doc(order._id).update({
    data: {
      status: 'paid',
      statusLabel: '已付款',
      paidAt: db.serverDate(),
      paymentMethod: 'wechat',
    },
  });

  console.log('[paymentApi] Webhook: order paid:', outOrderNo);

  _notifyAdmin(
    '💰 Payment Confirmed ' + outOrderNo,
    _paidEmailHtml(outOrderNo, order.totalAmount || 0, 'OmiPay WeChat'),
  );

  return { return_code: 'SUCCESS' };
}

// ═══════════════════════════════════════════════════════════════
// ADMIN: Query OmiPay status / Mock confirm
// ═══════════════════════════════════════════════════════════════

async function adminQueryOmipay(data) {
  if (!data || !data.orderId) return fail('Missing orderId');

  var order = (await db.collection('orders').doc(data.orderId).get()).data;
  if (!order) return fail('Order not found');

  // Mock confirm: simulate instant payment success
  if (data.mockConfirm && IS_MOCK) {
    return await simulateMockPaymentSuccess(data.orderId);
  }

  // Real: query OmiPay and auto-sync status
  if (!IS_MOCK && order.omipay && order.omipay.orderNo) {
    var signParams = generateSign(OMIPAY_M_NUMBER, OMIPAY_SECRET_KEY);
    var params = new url.URLSearchParams({
      m_number: signParams.m_number,
      timestamp: String(signParams.timestamp),
      nonce_str: signParams.nonce_str,
      sign: signParams.sign,
      order_no: order.omipay.orderNo,
    });
    var apiUrl = OMIPAY_BASE_URL + '/QueryOrder?' + params.toString();
    var result = await httpGet(apiUrl);

    if (result.return_code === 'SUCCESS' && result.result_code === 'PAID' && order.status === 'pending_payment') {
      await updateOmipayFields(data.orderId, {
        paymentStatus: 'PAID',
        amountCNY: result.pay_amount || 0,
        payCurrency: result.pay_currency || 'CNY',
        exchangeRate: result.exchange_rate || 0,
        payTime: result.pay_time || '',
        orderTime: result.order_time || '',
      });
      await db.collection('orders').doc(data.orderId).update({
        data: {
          status: 'paid',
          statusLabel: '已付款',
          paidAt: db.serverDate(),
          paymentMethod: 'wechat',
        },
      });
      console.log('[paymentApi] adminQueryOmipay: auto-synced order to paid:', order.orderNo);
      var updatedOrder = (await db.collection('orders').doc(data.orderId).get()).data;
      return ok({ omipayResult: result, order: updatedOrder, autoSynced: true });
    }

    return ok({ omipayResult: result, order: order });
  }

  return ok({ order: order, isMock: IS_MOCK });
}

// ═══════════════════════════════════════════════════════════════
// ADMIN: Refund
// ═══════════════════════════════════════════════════════════════

async function adminRefund(data) {
  if (!data || !data.orderId) return fail('Missing orderId');

  var order = (await db.collection('orders').doc(data.orderId).get()).data;
  if (!order) return fail('Order not found');
  if (!order.omipay || !order.omipay.orderNo) return fail('No OmiPay payment info');

  var refundAmount = data.amount || order.omipay.amountAUD;
  var outRefundNo = 'RF' + Date.now() + Math.floor(Math.random() * 1000);

  if (IS_MOCK) {
    await updateOmipayFields(data.orderId, {
      refundNo: outRefundNo,
      refundStatus: 'Applied',
      refundAmount: refundAmount,
    });
    await db.collection('orders').doc(data.orderId).update({
      data: { status: 'refunded', statusLabel: '已退款' },
    });
    return ok({ refunded: true, mock: true, refundNo: outRefundNo });
  }

  var signParams = generateSign(OMIPAY_M_NUMBER, OMIPAY_SECRET_KEY);
  var params = new url.URLSearchParams({
    m_number: signParams.m_number,
    timestamp: String(signParams.timestamp),
    nonce_str: signParams.nonce_str,
    sign: signParams.sign,
    order_no: order.omipay.orderNo,
    out_refund_no: outRefundNo,
    amount: String(refundAmount),
  });

  var apiUrl = OMIPAY_BASE_URL + '/Refund?' + params.toString();
  var result = await httpGet(apiUrl);

  if (result.return_code !== 'SUCCESS') {
    return fail('Refund failed: ' + (result.error_msg || result.error_code || 'Unknown'));
  }

  await updateOmipayFields(data.orderId, {
    refundNo: result.refund_no || outRefundNo,
    refundStatus: 'Applied',
    refundAmount: result.amount || refundAmount,
  });
  await db.collection('orders').doc(data.orderId).update({
    data: { status: 'refunded', statusLabel: '已退款' },
  });

  return ok({
    refunded: true,
    refundNo: result.refund_no,
    amount: result.amount,
    refundTime: result.refund_time,
  });
}

// ═══════════════════════════════════════════════════════════════
// QUERY REFUND STATUS — Track refund progress via OmiPay QueryRefund API
// ═══════════════════════════════════════════════════════════════

async function queryRefundStatus(data) {
  if (!data || !data.orderId) return fail('Missing orderId');

  var order = (await db.collection('orders').doc(data.orderId).get()).data;
  if (!order) return fail('Order not found');
  if (!order.omipay || !order.omipay.refundNo) return fail('No refund record found');

  if (IS_MOCK) {
    return ok({
      refundNo: order.omipay.refundNo,
      refundStatus: order.omipay.refundStatus || 'Applied',
      refundAmount: order.omipay.refundAmount || 0,
      mock: true,
    });
  }

  var signParams = generateSign(OMIPAY_M_NUMBER, OMIPAY_SECRET_KEY);
  var params = new url.URLSearchParams({
    m_number: signParams.m_number,
    timestamp: String(signParams.timestamp),
    nonce_str: signParams.nonce_str,
    sign: signParams.sign,
    order_no: order.omipay.orderNo,
    out_refund_no: order.omipay.refundNo,
  });

  var apiUrl = OMIPAY_BASE_URL + '/QueryRefund?' + params.toString();
  var result = await httpGet(apiUrl);

  if (result.return_code !== 'SUCCESS') {
    return fail('QueryRefund failed: ' + (result.error_msg || result.error_code || 'Unknown'));
  }

  var newStatus = result.refund_status || order.omipay.refundStatus;

  if (newStatus !== order.omipay.refundStatus) {
    await updateOmipayFields(data.orderId, { refundStatus: newStatus });
  }

  return ok({
    refundNo: result.refund_no || order.omipay.refundNo,
    refundStatus: newStatus,
    refundAmount: result.amount || order.omipay.refundAmount,
    refundTime: result.refund_time || '',
  });
}

// ── Helpers ─────────────────────────────────────────────────────

// Safely update omipay sub-fields: cloud DB update() merges nested objects,
// which fails when omipay is null. This helper reads current value, merges,
// then uses dbCmd.set() to force-replace the entire omipay field.
async function updateOmipayFields(orderId, fields) {
  var order = (await db.collection('orders').doc(orderId).get()).data;
  var current = (order && order.omipay) || {};
  if (current === null) current = {};
  var merged = Object.assign({}, current, fields);
  return db.collection('orders').doc(orderId).update({
    data: { omipay: dbCmd.set(merged) },
  });
}

function ok(data) {
  return { success: true, data: data };
}

function fail(message) {
  return { success: false, errMsg: message };
}
