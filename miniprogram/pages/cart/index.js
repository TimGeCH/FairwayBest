var cart = require('../../utils/cart');

Page({
  data: {
    cartItems: [],
    totalPrice: 0,
    totalItems: 0,
    isEmpty: true,
    loading: false,
  },

  onShow: function () {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 2 });
    }

    var app = getApp();
    if (app.globalData._isLoggedOut) {
      this.setData({ cartItems: [], totalPrice: 0, totalItems: 0, isEmpty: true, loading: false });
      return;
    }

    if (!cart.isCloudLoaded()) {
      var that = this;
      that.setData({ loading: true });
      cart.loadCartFromCloud().then(function () {
        that.setData({ loading: false });
        that._refreshCart();
      });
    } else {
      this._refreshCart();
    }
  },

  onQuantityChange: function (e) {
    var detail = e.detail;
    cart.updateQuantity(detail.cartItemId, detail.quantity);
    this._refreshCart();
  },

  onRemoveItem: function (e) {
    var detail = e.detail;
    cart.removeFromCart(detail.cartItemId);
    this._refreshCart();

    wx.showToast({
      title: '已移除',
      icon: 'success',
      duration: 1500,
    });
  },

  onGoShopping: function () {
    wx.switchTab({ url: '/pages/home/index' });
  },

  onCheckout: function () {
    wx.navigateTo({ url: '/pages/checkout/index' });
  },

  _refreshCart: function () {
    var items = cart.getCart();
    var totalPrice = cart.getTotalPrice();
    var totalItems = cart.getTotalItems();

    this.setData({
      cartItems: items,
      totalPrice: totalPrice,
      totalPriceDisplay: totalPrice.toFixed(2),
      totalItems: totalItems,
      isEmpty: items.length === 0,
    });

    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().updateCartBadge();
    }
  },
});
