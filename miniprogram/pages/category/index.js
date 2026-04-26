var cloudData = require('../../utils/cloud-data.js');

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

    newProducts: [],
    featuredProducts: [],
    filteredProducts: [],
    loadingData: true,
    showMoreMenu: false,
    scrollToView: '',
    bodyHeight: 0,
  },

  _brands: [],
  _labelMap: {},
  _allProducts: [],

  onLoad: function () {
    this._loadData();
  },

  _measureBodyHeight: function () {
    var that = this;
    wx.nextTick(function () {
      wx.createSelectorQuery().select('.category__icon-nav').boundingClientRect(function (rect) {
        var navH = rect ? rect.height : 0;
        var sysInfo = wx.getSystemInfoSync();
        var h = sysInfo.windowHeight - navH;
        if (h > 0 && h !== that.data.bodyHeight) {
          that.setData({ bodyHeight: h });
        }
      }).exec();
    });
  },

  _loadData: function () {
    var that = this;

    Promise.all([
      cloudData.getCategories(),
      cloudData.getBrands(),
      cloudData.getAllProducts(false),
      cloudData.getLabelMap(),
    ]).then(function (results) {
      var catList = results[0];
      var brandList = results[1];
      that._brands = brandList;
      that._allProducts = results[2] || [];
      that._labelMap = results[3] || {};

      var topCategories = [{ id: 'all', name: '全部', icon: '' }].concat(
        catList.map(function (c) { return { id: c.id, name: c.name, icon: c.icon || '' }; })
      );

      that.setData({
        topCategories: topCategories,
        activeTopId: 'all',
        activeSideId: 'hot_recommend',
        loadingData: false,
      });

      that._rebuildSidebar();
      that._measureBodyHeight();
    });
  },

  onShow: function () {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 1 });
      this.getTabBar().updateCartBadge();
    }

    var app = getApp();
    var pendingBrand = app.globalData._pendingBrandNav;
    if (pendingBrand) {
      app.globalData._pendingBrandNav = null;
      this._pendingBrandNav = pendingBrand;
    }

    if (this.data.sidebarItems.length > 0) {
      var that = this;
      cloudData.getAllProducts(false).then(function (products) {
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

    if (that._pendingBrandNav) {
      var targetBrand = that._pendingBrandNav;
      that._pendingBrandNav = null;
      var matchItem = sidebarItems.find(function (s) {
        return s.type === 'brand' && s.brandName === targetBrand;
      });
      if (matchItem) {
        newSideId = matchItem.id;
        that.setData({ activeTopId: 'all' });
      }
    }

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
      that.setData({ filteredProducts: [], newProducts: [], featuredProducts: [] });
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
        var newProds = products.filter(function (p) { return p.isHot && p.isNew; });
        var featProds = products.filter(function (p) { return p.isHot && p.isFeatured; });

        that.setData({
          newProducts: _attachLabelDetails(newProds, that._labelMap),
          featuredProducts: _attachLabelDetails(featProds, that._labelMap),
          filteredProducts: [],
        });
      } else {
        that.setData({
          filteredProducts: _attachLabelDetails(products, that._labelMap),
          newProducts: [],
          featuredProducts: [],
        });
      }
    }).catch(function (err) {
      console.error('[category] filter failed:', err);
    });
  },

  onTopCategoryTap: function (e) {
    var id = e.currentTarget.dataset.id;
    if (id === this.data.activeTopId) return;
    this.setData({ activeTopId: id, activeSideId: 'hot_recommend', showMoreMenu: false });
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
    this.setData({ activeSideId: id });
    this._filterProducts();
  },

  onScrollToNew: function () {
    this.setData({ scrollToView: '' });
    var that = this;
    setTimeout(function () { that.setData({ scrollToView: 'section-new' }); }, 50);
  },

  onScrollToFeatured: function () {
    this.setData({ scrollToView: '' });
    var that = this;
    setTimeout(function () { that.setData({ scrollToView: 'section-featured' }); }, 50);
  },

  onProductTap: function (e) {
    var product = e.detail.product || e.detail;
    wx.navigateTo({ url: '/pages/product-detail/index?id=' + product.id });
  },

  onAddFavorite: function (e) {
    var product = e.detail.product || e.detail;
    cloudData.checkFavorite(product.id).then(function (existingId) {
      if (existingId) {
        wx.showToast({ title: '已在收藏中', icon: 'none' });
        return;
      }
      cloudData.addFavorite(product).then(function () {
        wx.showToast({ title: '已加入收藏', icon: 'success' });
      }).catch(function () {
        wx.showToast({ title: '收藏失败', icon: 'none' });
      });
    });
  },
});
