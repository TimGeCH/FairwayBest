var cloudData = require('../../utils/cloud-data.js');
var cart = require('../../utils/cart.js');

Page({
  data: {
    // Top nav — product types (品类)
    topCategories: [],
    activeTopId: 'all',

    // Sidebar — special filters + brands
    sidebarItems: [],
    activeSideId: 'new',

    filteredProducts: [],
    loadingData: true,
  },

  _brands: [],
  _specialItems: [],

  onLoad: function () {
    this._loadData();
  },

  _loadData: function () {
    var that = this;
    var special = cloudData.specialCategories.map(function (c) {
      return { id: c.id, name: c.name, filterKey: c.filterKey, type: 'special' };
    });
    that._specialItems = special;

    Promise.all([
      cloudData.getCategories(),
      cloudData.getBrands(),
      cloudData.getAllProducts(true),
    ]).then(function (results) {
      var catList = results[0];
      var brandList = results[1];
      that._brands = brandList;

      var topCategories = [{ id: 'all', name: '全部' }].concat(
        catList.map(function (c) { return { id: c.id, name: c.name, value: c.value }; })
      );

      var brandItems = brandList.map(function (b) {
        return { id: 'brand_' + b.id, name: b.name, brandValue: b.value, type: 'brand' };
      });

      var sidebarItems = special.concat(
        brandItems.length > 0
          ? [{ id: '_divider', name: '', type: 'divider' }].concat(brandItems)
          : []
      );

      that.setData({
        topCategories: topCategories,
        sidebarItems: sidebarItems,
        activeTopId: 'all',
        activeSideId: special[0] ? special[0].id : (brandItems[0] ? brandItems[0].id : ''),
        loadingData: false,
      });

      that._filterProducts();
    });
  },

  onShow: function () {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 1 });
      this.getTabBar().updateCartBadge();
    }
    // Re-filter with fresh data when tab is re-visited
    if (this.data.sidebarItems.length > 0) {
      var that = this;
      cloudData.getAllProducts(true).then(function () {
        that._filterProducts();
      });
    }
  },

  _filterProducts: function () {
    var that = this;
    var topId = that.data.activeTopId;
    var sideItem = that.data.sidebarItems.find(function (s) {
      return s.id === that.data.activeSideId;
    });
    if (!sideItem) return;

    var options = {};

    // Top nav filter — category
    if (topId !== 'all') {
      var topCat = that.data.topCategories.find(function (c) { return c.id === topId; });
      if (topCat && topCat.value) options.category = topCat.value;
    }

    // Sidebar filter — special flag or brand
    if (sideItem.type === 'special' && sideItem.filterKey) {
      options.filterKey = sideItem.filterKey;
    } else if (sideItem.type === 'brand' && sideItem.brandValue) {
      options.brand = sideItem.brandValue;
    }

    cloudData.getProductsFiltered(options).then(function (products) {
      that.setData({ filteredProducts: products });
    }).catch(function (err) {
      console.error('[category] filter failed:', err);
    });
  },

  onTopCategoryTap: function (e) {
    var id = e.currentTarget.dataset.id;
    if (id === this.data.activeTopId) return;
    this.setData({ activeTopId: id });
    this._filterProducts();
  },

  onSidebarTap: function (e) {
    var id = e.currentTarget.dataset.id;
    if (id === this.data.activeSideId) return;
    this.setData({ activeSideId: id });
    this._filterProducts();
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
});
