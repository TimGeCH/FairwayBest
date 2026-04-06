var cloudData = require('../../utils/cloud-data.js');
var cart = require('../../utils/cart.js');

function _checkPreOrder(labels) {
  if (!Array.isArray(labels)) return false;
  for (var i = 0; i < labels.length; i++) {
    if (typeof labels[i] === 'string' && labels[i].indexOf('预定') !== -1) return true;
  }
  return false;
}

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
    np._allowPreOrder = _checkPreOrder(p.labels);
    return np;
  });
}

Page({
  data: {
    topCategories: [],
    activeTopId: 'all',

    sidebarItems: [],
    activeSideId: 'hot_recommend',

    filteredProducts: [],
    loadingData: true,
    searchKeyword: '',
    showMoreMenu: false,

    filterNew: false,
    filterFeatured: false,
  },

  _brands: [],
  _labelMap: {},
  _allProducts: [],

  onLoad: function () {
    this._loadData();
  },

  _loadData: function () {
    var that = this;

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
        catList.map(function (c) { return { id: c.id, name: c.name }; })
      );

      that.setData({
        topCategories: topCategories,
        activeTopId: 'all',
        activeSideId: 'hot_recommend',
        loadingData: false,
      });

      that._rebuildSidebar();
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

    var hotItem = { id: 'hot_recommend', name: '热销', type: 'hot' };

    var filteredByCategory = products;
    if (topId !== 'all') {
      var topCat = that.data.topCategories.find(function (c) { return c.id === topId; });
      if (topCat) {
        filteredByCategory = products.filter(function (p) { return p.category === topCat.name; });
      }
    }

    var brandSet = {};
    filteredByCategory.forEach(function (p) {
      if (p.brand) brandSet[p.brand] = true;
    });

    var brandItems = that._brands
      .filter(function (b) { return topId === 'all' || brandSet[b.name]; })
      .map(function (b) {
        return { id: 'brand_' + b.id, name: b.name, brandName: b.name, type: 'brand' };
      });

    var sidebarItems = [hotItem].concat(brandItems);

    var currentExists = sidebarItems.some(function (s) { return s.id === that.data.activeSideId; });
    var newSideId = currentExists ? that.data.activeSideId : 'hot_recommend';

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
      if (topCat) options.category = topCat.name;
    }

    if (sideItem.type === 'brand' && sideItem.brandName) {
      options.brand = sideItem.brandName;
    }

    cloudData.getProductsFiltered(options).then(function (products) {
      if (sideItem.type === 'hot') {
        products = products.filter(function (p) { return p.isHot; });

        if (that.data.filterNew) {
          products = products.filter(function (p) { return p.isNew; });
        }
        if (that.data.filterFeatured) {
          products = products.filter(function (p) { return p.isFeatured; });
        }
      }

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
    this.setData({ activeTopId: id, activeSideId: 'hot_recommend', showMoreMenu: false, filterNew: false, filterFeatured: false });
    this._rebuildSidebar();
  },

  onToggleMoreMenu: function () {
    this.setData({ showMoreMenu: !this.data.showMoreMenu });
  },

  onCloseMoreMenu: function () {
    this.setData({ showMoreMenu: false });
  },

  onSidebarTap: function (e) {
    var id = e.currentTarget.dataset.id;
    if (id === this.data.activeSideId) return;
    this.setData({ activeSideId: id, filterNew: false, filterFeatured: false });
    this._filterProducts();
  },

  onToggleFilterNew: function () {
    this.setData({ filterNew: !this.data.filterNew });
    this._filterProducts();
  },

  onToggleFilterFeatured: function () {
    this.setData({ filterFeatured: !this.data.filterFeatured });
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
