var cloudData = require('../../utils/cloud-data.js');
var cart = require('../../utils/cart.js');

Page({
  data: {
    allCategories: [],
    topCategories: [],
    activeCategory: '',
    activeCategoryName: '',
    subCategories: [],
    activeSubCategory: '',
    filteredProducts: [],
    loadingCategories: true,
  },

  onLoad: function (options) {
    this._pendingCategory = (options && options.category) || null;
    this._loadCategories();
  },

  _loadCategories: function () {
    var that = this;
    var special = cloudData.specialCategories.map(function (c) {
      return { id: c.id, name: c.name, filterKey: c.filterKey, isSpecial: true, parentId: null, level: 1 };
    });

    cloudData.getCategories().then(function (normalRaw) {
      var all = normalRaw.map(function (c) {
        return {
          id: c.id || String(c._id),
          _id: c._id || c.id,
          name: c.name,
          nameEn: c.nameEn || '',
          value: c.value || c.name,
          isSpecial: false,
          parentId: c.parentId || null,
          level: c.level || 1,
          productType: c.productType || '',
          clubType: c.clubType || '',
        };
      });

      // Top-level: special + normal level-1 categories
      var topLevel = all.filter(function (c) { return !c.parentId || c.level === 1; });
      var allCategories = special.concat(topLevel);

      var initialCategory = allCategories[0];
      if (that._pendingCategory) {
        var found = allCategories.find(function (c) { return c.id === that._pendingCategory; });
        if (found) initialCategory = found;
      }

      that._allNormalCategories = all;

      that.setData({
        allCategories: allCategories,
        topCategories: allCategories,
        activeCategory: initialCategory.id,
        activeCategoryName: initialCategory.name,
        loadingCategories: false,
      });

      that._updateSubCategories(initialCategory);
      that._filterProducts(initialCategory);
    });
  },

  _updateSubCategories: function (category) {
    if (!this._allNormalCategories || category.isSpecial) {
      this.setData({ subCategories: [], activeSubCategory: '' });
      return;
    }

    var parentId = String(category._id || category.id);
    var subs = this._allNormalCategories.filter(function (c) {
      return c.parentId === parentId;
    });

    this.setData({
      subCategories: subs,
      activeSubCategory: '',
    });
  },

  onShow: function () {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 1 });
      this.getTabBar().updateCartBadge();
    }
  },

  _filterProducts: function (category, subCategory) {
    var that = this;
    var promise;

    if (category.isSpecial) {
      promise = cloudData.getProductsByFilter(category.filterKey);
    } else if (subCategory && subCategory.productType) {
      // Filter by productType if sub-category has one
      promise = cloudData.getAllProducts().then(function (products) {
        return products.filter(function (p) {
          if (subCategory.productType && p.productType !== subCategory.productType) return false;
          if (subCategory.clubType && subCategory.clubType !== 'universal' && p.clubType !== subCategory.clubType) return false;
          return true;
        });
      });
    } else {
      promise = cloudData.getProductsByCategory(category.value || category.name);
    }

    promise.then(function (products) {
      // Only show active products
      var active = products.filter(function (p) { return p.isActive !== false; });
      that.setData({ filteredProducts: active });
    }).catch(function (err) {
      console.error('[category] Failed to filter products:', err);
    });
  },

  onCategoryTap: function (e) {
    var id = e.currentTarget.dataset.id;
    var category = this.data.allCategories.find(function (c) { return c.id === id; });
    if (!category || category.id === this.data.activeCategory) return;

    this.setData({
      activeCategory: category.id,
      activeCategoryName: category.name,
    });
    this._updateSubCategories(category);
    this._filterProducts(category);
  },

  onSubCategoryTap: function (e) {
    var id = e.currentTarget.dataset.id;
    var sub = this.data.subCategories.find(function (c) { return c.id === id; });
    if (!sub) return;

    var activeCategory = this.data.allCategories.find(function (c) { return c.id === this.data.activeCategory; }.bind(this));

    this.setData({ activeSubCategory: id });
    this._filterProducts(activeCategory || { value: '' }, sub);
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
  }
});
