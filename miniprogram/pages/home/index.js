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
    primaryAds: [],
    secondaryAds: [],
    currentAd: 0,
    carouselProducts: [],
    announcements: [],
    currentCarousel: 0,
    searchResults: [],
  },

  _allProducts: [],
  _labelMap: {},

  onLoad: function () {
    var that = this;

    cloudData.getAds().then(function (ads) {
      var primary = [];
      var secondary = [];
      for (var i = 0; i < ads.length; i++) {
        if (ads[i].type === 'secondary') {
          secondary.push(ads[i]);
        } else {
          primary.push(ads[i]);
        }
      }
      that.setData({ primaryAds: primary, secondaryAds: secondary });
    });

    cloudData.getAnnouncements().then(function (texts) {
      that.setData({ announcements: texts });
    });

    cloudData.getCarouselProducts().then(function (carouselProducts) {
      that.setData({ carouselProducts: carouselProducts });
    });

    Promise.all([
      cloudData.getLabelMap(),
      cloudData.getAllProducts(true),
    ]).then(function (results) {
      that._labelMap = results[0];
      that._allProducts = results[1] || [];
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

  onAdChange: function (e) {
    this.setData({ currentAd: e.detail.current });
  },

  onAdTap: function (e) {
    var dataset = e.currentTarget.dataset;
    var navType = dataset.navtype;
    var navBrand = dataset.navbrand;

    if (navType === 'internal' && navBrand) {
      var app = getApp();
      app.globalData._pendingBrandNav = navBrand;
      wx.switchTab({ url: '/pages/category/index' });
      return;
    }

    var url = dataset.url;
    if (!url) return;
    wx.navigateTo({
      url: '/pages/webview/index?url=' + encodeURIComponent(url),
      fail: function () {
        wx.setClipboardData({
          data: url,
          success: function () {
            wx.showModal({
              title: '链接已复制',
              content: '无法直接打开链接，已复制到剪贴板，请在浏览器中访问',
              showCancel: false,
              confirmText: '好的',
            });
          },
        });
      },
    });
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
});
