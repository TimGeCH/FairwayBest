var cloudData = require('../../utils/cloud-data.js');
var cart = require('../../utils/cart.js');

Page({
  data: {
    product: null,
    selectedVariant: null,
    quantity: 1,
    isFavorited: false,
    cartCount: 0,
    displayPrice: '0.00'
  },

  onLoad: function (options) {
    if (!options || !options.id) return;
    var that = this;

    cloudData.getProductById(options.id).then(function (product) {
      if (!product) return;
      that.setData({
        product: product,
        displayPrice: product.price.toFixed(2)
      });
    }).catch(function (err) {
      console.error('[product-detail] Failed to load product:', err);
    });
  },

  onShow: function () {
    this.setData({ cartCount: cart.getTotalItems() });
  },

  onSelectVariant: function (e) {
    var index = e.currentTarget.dataset.index;
    var variant = this.data.product.variants[index];

    if (this.data.selectedVariant && this.data.selectedVariant.name === variant.name) {
      this.setData({
        selectedVariant: null,
        displayPrice: this.data.product.price.toFixed(2)
      });
      return;
    }
    this.setData({
      selectedVariant: variant,
      displayPrice: variant.price.toFixed(2)
    });
  },

  onToggleFavorite: function () {
    this.setData({ isFavorited: !this.data.isFavorited });
    wx.showToast({
      title: this.data.isFavorited ? '已收藏' : '已取消收藏',
      icon: 'none'
    });
  },

  onAddToCart: function () {
    var product = this.data.product;
    if (!product) return;

    if (product.variants && product.variants.length > 0 && !this.data.selectedVariant) {
      wx.showToast({ title: '请选择规格', icon: 'none' });
      return;
    }

    var cartProduct = Object.assign({}, product);
    if (this.data.selectedVariant) {
      cartProduct.selectedVariant = this.data.selectedVariant;
    }

    cart.addToCart(cartProduct);
    this.setData({ cartCount: cart.getTotalItems() });

    wx.showToast({ title: '已加入购物车', icon: 'success' });
  },

  onBuyNow: function () {
    this.onAddToCart();
    wx.navigateTo({ url: '/pages/checkout/index' });
  },

  onGoToCart: function () {
    wx.switchTab({ url: '/pages/cart/index' });
  },

  onPreviewImage: function () {
    if (!this.data.product) return;
    wx.previewImage({
      current: this.data.product.image,
      urls: [this.data.product.image]
    });
  }
});
