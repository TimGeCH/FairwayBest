var cloudData = require('../../utils/cloud-data');
var cartUtil = require('../../utils/cart');

Page({
  data: {
    favorites: [],
  },

  onLoad: function () {
    // TODO: fetch user's actual favorites from cloud when user system is ready
    var that = this;
    cloudData.getAllProducts().then(function (products) {
      var list = products.slice(0, 3).map(function (p) {
        return Object.assign({}, p, { priceDisplay: p.price.toFixed(2) });
      });
      that.setData({ favorites: list });
    });
  },

  onGoDetail: function (e) {
    var id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: '/pages/product-detail/index?id=' + id });
  },

  onRemove: function (e) {
    var id = e.currentTarget.dataset.id;
    var list = this.data.favorites.filter(function (p) { return p.id !== id; });
    this.setData({ favorites: list });
    wx.showToast({ title: '已取消收藏', icon: 'none' });
  },

  onAddCart: function (e) {
    var idx = e.currentTarget.dataset.index;
    var product = this.data.favorites[idx];
    cartUtil.addToCart(product);
    wx.showToast({ title: '已加入购物车', icon: 'none' });
  },

  onGoShopping: function () {
    wx.switchTab({ url: '/pages/home/index' });
  },
});
