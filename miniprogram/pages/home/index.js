var cloudData = require('../../utils/cloud-data.js');
var cart = require('../../utils/cart.js');

Page({
  data: {
    carouselProducts: [],
    announcements: [],
    sections: [],
    currentCarousel: 0
  },

  onLoad: function () {
    var that = this;

    // Load announcements from DB (replaces hardcoded data)
    cloudData.getAnnouncements().then(function (texts) {
      that.setData({ announcements: texts });
    });

    cloudData.getCarouselProducts().then(function (carouselProducts) {
      that.setData({ carouselProducts: carouselProducts });
    });

    var filterKeys = ['isNew', 'isHot', 'isFeatured'];
    var titles = ['新品上市', '热门推荐', '精选商品'];

    Promise.all([
      cloudData.getProductsByFilter('isNew'),
      cloudData.getProductsByFilter('isHot'),
      cloudData.getProductsByFilter('isFeatured')
    ]).then(function (results) {
      var sections = results.map(function (products, i) {
        return { title: titles[i], filterKey: filterKeys[i], products: products };
      });
      that.setData({ sections: sections });
    }).catch(function (err) {
      console.error('[home] Failed to load data:', err);
    });
  },

  onShow: function () {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 0 });
      this.getTabBar().updateCartBadge();
    }
  },

  onCarouselChange: function (e) {
    this.setData({ currentCarousel: e.detail.current });
  },

  onCarouselTap: function (e) {
    var id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: '/pages/product-detail/index?id=' + id });
  },

  onProductTap: function (e) {
    var product = e.detail.product || e.detail;
    wx.navigateTo({ url: '/pages/product-detail/index?id=' + product.id });
  },

  onAddCart: function (e) {
    var product = e.detail.product || e.detail;
    cart.addToCart(product);
    wx.showToast({ title: '已加入购物车', icon: 'success' });
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().updateCartBadge();
    }
  },

  onViewMore: function (e) {
    var filterKey = e.currentTarget.dataset.filterkey;
    wx.switchTab({ url: '/pages/category/index' });
  },

  onSearchFocus: function () {
    wx.switchTab({ url: '/pages/category/index' });
  }
});
