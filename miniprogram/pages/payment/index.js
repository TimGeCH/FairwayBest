var cloudData = require('../../utils/cloud-data');

Page({
  data: {
    order: null,
    loading: true,
    paymentMethod: 'wechat',
    paying: false,
  },

  _orderId: '',

  onLoad: function (options) {
    this._orderId = options.orderId || '';
    this._loadOrder();
  },

  _loadOrder: function () {
    var that = this;
    if (!that._orderId) {
      that.setData({ loading: false });
      return;
    }
    cloudData.getOrderDetail(that._orderId).then(function (order) {
      var addr = order.address || {};
      var addressStr = (addr.name || '') + '  ' + (addr.phone || '') + '\n' +
        (addr.province || '') + ' ' + (addr.city || '') + ' ' +
        (addr.district || '') + ' ' + (addr.detail || '');
      var items = (order.items || []).map(function (item) {
        return Object.assign({}, item, {
          subtotalDisplay: ((item.price || 0) * (item.quantity || 1)).toFixed(2),
        });
      });
      that.setData({
        order: Object.assign({}, order, {
          items: items,
          addressStr: addressStr.trim(),
          totalDisplay: (order.totalAmount || 0).toFixed(2),
        }),
        loading: false,
      });
    }).catch(function (err) {
      console.error('[payment] load order failed:', err);
      that.setData({ loading: false });
      wx.showToast({ title: '加载失败', icon: 'none' });
    });
  },

  onSelectPayment: function (e) {
    this.setData({ paymentMethod: e.currentTarget.dataset.method });
  },

  onPay: function () {
    var that = this;
    if (that.data.paying) return;

    if (that.data.paymentMethod === 'wechat') {
      wx.showToast({ title: '微信支付功能开发中', icon: 'none' });
      return;
    }

    // AUD manual settlement — mark as "contacted customer service"
    that.setData({ paying: true });
    wx.showModal({
      title: '澳币结算',
      content: '请先联系客服确认汇率和付款方式，客服确认后将为您更新订单状态。',
      confirmText: '我知道了',
      showCancel: false,
      success: function () {
        that.setData({ paying: false });
        wx.redirectTo({ url: '/pages/orders/index?tab=pending_payment' });
      },
    });
  },

  onBackToOrders: function () {
    wx.redirectTo({ url: '/pages/orders/index?tab=pending_payment' });
  },
});
