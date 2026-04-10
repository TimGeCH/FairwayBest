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
    beastEnergy: 0,
    pointsInsufficient: false,
    pointsNeeded: 0,
  },

  _orderId: '',
  _pollTimer: null,

  onLoad: function (options) {
    this._orderId = options.orderId || '';
    this._loadOrder();
    this._loadExchangeRate();
    this._loadBeastEnergy();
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
          subtotalDisplay: (order.subtotal || 0).toFixed(2),
          shippingFeeDisplay: (order.shippingFee || 0).toFixed(2),
          totalDisplay: (order.totalAmount || 0).toFixed(2),
          isPickup: order.deliveryMethod === 'pickup',
        }),
        loading: false,
      });
      that._updateEstimatedCNY();
      that._updatePointsInsufficient();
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

  _loadBeastEnergy: function () {
    var that = this;
    cloudData.getMyPoints().then(function (points) {
      that.setData({ beastEnergy: points || 0 });
      that._updatePointsInsufficient();
    }).catch(function (err) {
      console.error('[payment] loadBeastEnergy failed:', err);
    });
  },

  _updatePointsInsufficient: function () {
    var order = this.data.order;
    if (!order) return;
    var needed = Math.ceil(order.totalAmount || 0);
    this.setData({ pointsInsufficient: this.data.beastEnergy < needed, pointsNeeded: needed });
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

    if (that.data.pointsInsufficient) return;

    that._startPointsPay();
  },

  _showInsufficientModal: function (current, needed) {
    wx.showModal({
      title: '野兽能量不足',
      content: '当前拥有 ' + current + ' 点，需要 ' + needed + ' 点。\n\n请联系客服获取更多野兽能量：\n客服一：FairwayBeast\n客服二：Jfan0403',
      confirmText: '复制客服号',
      cancelText: '关闭',
      success: function (res) {
        if (res.confirm) {
          wx.setClipboardData({
            data: 'FairwayBeast',
            success: function () {
              wx.showToast({ title: '已复制客服微信号', icon: 'success' });
            },
          });
        }
      },
    });
  },

  _startPointsPay: function () {
    var that = this;
    if (!that.data.order) return;
    var total = that.data.order.totalAmount || 0;
    var needed = Math.ceil(total);
    if (needed <= 0) {
      wx.showToast({ title: '订单金额异常', icon: 'none' });
      return;
    }

    that.setData({ paying: true });
    wx.showLoading({ title: '查询能量余额...' });

    cloudData.getMyPoints().then(function (points) {
      wx.hideLoading();
      var current = points || 0;
      that.setData({ beastEnergy: current, paying: false });

      setTimeout(function () {
        if (current < needed) {
          that._showInsufficientModal(current, needed);
          return;
        }

        wx.showModal({
          title: '确认支付',
          content: '将使用 ' + needed + ' 点野兽能量支付此订单',
          confirmText: '确认支付',
          cancelText: '取消',
          success: function (res) {
            if (!res.confirm) return;
            that.setData({ paying: true });
            wx.showLoading({ title: '支付中...' });

            cloudData.payWithPoints(that._orderId).then(function (data) {
              wx.hideLoading();
              that.setData({ paying: false, beastEnergy: data.remainingPoints || 0 });
              setTimeout(function () {
                wx.showToast({ title: '支付成功', icon: 'success', duration: 2000 });
                setTimeout(function () {
                  wx.redirectTo({ url: '/pages/orders/index?tab=paid' });
                }, 1500);
              }, 300);
            }).catch(function (err) {
              wx.hideLoading();
              that.setData({ paying: false });
              var msg = (err && err.message) || '支付失败';
              setTimeout(function () {
                if (msg.indexOf('INSUFFICIENT_POINTS') !== -1) {
                  var parts = msg.split(':');
                  that._showInsufficientModal(parts[1] || '0', parts[2] || needed);
                } else {
                  wx.showToast({ title: msg, icon: 'none' });
                }
              }, 300);
            });
          },
        });
      }, 300);
    }).catch(function (err) {
      wx.hideLoading();
      that.setData({ paying: false });
      console.error('[payment] check points failed:', err);
      setTimeout(function () {
        wx.showToast({ title: '查询能量余额失败，请重试', icon: 'none' });
      }, 300);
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
          that._syncPaymentStatus();
        },
        fail: function (err) {
          if (err.errMsg && err.errMsg.indexOf('cancel') !== -1) {
            wx.showToast({ title: '已取消支付', icon: 'none' });
            that.setData({ paying: false });
          } else {
            wx.showToast({ title: '支付确认中...', icon: 'none' });
            that._syncPaymentStatus();
          }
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

  _syncPaymentStatus: function () {
    var that = this;
    wx.showLoading({ title: '确认支付结果...' });

    cloudData.queryPaymentStatus(that._orderId).then(function (data) {
      wx.hideLoading();
      if (data.status === 'paid') {
        that._onPaymentSuccess();
      } else {
        that.setData({ pollCount: 0 });
        that._startPaymentPolling();
      }
    }).catch(function (err) {
      wx.hideLoading();
      console.error('[payment] syncPaymentStatus failed:', err);
      that.setData({ pollCount: 0 });
      that._startPaymentPolling();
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
    if (that.data.pollCount >= 10) {
      that.setData({ paying: false });
      wx.showModal({
        title: '支付确认中',
        content: '支付可能已成功，但状态同步较慢。请稍后在订单列表中查看。',
        showCancel: false,
        success: function () {
          wx.redirectTo({ url: '/pages/orders/index' });
        },
      });
      return;
    }

    var delay = that.data.pollCount < 3 ? 2000 : 5000;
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
    }, delay);
  },

  onBackToOrders: function () {
    wx.redirectTo({ url: '/pages/orders/index?tab=pending_payment' });
  },
});
