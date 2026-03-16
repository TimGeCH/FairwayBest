var mockData = require('../../utils/mock-data.js');
var cart = require('../../utils/cart.js');

Page({
  data: {
    carouselProducts: [],
    announcements: [],
    sections: [],
    currentCarousel: 0
  },

  onLoad: function () {
    var carouselProducts = mockData.getCarouselProducts();
    var announcements = mockData.announcements;

    var sections = [
      { title: '新品上市', filterKey: 'isNew', products: mockData.getProductsByFilter('isNew') },
      { title: '热门推荐', filterKey: 'isHot', products: mockData.getProductsByFilter('isHot') },
      { title: '精选商品', filterKey: 'isFeatured', products: mockData.getProductsByFilter('isFeatured') }
    ];

    this.setData({
      carouselProducts: carouselProducts,
      announcements: announcements,
      sections: sections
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
