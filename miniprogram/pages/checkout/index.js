var cart = require('../../utils/cart');
var cloudData = require('../../utils/cloud-data');

Page({
  data: {
    cartItems: [],
    totalPrice: 0,
    totalPriceDisplay: '0.00',
    shippingFee: 15,
    shippingFeeDisplay: '15.00',
    grandTotal: 0,
    grandTotalDisplay: '0.00',
    address: null,
    remark: '',
    submitting: false,
  },

  onLoad: function () {
    var items = cart.getCart();
    var totalPrice = cart.getTotalPrice();
    var grandTotal = totalPrice + this.data.shippingFee;

    var formattedItems = items.map(function (item) {
      return Object.assign({}, item, {
        subtotal: (item.price * item.quantity).toFixed(2),
      });
    });

    this.setData({
      cartItems: formattedItems,
      totalPrice: totalPrice,
      totalPriceDisplay: totalPrice.toFixed(2),
      shippingFeeDisplay: this.data.shippingFee.toFixed(2),
      grandTotal: grandTotal,
      grandTotalDisplay: grandTotal.toFixed(2),
    });

    var that = this;
    cloudData.getDefaultAddress().then(function (addr) {
      that.setData({ address: addr || null });
    }).catch(function () {});
  },

  onShow: function () {
    var that = this;
    cloudData.getDefaultAddress().then(function (addr) {
      if (addr) that.setData({ address: addr });
    }).catch(function () {});
  },

  onEditAddress: function () {
    wx.navigateTo({ url: '/pages/addresses/index' });
  },

  onRemarkInput: function (e) {
    this.setData({ remark: e.detail.value });
  },

  onSubmitOrder: function () {
    var that = this;
    if (that.data.submitting) return;
    if (!that.data.address || !that.data.address.name) {
      wx.showToast({ title: '请先添加收货地址', icon: 'none' });
      return;
    }
    if (that.data.cartItems.length === 0) {
      wx.showToast({ title: '购物车为空', icon: 'none' });
      return;
    }

    that.setData({ submitting: true });

    var orderData = {
      items: that.data.cartItems.map(function (item) {
        var variantLabel = '';
        if (item.variantLabel) {
          variantLabel = item.variantLabel;
        } else if (item.variant) {
          variantLabel = item.variant.name || '';
        }
        return {
          productId: item._id || '',
          productNumId: item.id,
          name: item.name,
          image: item.image,
          variant: variantLabel,
          variantPath: item.variantPath || null,
          price: item.price,
          quantity: item.quantity,
        };
      }),
      address: that.data.address,
      shippingFee: that.data.shippingFee,
      remark: that.data.remark,
    };

    cloudData.createOrder(orderData).then(function (result) {
      cart.clearCart();
      if (typeof that.getTabBar === 'function' && that.getTabBar()) {
        that.getTabBar().updateCartBadge();
      }
      that.setData({ submitting: false });
      wx.redirectTo({
        url: '/pages/payment/index?orderId=' + result._id + '&orderNo=' + result.orderNo,
      });
    }).catch(function (err) {
      console.error('[checkout] createOrder failed:', err);
      that.setData({ submitting: false });
      wx.showToast({ title: err.message || '订单创建失败', icon: 'none' });
    });
  },
});
