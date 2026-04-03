var cloudData = require('../../utils/cloud-data.js');
var cart = require('../../utils/cart.js');

function _attachLabelDetails(products, labelMap) {
  return products.map(function (p) {
    var np = Object.assign({}, p);
    if (Array.isArray(p.labels) && p.labels.length > 0) {
      np._labelDetails = p.labels.map(function (name) {
        return labelMap[name] || { name: name, color: '#000000', textColor: '#FFFFFF' };
      });
    } else {
      np._labelDetails = [];
    }
    return np;
  });
}

Page({
  data: {
    topCategories: [],
    activeTopId: 'all',

    sidebarItems: [],
    activeSideId: 'all_brands',

    filteredProducts: [],
    loadingData: true,
    searchKeyword: '',
  },

  _brands: [],
  _specialItems: [],
  _labelMap: {},
  _allProducts: [],

  onLoad: function () {
    this._loadData();
  },

  _loadData: function () {
    var that = this;
    var allItem = { id: 'all_brands', name: '全部', type: 'all' };
    var special = cloudData.specialCategories.map(function (c) {
      return { id: c.id, name: c.name, filterKey: c.filterKey, type: 'special' };
    });
    that._specialItems = special;

    Promise.all([
      cloudData.getCategories(),
      cloudData.getBrands(),
      cloudData.getAllProducts(true),
      cloudData.getLabelMap(),
    ]).then(function (results) {
      var catList = results[0];
      var brandList = results[1];
      that._brands = brandList;
      that._allProducts = results[2] || [];
      that._labelMap = results[3] || {};

      var topCategories = [{ id: 'all', name: '全部' }].concat(
        catList.map(function (c) { return { id: c.id, name: c.name, value: c.value }; })
      );

      var brandItems = brandList.map(function (b) {
        return { id: 'brand_' + b.id, name: b.name, brandValue: b.value, type: 'brand' };
      });

      var sidebarItems = [allItem].concat(
        special,
        brandItems.length > 0
          ? [{ id: '_divider', name: '', type: 'divider' }].concat(brandItems)
          : []
      );

      that.setData({
        topCategories: topCategories,
        sidebarItems: sidebarItems,
        activeTopId: 'all',
        activeSideId: 'all_brands',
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
    if (this.data.sidebarItems.length > 0) {
      var that = this;
      cloudData.getAllProducts(true).then(function (products) {
        that._allProducts = products || [];
        that._rebuildSidebar();
      });
    }
  },

  _rebuildSidebar: function () {
    var that = this;
    var topId = that.data.activeTopId;
    var products = that._allProducts;
    var allItem = { id: 'all_brands', name: '全部', type: 'all' };

    var filteredByCategory = products;
    if (topId !== 'all') {
      var topCat = that.data.topCategories.find(function (c) { return c.id === topId; });
      if (topCat && topCat.value) {
        filteredByCategory = products.filter(function (p) { return p.category === topCat.value; });
      }
    }

    var brandSet = {};
    filteredByCategory.forEach(function (p) {
      if (p.brand) brandSet[p.brand] = true;
    });

    var brandItems = that._brands
      .filter(function (b) { return topId === 'all' || brandSet[b.value]; })
      .map(function (b) {
        return { id: 'brand_' + b.id, name: b.name, brandValue: b.value, type: 'brand' };
      });

    var sidebarItems = [allItem].concat(
      that._specialItems,
      brandItems.length > 0
        ? [{ id: '_divider', name: '', type: 'divider' }].concat(brandItems)
        : []
    );

    var currentExists = sidebarItems.some(function (s) { return s.id === that.data.activeSideId; });
    var newSideId = currentExists ? that.data.activeSideId : 'all_brands';

    that.setData({ sidebarItems: sidebarItems, activeSideId: newSideId });
    that._filterProducts();
  },

  _filterProducts: function () {
    var that = this;
    var topId = that.data.activeTopId;
    var sideItem = that.data.sidebarItems.find(function (s) {
      return s.id === that.data.activeSideId;
    });
    if (!sideItem) {
      that.setData({ filteredProducts: [] });
      return;
    }

    var options = {};

    if (topId !== 'all') {
      var topCat = that.data.topCategories.find(function (c) { return c.id === topId; });
      if (topCat && topCat.value) options.category = topCat.value;
    }

    if (sideItem.type === 'special' && sideItem.filterKey) {
      options.filterKey = sideItem.filterKey;
    } else if (sideItem.type === 'brand' && sideItem.brandValue) {
      options.brand = sideItem.brandValue;
    }
    // type === 'all': no sidebar filter, only top category filter applies

    cloudData.getProductsFiltered(options).then(function (products) {
      var keyword = (that.data.searchKeyword || '').trim().toLowerCase();
      if (keyword) {
        products = products.filter(function (p) {
          return (p.name || '').toLowerCase().indexOf(keyword) !== -1;
        });
      }
      that.setData({ filteredProducts: _attachLabelDetails(products, that._labelMap) });
    }).catch(function (err) {
      console.error('[category] filter failed:', err);
    });
  },

  onTopCategoryTap: function (e) {
    var id = e.currentTarget.dataset.id;
    if (id === this.data.activeTopId) return;
    this.setData({ activeTopId: id, activeSideId: 'all_brands' });
    this._rebuildSidebar();
  },

  onSidebarTap: function (e) {
    var id = e.currentTarget.dataset.id;
    if (id === this.data.activeSideId) return;
    this.setData({ activeSideId: id });
    this._filterProducts();
  },

  onSearch: function (e) {
    var keyword = (e.detail.value || '').trim();
    this.setData({ searchKeyword: keyword });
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
