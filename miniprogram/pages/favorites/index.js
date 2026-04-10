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
    this._loadFavorites();
  },

  _loadFavorites: function () {
    var app = getApp();
    if (app.globalData._isLoggedOut) {
      this.setData({ favorites: [], loading: false });
      return;
    }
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

  onRemoveAll: function () {
    var that = this;
    var list = that.data.favorites;
    if (list.length === 0) return;

    wx.showModal({
      title: '确认移除',
      content: '确定要移除全部 ' + list.length + ' 件收藏商品吗？',
      confirmText: '移除',
      success: function (res) {
        if (!res.confirm) return;
        wx.showLoading({ title: '移除中...' });
        var tasks = list.map(function (f) {
          return cloudData.removeFavorite(f._id);
        });
        Promise.all(tasks).then(function () {
          that.setData({ favorites: [] });
          wx.hideLoading();
          wx.showToast({ title: '已全部移除', icon: 'success' });
        }).catch(function () {
          wx.hideLoading();
          wx.showToast({ title: '操作失败', icon: 'none' });
          that._loadFavorites();
        });
      },
    });
  },

  onAddAllToCart: function () {
    var that = this;
    var list = that.data.favorites;
    if (list.length === 0) return;

    wx.showLoading({ title: '处理中...' });

    list.forEach(function (item) {
      cartUtil.addToCart({
        _id: item.productId,
        id: item.productNumId,
        name: item.name,
        price: item.price,
        image: item.image,
      });
    });

    var removeTasks = list.map(function (f) {
      return cloudData.removeFavorite(f._id);
    });

    Promise.all(removeTasks).then(function () {
      that.setData({ favorites: [] });
      wx.hideLoading();
      wx.showToast({ title: '已全部加入购物车', icon: 'success' });
    }).catch(function () {
      wx.hideLoading();
      wx.showToast({ title: '已加入购物车，部分收藏移除失败', icon: 'none' });
      that._loadFavorites();
    });
  },

  onGoShopping: function () {
    wx.switchTab({ url: '/pages/home/index' });
  },
});
