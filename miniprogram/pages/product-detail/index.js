var cloudData = require('../../utils/cloud-data.js');
var cart = require('../../utils/cart.js');

Page({
  data: {
    product: null,
    mainImages: [],          // resolved HTTPS URLs for swiper
    descriptionHtml: '',     // description with resolved cloud:// URLs
    selectedVariant: null,
    quantity: 1,
    isFavorited: false,
    _favoriteId: null,
    cartCount: 0,
    displayPrice: '0.00',
    currentImageIndex: 0,
  },

  onLoad: function (options) {
    if (!options || !options.id) return;
    var that = this;

    // Always fetch fresh data so variant/image changes from admin show immediately
    cloudData.getProductByIdFresh(options.id).then(function (product) {
      if (!product) return;

      // Build main images array (images[] preferred, fallback to image)
      var mainImages = [];
      if (Array.isArray(product.imageUrls) && product.imageUrls.length > 0) {
        mainImages = product.imageUrls;
      } else if (Array.isArray(product.images) && product.images.length > 0) {
        mainImages = product.images;
      } else if (product.image) {
        mainImages = [product.image];
      }

      that.setData({
        product: product,
        mainImages: mainImages,
        displayPrice: product.price.toFixed(2),
      });

      // Check if this product is already favorited
      cloudData.checkFavorite(product.id).then(function (favId) {
        that.setData({ isFavorited: !!favId, _favoriteId: favId });
      });

      // Resolve description HTML (cloud:// img srcs → temp URLs)
      return cloudData.resolveHtmlImages(product.description || '');
    }).then(function (resolvedHtml) {
      if (resolvedHtml !== undefined) {
        that.setData({ descriptionHtml: resolvedHtml });
      }
    }).catch(function (err) {
      console.error('[product-detail] Failed to load product:', err);
    });
  },

  onShow: function () {
    this.setData({ cartCount: cart.getTotalItems() });
  },

  onSwiperChange: function (e) {
    this.setData({ currentImageIndex: e.detail.current });
  },

  onSelectVariant: function (e) {
    var index = e.currentTarget.dataset.index;
    var variant = this.data.product.variants[index];

    if (this.data.selectedVariant && this.data.selectedVariant.name === variant.name) {
      this.setData({
        selectedVariant: null,
        displayPrice: this.data.product.price.toFixed(2),
      });
      return;
    }
    this.setData({
      selectedVariant: variant,
      displayPrice: variant.price.toFixed(2),
    });
  },

  onToggleFavorite: function () {
    var that = this;
    var product = this.data.product;
    if (!product) return;

    if (this.data.isFavorited && this.data._favoriteId) {
      // Remove from favorites
      cloudData.removeFavorite(this.data._favoriteId).then(function () {
        that.setData({ isFavorited: false, _favoriteId: null });
        wx.showToast({ title: '已取消收藏', icon: 'none' });
      }).catch(function () {
        wx.showToast({ title: '操作失败', icon: 'none' });
      });
    } else {
      // Add to favorites
      cloudData.addFavorite(product).then(function (res) {
        that.setData({ isFavorited: true, _favoriteId: res && res._id });
        wx.showToast({ title: '已收藏', icon: 'none' });
      }).catch(function () {
        wx.showToast({ title: '操作失败', icon: 'none' });
      });
    }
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

  onPreviewImage: function (e) {
    var current = e.currentTarget.dataset.src || (this.data.mainImages[0] || '');
    wx.previewImage({
      current: current,
      urls: this.data.mainImages,
    });
  },
});
