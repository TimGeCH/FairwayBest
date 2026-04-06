var cloudData = require('../../utils/cloud-data');

Page({
  data: {
    order: null,
    loading: true,
    reviewRating: 5,
    reviewContent: '',
    showReviewForm: false,
    submitting: false,
  },

  _orderId: '',

  onLoad: function (options) {
    this._orderId = options.id || '';
    this._loadOrder();
  },

  _loadOrder: function () {
    var that = this;
    if (!that._orderId) return;
    that.setData({ loading: true });

    cloudData.getOrderDetail(that._orderId).then(function (order) {
      var items = (order.items || []).map(function (item) {
        return Object.assign({}, item, {
          priceDisplay: (item.price || 0).toFixed(2),
          subtotalDisplay: ((item.price || 0) * (item.quantity || 1)).toFixed(2),
        });
      });
      var dateStr = '';
      if (order.createdAt) {
        var d = new Date(order.createdAt);
        if (!isNaN(d.getTime())) {
          dateStr = d.getFullYear() + '-' +
            String(d.getMonth() + 1).padStart(2, '0') + '-' +
            String(d.getDate()).padStart(2, '0') + ' ' +
            String(d.getHours()).padStart(2, '0') + ':' +
            String(d.getMinutes()).padStart(2, '0');
        }
      }
      var addr = order.address || {};
      var addressStr = '';
      if (addr.streetAddress || addr.state) {
        addressStr = (addr.streetAddress || '') + ', ' +
          (addr.city || '') + ' ' + (addr.state || '') + ' ' + (addr.postcode || '');
      } else {
        addressStr = (addr.province || '') + ' ' + (addr.city || '') + ' ' +
          (addr.district || '') + ' ' + (addr.detail || '');
      }

      var omipayDisplay = null;
      if (order.omipay && order.omipay.paymentStatus === 'PAID') {
        var payTimeStr = '';
        if (order.omipay.payTime) {
          payTimeStr = order.omipay.payTime.replace(
            /(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/,
            '$1-$2-$3 $4:$5:$6'
          );
        }
        omipayDisplay = {
          orderNo: order.omipay.orderNo || '',
          amountAUD: order.omipay.amountAUD ? (order.omipay.amountAUD / 100).toFixed(2) : (order.totalAmount || 0).toFixed(2),
          amountCNY: order.omipay.amountCNY ? (order.omipay.amountCNY / 100).toFixed(2) : '',
          exchangeRate: order.omipay.exchangeRate ? (order.omipay.exchangeRate / 100000000).toFixed(4) : '',
          payTime: payTimeStr,
          isMock: (order.omipay.orderNo || '').indexOf('MOCK') === 0,
          refundNo: order.omipay.refundNo || '',
          refundStatus: order.omipay.refundStatus || '',
          refundAmount: order.omipay.refundAmount ? (order.omipay.refundAmount / 100).toFixed(2) : '',
        };
      }

      that.setData({
        order: Object.assign({}, order, {
          items: items,
          totalDisplay: (order.totalAmount || 0).toFixed(2),
          subtotalDisplay: (order.subtotal || 0).toFixed(2),
          shippingFeeDisplay: (order.shippingFee || 0).toFixed(2),
          dateStr: dateStr,
          addressStr: addressStr.trim(),
          addressName: addr.name || '',
          addressPhone: addr.phone || '',
          omipayDisplay: omipayDisplay,
        }),
        loading: false,
      });
    }).catch(function (err) {
      console.error('[order-detail] load failed:', err);
      that.setData({ loading: false });
      wx.showToast({ title: '加载失败', icon: 'none' });
    });
  },

  onGoPayment: function () {
    wx.redirectTo({ url: '/pages/payment/index?orderId=' + this._orderId });
  },

  onCancelOrder: function () {
    var that = this;
    wx.showModal({
      title: '取消订单',
      content: '确定要取消该订单吗？',
      success: function (res) {
        if (!res.confirm) return;
        cloudData.cancelOrder(that._orderId).then(function () {
          wx.showToast({ title: '订单已取消', icon: 'success' });
          that._loadOrder();
        }).catch(function (err) {
          wx.showToast({ title: err.message || '取消失败', icon: 'none' });
        });
      },
    });
  },

  onConfirmReceipt: function () {
    var that = this;
    wx.showModal({
      title: '确认收货',
      content: '确认已收到商品？',
      success: function (res) {
        if (!res.confirm) return;
        cloudData.confirmReceipt(that._orderId).then(function () {
          wx.showToast({ title: '已确认收货', icon: 'success' });
          that._loadOrder();
        }).catch(function (err) {
          wx.showToast({ title: err.message || '操作失败', icon: 'none' });
        });
      },
    });
  },

  onShowReview: function () {
    this.setData({ showReviewForm: true });
  },

  onRatingTap: function (e) {
    var rating = Number(e.currentTarget.dataset.rating);
    this.setData({ reviewRating: rating });
  },

  onReviewInput: function (e) {
    this.setData({ reviewContent: e.detail.value });
  },

  onSubmitReview: function () {
    var that = this;
    if (that.data.submitting) return;
    that.setData({ submitting: true });

    cloudData.reviewOrder(
      that._orderId,
      that.data.reviewRating,
      that.data.reviewContent
    ).then(function () {
      wx.showToast({ title: '评价成功', icon: 'success' });
      that.setData({ showReviewForm: false, submitting: false });
      that._loadOrder();
    }).catch(function (err) {
      that.setData({ submitting: false });
      wx.showToast({ title: err.message || '评价失败', icon: 'none' });
    });
  },
});
