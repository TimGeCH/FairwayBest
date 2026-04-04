var cloudData = require('../../utils/cloud-data.js');
var cart = require('../../utils/cart.js');

Page({
  data: {
    product: null,
    mainImages: [],
    descriptionHtml: '',
    selectedVariant: null,
    quantity: 1,
    isFavorited: false,
    _favoriteId: null,
    cartCount: 0,
    displayPrice: '0.00',
    currentImageIndex: 0,
    labelDetails: [],
  },

  onLoad: function (options) {
    if (!options || !options.id) return;
    var that = this;

    Promise.all([
      cloudData.getProductByIdFresh(options.id),
      cloudData.getLabelMap(),
    ]).then(function (results) {
      var product = results[0];
      var labelMap = results[1];
      if (!product) return;

      var mainImages = [];
      if (Array.isArray(product.imageUrls) && product.imageUrls.length > 0) {
        mainImages = product.imageUrls;
      } else if (Array.isArray(product.images) && product.images.length > 0) {
        mainImages = product.images;
      } else if (product.image) {
        mainImages = [product.image];
      }

      var labelDetails = [];
      if (Array.isArray(product.labels) && product.labels.length > 0) {
        labelDetails = product.labels.map(function (name) {
          return labelMap[name] || { name: name, color: '#000000', textColor: '#FFFFFF' };
        });
      }

      var basePrice = (product.salePrice && product.salePrice > 0) ? product.salePrice : product.price;

      that.setData({
        product: product,
        mainImages: mainImages,
        displayPrice: basePrice.toFixed(2),
        labelDetails: labelDetails,
      });

      cloudData.checkFavorite(product.id).then(function (favId) {
        that.setData({ isFavorited: !!favId, _favoriteId: favId });
      });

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
      var basePrice = (this.data.product.salePrice && this.data.product.salePrice > 0) ? this.data.product.salePrice : this.data.product.price;
      this.setData({
        selectedVariant: null,
        displayPrice: basePrice.toFixed(2),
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

    if ((product.stock || 0) <= 0) {
      wx.showToast({ title: '该商品已售罄', icon: 'none' });
      return;
    }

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

  onShareAppMessage: function () {
    var product = this.data.product;
    if (!product) return {};
    var imageUrl = '';
    if (this.data.mainImages.length > 0) {
      imageUrl = this.data.mainImages[0];
    }
    return {
      title: product.name + ' - $' + this.data.displayPrice,
      path: '/pages/product-detail/index?id=' + product.id,
      imageUrl: imageUrl,
    };
  },

  onPreviewImage: function (e) {
    var current = e.currentTarget.dataset.src || (this.data.mainImages[0] || '');
    wx.previewImage({
      current: current,
      urls: this.data.mainImages,
    });
  },
});
