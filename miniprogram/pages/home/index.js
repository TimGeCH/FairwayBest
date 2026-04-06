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
    carouselProducts: [],
    announcements: [],
    sections: [],
    currentCarousel: 0,
    searchResults: [],
  },

  _allProducts: [],
  _labelMap: {},

  onLoad: function () {
    var that = this;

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
      cloudData.getProductsByFilter('isFeatured'),
      cloudData.getLabelMap(),
      cloudData.getAllProducts(true),
    ]).then(function (results) {
      var labelMap = results[3];
      that._labelMap = labelMap;
      that._allProducts = results[4] || [];
      var sections = results.slice(0, 3).map(function (products, i) {
        return { title: titles[i], filterKey: filterKeys[i], products: _attachLabelDetails(products, labelMap) };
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

  onSearch: function (e) {
    var keyword = (e.detail.value || '').trim().toLowerCase();
    if (!keyword) {
      this.setData({ searchResults: [] });
      return;
    }
    var products = this._allProducts.filter(function (p) {
      return (p.name || '').toLowerCase().indexOf(keyword) !== -1;
    });
    this.setData({ searchResults: _attachLabelDetails(products, this._labelMap) });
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
  }
});
