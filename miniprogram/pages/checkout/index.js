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
    paymentMethod: 'wechat',
    showSuccess: false,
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
      address: cloudData.mockAddress,
    });
  },

  onEditAddress: function () {
    wx.showToast({
      title: '地址编辑功能开发中',
      icon: 'none',
      duration: 1500,
    });
  },

  onSelectPayment: function (e) {
    var method = e.currentTarget.dataset.method;
    this.setData({ paymentMethod: method });
  },

  onSubmitOrder: function () {
    this.setData({ showSuccess: true });

    setTimeout(function () {
      cart.clearCart();
      wx.switchTab({ url: '/pages/home/index' });
    }, 2000);
  },

  onBackToHome: function () {
    cart.clearCart();
    wx.switchTab({ url: '/pages/home/index' });
  },
});
