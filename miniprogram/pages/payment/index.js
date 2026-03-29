var cloudData = require('../../utils/cloud-data');

Page({
  data: {
    order: null,
    loading: true,
    paymentMethod: 'wechat',
    paying: false,
    exchangeRate: null,
    estimatedCNY: '',
    paymentCreated: false,
    pollCount: 0,
  },

  _orderId: '',
  _pollTimer: null,

  onLoad: function (options) {
    this._orderId = options.orderId || '';
    this._loadOrder();
    this._loadExchangeRate();
  },

  onUnload: function () {
    if (this._pollTimer) {
      clearTimeout(this._pollTimer);
      this._pollTimer = null;
    }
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
      that._updateEstimatedCNY();
    }).catch(function (err) {
      console.error('[payment] load order failed:', err);
      that.setData({ loading: false });
      wx.showToast({ title: '加载失败', icon: 'none' });
    });
  },

  _loadExchangeRate: function () {
    var that = this;
    cloudData.getExchangeRate().then(function (data) {
      that.setData({ exchangeRate: data.rate });
      that._updateEstimatedCNY();
    }).catch(function (err) {
      console.warn('[payment] exchange rate failed:', err);
    });
  },

  _updateEstimatedCNY: function () {
    var rate = this.data.exchangeRate;
    var order = this.data.order;
    if (!rate || !order) return;
    var cny = (order.totalAmount * rate).toFixed(2);
    this.setData({ estimatedCNY: cny });
  },

  onSelectPayment: function (e) {
    this.setData({ paymentMethod: e.currentTarget.dataset.method });
  },

  onPay: function () {
    var that = this;
    if (that.data.paying) return;

    if (that.data.paymentMethod === 'wechat') {
      that._startWechatPay();
      return;
    }

    // AUD manual settlement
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

  _startWechatPay: function () {
    var that = this;
    that.setData({ paying: true });

    wx.showLoading({ title: '创建支付订单...' });

    cloudData.createPayment(that._orderId).then(function (data) {
      wx.hideLoading();

      if (data.mode === 'mock') {
        that._handleMockPay(data);
        return;
      }

      // Real OmiPay — call wx.requestPayment with returned params
      if (!data.paymentParams) {
        throw new Error('Missing payment parameters');
      }

      wx.requestPayment({
        timeStamp: data.paymentParams.timeStamp,
        nonceStr: data.paymentParams.nonceStr,
        package: data.paymentParams.package,
        signType: data.paymentParams.signType,
        paySign: data.paymentParams.paySign,
        success: function () {
          that._onPaymentSuccess();
        },
        fail: function (err) {
          if (err.errMsg && err.errMsg.indexOf('cancel') !== -1) {
            wx.showToast({ title: '已取消支付', icon: 'none' });
          } else {
            wx.showToast({ title: '支付失败', icon: 'none' });
            // Start polling — payment may have succeeded server-side
            that._startPaymentPolling();
          }
          that.setData({ paying: false });
        },
      });
    }).catch(function (err) {
      wx.hideLoading();
      console.error('[payment] createPayment failed:', err);
      wx.showToast({ title: err.message || '创建支付失败', icon: 'none' });
      that.setData({ paying: false });
    });
  },

  _handleMockPay: function (data) {
    var that = this;
    var msg = '当前为模拟支付模式\n' +
      'OmiPay 订单号: ' + data.omipayOrderNo + '\n' +
      '预估人民币: ¥' + data.estimatedCNY;

    wx.showModal({
      title: '模拟微信支付',
      content: msg,
      confirmText: '模拟支付成功',
      cancelText: '取消',
      success: function (res) {
        if (res.confirm) {
          // In mock mode, tell server to simulate payment success
          wx.showLoading({ title: '处理中...' });
          wx.cloud.callFunction({
            name: 'paymentApi',
            data: {
              action: 'adminQueryOmipay',
              data: { orderId: that._orderId, mockConfirm: true },
            },
          }).then(function () {
            wx.hideLoading();
            that._onPaymentSuccess();
          }).catch(function (err) {
            wx.hideLoading();
            console.error('[payment] mock confirm failed:', err);
            wx.showToast({ title: '模拟支付失败', icon: 'none' });
            that.setData({ paying: false });
          });
        } else {
          that.setData({ paying: false });
        }
      },
    });
  },

  _onPaymentSuccess: function () {
    var that = this;
    that.setData({ paying: false });
    wx.showToast({ title: '支付成功', icon: 'success', duration: 2000 });
    setTimeout(function () {
      wx.redirectTo({ url: '/pages/orders/index?tab=paid' });
    }, 1500);
  },

  _startPaymentPolling: function () {
    var that = this;
    if (that.data.pollCount >= 6) return;

    that._pollTimer = setTimeout(function () {
      cloudData.queryPaymentStatus(that._orderId).then(function (data) {
        if (data.status === 'paid') {
          that._onPaymentSuccess();
        } else {
          that.setData({ pollCount: that.data.pollCount + 1 });
          that._startPaymentPolling();
        }
      }).catch(function () {
        that.setData({ pollCount: that.data.pollCount + 1 });
        that._startPaymentPolling();
      });
    }, 3000);
  },

  onBackToOrders: function () {
    wx.redirectTo({ url: '/pages/orders/index?tab=pending_payment' });
  },
});
