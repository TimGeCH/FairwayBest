var cloudData = require('../../utils/cloud-data');
var cartUtil = require('../../utils/cart');

Page({
  data: {
    favorites: [],
    loading: true,
  },

  onLoad: function () {
    this._loadFavorites();
  },

  onShow: function () {
    // Refresh when returning from product detail
    this._loadFavorites();
  },

  _loadFavorites: function () {
    var that = this;
    that.setData({ loading: true });
    cloudData.getFavorites().then(function (list) {
      var formatted = list.map(function (f) {
        return Object.assign({}, f, { priceDisplay: (f.price || 0).toFixed(2) });
      });
      that.setData({ favorites: formatted, loading: false });
    }).catch(function () {
      that.setData({ loading: false });
    });
  },

  onGoDetail: function (e) {
    // Navigate by numeric productNumId
    var id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: '/pages/product-detail/index?id=' + id });
  },

  onRemove: function (e) {
    var favoriteId = e.currentTarget.dataset.favoriteId;
    var that = this;
    cloudData.removeFavorite(favoriteId).then(function () {
      var list = that.data.favorites.filter(function (f) { return f._id !== favoriteId; });
      that.setData({ favorites: list });
      wx.showToast({ title: '已取消收藏', icon: 'none' });
    }).catch(function () {
      wx.showToast({ title: '操作失败', icon: 'none' });
    });
  },

  onAddCart: function (e) {
    var idx = e.currentTarget.dataset.index;
    var item = this.data.favorites[idx];
    // Build a minimal product object for the cart
    cartUtil.addToCart({
      _id: item.productId,
      id: item.productNumId,
      name: item.name,
      price: item.price,
      image: item.image,
    });
    wx.showToast({ title: '已加入购物车', icon: 'none' });
  },

  onGoShopping: function () {
    wx.switchTab({ url: '/pages/home/index' });
  },
});
