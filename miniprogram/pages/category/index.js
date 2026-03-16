var mockData = require('../../utils/mock-data.js');
var cart = require('../../utils/cart.js');

Page({
  data: {
    allCategories: [],
    activeCategory: '',
    activeCategoryName: '',
    filteredProducts: []
  },

  onLoad: function (options) {
    var special = mockData.specialCategories.map(function (c) {
      return { id: c.id, name: c.name, filterKey: c.filterKey, isSpecial: true };
    });
    var normal = mockData.categories.map(function (c) {
      return { id: c.id, name: c.name, value: c.value, isSpecial: false };
    });
    var allCategories = special.concat(normal);

    var initialCategory = allCategories[0];
    if (options && options.category) {
      var found = allCategories.find(function (c) { return c.id === options.category; });
      if (found) initialCategory = found;
    }

    this.setData({
      allCategories: allCategories,
      activeCategory: initialCategory.id,
      activeCategoryName: initialCategory.name
    });

    this._filterProducts(initialCategory);
  },

  onShow: function () {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 1 });
      this.getTabBar().updateCartBadge();
    }
  },

  _filterProducts: function (category) {
    var products = [];
    if (category.isSpecial) {
      products = mockData.getProductsByFilter(category.filterKey);
    } else {
      products = mockData.getProductsByCategory(category.value);
    }
    this.setData({ filteredProducts: products });
  },

  onCategoryTap: function (e) {
    var id = e.currentTarget.dataset.id;
    var category = this.data.allCategories.find(function (c) { return c.id === id; });
    if (!category || category.id === this.data.activeCategory) return;

    this.setData({ activeCategory: category.id, activeCategoryName: category.name });
    this._filterProducts(category);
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
  }
});
