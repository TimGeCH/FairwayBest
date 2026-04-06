var cloudData = require('../../utils/cloud-data');

Page({
  data: {
    order: null,
    loading: true,
    reviewRating: 5,
    reviewContent: '',
    showReviewForm: false,
    submitting: false,

    isPending: false,
    deliveryMethod: 'delivery',
    selectedAddress: null,
    savingDelivery: false,
    deliverySaved: false,
  },

  _orderId: '',

  onLoad: function (options) {
    this._orderId = options.id || '';
    this._loadOrder();
  },

  onShow: function () {
    if (this.data.isPending && this.data.deliveryMethod === 'delivery') {
      var that = this;
      cloudData.getDefaultAddress().then(function (addr) {
        if (!addr) return;
        var prev = that.data.selectedAddress;
        var changed = !prev || prev._id !== addr._id || prev.name !== addr.name;
        if (changed) {
          that.setData({ selectedAddress: addr, deliverySaved: false });
        }
      });
    }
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

      var isPending = order.status === 'pending_payment';
      var deliveryMethod = order.deliveryMethod || 'delivery';
      var selectedAddress = (addr.name || addr.streetAddress) ? addr : null;
      var deliverySaved = !isPending || (selectedAddress !== null) || deliveryMethod === 'pickup';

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
        isPending: isPending,
        deliveryMethod: deliveryMethod,
        selectedAddress: selectedAddress,
        deliverySaved: deliverySaved,
      });

      if (isPending && !selectedAddress && deliveryMethod === 'delivery') {
        cloudData.getDefaultAddress().then(function (defAddr) {
          if (defAddr) that.setData({ selectedAddress: defAddr });
        });
      }
    }).catch(function (err) {
      console.error('[order-detail] load failed:', err);
      that.setData({ loading: false });
      wx.showToast({ title: '加载失败', icon: 'none' });
    });
  },

  onDeliveryMethodChange: function (e) {
    var method = e.currentTarget.dataset.method;
    if (method === this.data.deliveryMethod) return;
    this.setData({ deliveryMethod: method, deliverySaved: false });
  },

  onEditAddress: function () {
    wx.navigateTo({ url: '/pages/addresses/index?select=1' });
  },

  onSaveDelivery: function () {
    var that = this;
    var method = that.data.deliveryMethod;

    if (method === 'delivery') {
      var addr = that.data.selectedAddress;
      if (!addr || !addr.name || !addr.phone) {
        wx.showToast({ title: '请选择邮寄地址', icon: 'none' });
        return;
      }
    }

    that.setData({ savingDelivery: true });
    var addressData = method === 'delivery' ? that.data.selectedAddress : null;

    cloudData.updateOrderDelivery(that._orderId, method, addressData).then(function () {
      wx.showToast({ title: '已保存', icon: 'success' });
      that.setData({ savingDelivery: false, deliverySaved: true });
      that._loadOrder();
    }).catch(function (err) {
      that.setData({ savingDelivery: false });
      wx.showToast({ title: err.message || '保存失败', icon: 'none' });
    });
  },

  onCopyPickupAddr: function () {
    wx.setClipboardData({
      data: '114/16 Orion Rd, Lane Cove West, NSW 2066',
      success: function () {
        wx.showToast({ title: '地址已复制', icon: 'success' });
      },
    });
  },

  onGoPayment: function () {
    var that = this;
    if (!that.data.deliverySaved) {
      wx.showModal({
        title: '提示',
        content: '尚未保存配送信息，请确认配送信息并点击"保存配送信息"后继续',
        showCancel: false,
        confirmText: '我知道了',
      });
      return;
    }
    if (that.data.deliveryMethod === 'delivery') {
      var addr = that.data.selectedAddress;
      if (!addr || !addr.name) {
        wx.showToast({ title: '请先选择邮寄地址', icon: 'none' });
        return;
      }
    }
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
