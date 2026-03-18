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
    // Component selection
    componentSlots: [],
    compatibleComponents: {},
    selectedComponents: {},
    assemblySelections: {},
    showComponentPicker: false,
    activeSlotKey: '',
    activeSlotLabel: '',
    activeSlotProducts: [],
    // Computed total
    totalPrice: 0,
  },

  onLoad: function (options) {
    if (!options || !options.id) return;
    var that = this;

    cloudData.getProductByIdFresh(options.id).then(function (product) {
      if (!product) return;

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
        componentSlots: product.componentSlots || [],
      });

      that._updateTotalPrice();

      cloudData.checkFavorite(product.id).then(function (favId) {
        that.setData({ isFavorited: !!favId, _favoriteId: favId });
      });

      // Load compatible components if product has slots
      if (product.componentSlots && product.componentSlots.length > 0) {
        cloudData.getCompatibleComponents(product._id).then(function (data) {
          that.setData({ compatibleComponents: data || {} });
        });
      }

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
    } else {
      this.setData({
        selectedVariant: variant,
        displayPrice: variant.price.toFixed(2),
      });
    }
    this._updateTotalPrice();
  },

  // ── Component picker ─────────────────────────────────────────
  onOpenComponentPicker: function (e) {
    var slotKey = e.currentTarget.dataset.slotkey;
    var slot = this.data.componentSlots.find(function (s) { return s.slotKey === slotKey; });
    if (!slot) return;

    var products = this.data.compatibleComponents[slotKey] || [];

    this.setData({
      showComponentPicker: true,
      activeSlotKey: slotKey,
      activeSlotLabel: slot.label || slotKey,
      activeSlotProducts: products,
    });
  },

  onCloseComponentPicker: function () {
    this.setData({
      showComponentPicker: false,
      activeSlotKey: '',
      activeSlotProducts: [],
    });
  },

  onSelectComponent: function (e) {
    var index = e.currentTarget.dataset.index;
    var component = this.data.activeSlotProducts[index];
    var slotKey = this.data.activeSlotKey;
    if (!component || !slotKey) return;

    var slot = this.data.componentSlots.find(function (s) { return s.slotKey === slotKey; });

    var selectedComponents = Object.assign({}, this.data.selectedComponents);
    selectedComponents[slotKey] = {
      slotKey: slotKey,
      slotLabel: slot ? slot.label : slotKey,
      _id: component._id,
      productId: component._id,
      id: component.id,
      productNumId: component.id,
      name: component.name,
      brand: component.brand || '',
      productType: component.productType || '',
      image: component.image || '',
      price: component.price || 0,
      quantity: 1,
      selectedVariant: null,
      variant: null,
      assemblySelected: false,
      assemblyFee: slot && slot.assemblyAvailable ? slot.assemblyFee : 0,
      assemblyLabel: slot ? slot.assemblyLabel : '',
    };

    this.setData({
      selectedComponents: selectedComponents,
      showComponentPicker: false,
      activeSlotKey: '',
      activeSlotProducts: [],
    });
    this._updateTotalPrice();
  },

  onRemoveComponent: function (e) {
    var slotKey = e.currentTarget.dataset.slotkey;
    var selectedComponents = Object.assign({}, this.data.selectedComponents);
    delete selectedComponents[slotKey];

    var assemblySelections = Object.assign({}, this.data.assemblySelections);
    delete assemblySelections[slotKey];

    this.setData({
      selectedComponents: selectedComponents,
      assemblySelections: assemblySelections,
    });
    this._updateTotalPrice();
  },

  onToggleAssembly: function (e) {
    var slotKey = e.currentTarget.dataset.slotkey;
    var assemblySelections = Object.assign({}, this.data.assemblySelections);
    assemblySelections[slotKey] = !assemblySelections[slotKey];

    var selectedComponents = Object.assign({}, this.data.selectedComponents);
    if (selectedComponents[slotKey]) {
      selectedComponents[slotKey] = Object.assign({}, selectedComponents[slotKey], {
        assemblySelected: assemblySelections[slotKey],
      });
    }

    this.setData({
      assemblySelections: assemblySelections,
      selectedComponents: selectedComponents,
    });
    this._updateTotalPrice();
  },

  _updateTotalPrice: function () {
    var product = this.data.product;
    if (!product) return;

    var mainPrice = this.data.selectedVariant
      ? this.data.selectedVariant.price
      : product.price;
    var total = mainPrice;

    var components = this.data.selectedComponents;
    var slotKeys = Object.keys(components);
    for (var i = 0; i < slotKeys.length; i++) {
      var comp = components[slotKeys[i]];
      total += comp.price || 0;
      if (comp.assemblySelected && comp.assemblyFee) {
        total += comp.assemblyFee;
      }
    }

    this.setData({ totalPrice: total });
  },

  // ── Favorites ────────────────────────────────────────────────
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

  // ── Cart ─────────────────────────────────────────────────────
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

    var components = [];
    var selectedComponents = this.data.selectedComponents;
    var slotKeys = Object.keys(selectedComponents);
    for (var i = 0; i < slotKeys.length; i++) {
      components.push(selectedComponents[slotKeys[i]]);
    }

    cart.addToCart(cartProduct, components);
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
