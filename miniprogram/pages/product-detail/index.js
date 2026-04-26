var cloudData = require('../../utils/cloud-data.js');
var cart = require('../../utils/cart.js');

function checkPreOrder(labels) {
  if (!Array.isArray(labels)) return false;
  for (var i = 0; i < labels.length; i++) {
    if (typeof labels[i] === 'string' && labels[i].indexOf('预定') !== -1) return true;
  }
  return false;
}

function getLeafStock(variants) {
  if (!Array.isArray(variants) || variants.length === 0) return 0;
  var total = 0;
  for (var i = 0; i < variants.length; i++) {
    var v = variants[i];
    if (Array.isArray(v.children) && v.children.length > 0) {
      total += getLeafStock(v.children);
    } else {
      total += (v.stock || 0);
    }
  }
  return total;
}

function hasNestedVariants(variants) {
  if (!Array.isArray(variants) || variants.length === 0) return false;
  for (var i = 0; i < variants.length; i++) {
    if (variants[i].children && variants[i].children.length > 0) return true;
    if (variants[i].id) return true;
  }
  return false;
}

Page({
  data: {
    product: null,
    mainImages: [],
    descriptionHtml: '',
    quantity: 1,
    isFavorited: false,
    _favoriteId: null,
    cartCount: 0,
    displayPrice: '0.00',
    currentImageIndex: 0,
    labelDetails: [],
    // Cascading variant selection
    variantLevels: [],
    selectedPath: [],
    selectedLeaf: null,
    currentStock: 0,
    isNested: false,
    allowPreOrder: false,
    // Legacy flat variant support
    selectedVariant: null,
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
      var variants = product.variants || [];
      var isNested = hasNestedVariants(variants);
      var currentStock = product.stock || 0;
      var allowPreOrder = checkPreOrder(product.labels);

      var updates = {
        product: product,
        mainImages: mainImages,
        displayPrice: basePrice.toFixed(2),
        labelDetails: labelDetails,
        isNested: isNested,
        currentStock: currentStock,
        allowPreOrder: allowPreOrder,
      };

      if (isNested && variants.length > 0) {
        updates.variantLevels = [variants];
        updates.selectedPath = [];
        updates.selectedLeaf = null;
      }

      that.setData(updates);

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

  onSelectNestedVariant: function (e) {
    var level = e.currentTarget.dataset.level;
    var index = e.currentTarget.dataset.index;
    var currentLevels = this.data.variantLevels;
    var selectedPath = this.data.selectedPath.slice(0, level);
    var variant = currentLevels[level][index];

    var isSameSelection = selectedPath.length === level &&
      this.data.selectedPath.length > level &&
      this.data.selectedPath[level] &&
      this.data.selectedPath[level].id === variant.id;

    if (isSameSelection) {
      var newLevels = currentLevels.slice(0, level + 1);
      selectedPath = selectedPath.slice(0, level);
      var basePrice = (this.data.product.salePrice && this.data.product.salePrice > 0)
        ? this.data.product.salePrice : this.data.product.price;
      this.setData({
        variantLevels: newLevels,
        selectedPath: selectedPath,
        selectedLeaf: null,
        displayPrice: basePrice.toFixed(2),
        currentStock: this.data.product.stock || 0,
      });
      return;
    }

    selectedPath.push(variant);
    var newLevels = currentLevels.slice(0, level + 1);

    if (Array.isArray(variant.children) && variant.children.length > 0) {
      newLevels.push(variant.children);
      this.setData({
        variantLevels: newLevels,
        selectedPath: selectedPath,
        selectedLeaf: null,
        displayPrice: (variant.price || this.data.product.price).toFixed(2),
        currentStock: getLeafStock(variant.children),
      });
    } else {
      this.setData({
        variantLevels: newLevels,
        selectedPath: selectedPath,
        selectedLeaf: variant,
        displayPrice: (variant.price || this.data.product.price).toFixed(2),
        currentStock: variant.stock || 0,
      });
    }
  },

  onSelectVariant: function (e) {
    var index = e.currentTarget.dataset.index;
    var variant = this.data.product.variants[index];

    if (this.data.selectedVariant && this.data.selectedVariant.name === variant.name) {
      var basePrice = (this.data.product.salePrice && this.data.product.salePrice > 0) ? this.data.product.salePrice : this.data.product.price;
      this.setData({ selectedVariant: null, displayPrice: basePrice.toFixed(2) });
      return;
    }
    this.setData({ selectedVariant: variant, displayPrice: variant.price.toFixed(2) });
  },

  onToggleFavorite: function () {
    var that = this;
    var product = this.data.product;
    if (!product) return;

    if (this.data.isFavorited && this.data._favoriteId) {
      cloudData.removeFavorite(this.data._favoriteId).then(function () {
        that.setData({ isFavorited: false, _favoriteId: null });
        wx.showToast({ title: '已取消收藏', icon: 'none' });
      }).catch(function () {
        wx.showToast({ title: '操作失败', icon: 'none' });
      });
    } else {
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

    var variants = product.variants || [];
    var isNested = this.data.isNested;
    var canPreOrder = this.data.allowPreOrder;

    if (isNested && variants.length > 0) {
      if (!this.data.selectedLeaf) {
        wx.showToast({ title: '请选择完整规格', icon: 'none' });
        return;
      }
      if (!canPreOrder && (this.data.selectedLeaf.stock || 0) <= 0) {
        wx.showToast({ title: '该规格已售罄', icon: 'none' });
        return;
      }
      var cartProduct = Object.assign({}, product);
      cartProduct.variantPath = this.data.selectedPath;
      cart.addToCart(cartProduct);
    } else if (variants.length > 0 && !isNested) {
      if (!this.data.selectedVariant) {
        wx.showToast({ title: '请选择规格', icon: 'none' });
        return;
      }
      if (!canPreOrder && (product.stock || 0) <= 0) {
        wx.showToast({ title: '该商品已售罄', icon: 'none' });
        return;
      }
      var cartProduct2 = Object.assign({}, product);
      cartProduct2.selectedVariant = this.data.selectedVariant;
      cart.addToCart(cartProduct2);
    } else {
      if (!canPreOrder && (product.stock || 0) <= 0) {
        wx.showToast({ title: '该商品已售罄', icon: 'none' });
        return;
      }
      cart.addToCart(Object.assign({}, product));
    }

    this.setData({ cartCount: cart.getTotalItems() });
    wx.showToast({ title: '已加入购物车', icon: 'success' });
  },

  onBuyNow: function () {
    var product = this.data.product;
    if (!product) return;

    var variants = product.variants || [];
    var isNested = this.data.isNested;

    if (isNested && variants.length > 0 && !this.data.selectedLeaf) {
      wx.showToast({ title: '请选择完整规格', icon: 'none' });
      return;
    }
    if (!isNested && variants.length > 0 && !this.data.selectedVariant) {
      wx.showToast({ title: '请选择规格', icon: 'none' });
      return;
    }

    var priceToUse = product.price;
    var variantObj = null;
    var variantPath = null;
    var variantLabel = '';
    var cartItemId = String(product.id);

    if (isNested && this.data.selectedPath.length > 0) {
      var leaf = this.data.selectedPath[this.data.selectedPath.length - 1];
      priceToUse = leaf.price || product.price;
      variantPath = this.data.selectedPath;
      variantObj = leaf;
      variantLabel = this.data.selectedPath.map(function (v) { return v.name; }).join(' / ');
      cartItemId = product.id + '-' + this.data.selectedPath.map(function (v) { return v.id; }).join('-');
    } else if (this.data.selectedVariant) {
      priceToUse = this.data.selectedVariant.price || product.price;
      variantObj = this.data.selectedVariant;
      variantPath = [this.data.selectedVariant];
      variantLabel = this.data.selectedVariant.name;
      cartItemId = product.id + '-' + (this.data.selectedVariant.id || this.data.selectedVariant.name);
    } else if (product.salePrice && product.salePrice > 0) {
      priceToUse = product.salePrice;
    }

    getApp().globalData._buyNowItem = {
      _id: product._id || '',
      id: product.id,
      name: product.name,
      price: priceToUse,
      category: product.category,
      image: product.image,
      variant: variantObj,
      variantPath: variantPath,
      variantLabel: variantLabel,
      cartItemId: cartItemId,
      quantity: 1,
    };

    wx.navigateTo({ url: '/pages/checkout/index?source=buyNow' });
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

  _imgRetry: {},
  onImgError: function (e) {
    var that = this;
    var idx = e.currentTarget.dataset.index;
    if (idx === undefined) return;
    var key = 'img_' + idx;
    var count = (that._imgRetry[key] || 0) + 1;
    if (count > 3) return;
    that._imgRetry[key] = count;
    var src = that.data.mainImages[idx];
    if (!src) return;
    setTimeout(function () {
      var sep = src.indexOf('?') === -1 ? '?' : '&';
      var path = 'mainImages[' + idx + ']';
      that.setData({ [path]: src.split('&_retry=')[0] + sep + '_retry=' + count + '_' + Date.now() });
    }, count * 1500);
  },
});
