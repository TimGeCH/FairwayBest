var cart = require('../../utils/cart');
var cloudData = require('../../utils/cloud-data');

function matchShippingFee(cityName, rules) {
  var normalized = (cityName || '').trim().toLowerCase();
  if (!normalized) return _defaultFee(rules);
  for (var i = 0; i < rules.length; i++) {
    if (rules[i].isDefault) continue;
    if ((rules[i].zoneName || '').toLowerCase() === normalized) {
      return rules[i].fee;
    }
  }
  return _defaultFee(rules);
}

function _defaultFee(rules) {
  for (var i = 0; i < rules.length; i++) {
    if (rules[i].isDefault) return rules[i].fee;
  }
  return 0;
}

Page({
  data: {
    cartItems: [],
    totalPrice: 0,
    totalPriceDisplay: '0.00',
    shippingFee: 0,
    shippingFeeDisplay: '0.00',
    grandTotal: 0,
    grandTotalDisplay: '0.00',
    address: null,
    remark: '',
    submitting: false,
    deliveryMethod: 'delivery',
    shippingRules: [],
    shippingLoaded: false,
    matchedZoneName: '',
  },

  _isBuyNow: false,
  _orderSubmitted: false,

  onLoad: function (options) {
    var items;
    var totalPrice;

    if (options && options.source === 'buyNow') {
      this._isBuyNow = true;
      var buyItem = getApp().globalData._buyNowItem;
      if (buyItem) {
        items = [Object.assign({}, buyItem, {
          subtotal: (buyItem.price * buyItem.quantity).toFixed(2),
        })];
        totalPrice = buyItem.price * buyItem.quantity;
      } else {
        items = [];
        totalPrice = 0;
      }
    } else {
      this._isBuyNow = false;
      var rawItems = cart.getCart();
      totalPrice = cart.getTotalPrice();
      items = rawItems.map(function (item) {
        return Object.assign({}, item, {
          subtotal: (item.price * item.quantity).toFixed(2),
        });
      });
    }

    this.setData({
      cartItems: items,
      totalPrice: totalPrice,
      totalPriceDisplay: totalPrice.toFixed(2),
    });

    var that = this;

    cloudData.resolveCartImages(items).then(function (resolved) {
      that.setData({ cartItems: resolved });
    }).catch(function () {});

    cloudData.getShippingRules().then(function (rules) {
      that.setData({ shippingRules: rules || [], shippingLoaded: true });
      that._recalcShipping();
    }).catch(function (err) {
      console.warn('[checkout] Failed to load shipping rules:', err);
      that.setData({ shippingLoaded: true });
      that._recalcShipping();
    });

    cloudData.getDefaultAddress().then(function (addr) {
      that.setData({ address: addr || null });
      that._recalcShipping();
    }).catch(function () {});
  },

  onUnload: function () {
    if (this._isBuyNow && !this._orderSubmitted) {
      getApp().globalData._buyNowItem = null;
    }
  },

  onShow: function () {
    var that = this;
    cloudData.getDefaultAddress().then(function (addr) {
      if (addr) {
        that.setData({ address: addr });
        that._recalcShipping();
      }
    }).catch(function () {});
  },

  onDeliveryMethodChange: function (e) {
    this.setData({ deliveryMethod: e.currentTarget.dataset.method });
    this._recalcShipping();
  },

  _recalcShipping: function () {
    var fee = 0;
    var zoneName = '';

    if (this.data.deliveryMethod === 'delivery') {
      var rules = this.data.shippingRules;
      var city = this.data.address ? this.data.address.city : '';
      fee = matchShippingFee(city, rules);

      var normalized = (city || '').trim().toLowerCase();
      for (var i = 0; i < rules.length; i++) {
        if (rules[i].isDefault) continue;
        if ((rules[i].zoneName || '').toLowerCase() === normalized) {
          zoneName = rules[i].zoneName;
          break;
        }
      }
      if (!zoneName) {
        for (var k = 0; k < rules.length; k++) {
          if (rules[k].isDefault) { zoneName = rules[k].zoneName; break; }
        }
      }
    }

    var grandTotal = this.data.totalPrice + fee;
    this.setData({
      shippingFee: fee,
      shippingFeeDisplay: fee.toFixed(2),
      grandTotal: grandTotal,
      grandTotalDisplay: grandTotal.toFixed(2),
      matchedZoneName: zoneName,
    });
  },

  onCopyPickupAddr: function () {
    wx.setClipboardData({
      data: '114/16 Orion Rd, Lane Cove West, NSW 2066',
      success: function () {
        wx.showToast({ title: '地址已复制', icon: 'success' });
      },
    });
  },

  onEditAddress: function () {
    wx.navigateTo({ url: '/pages/addresses/index' });
  },

  onItemQtyChange: function (e) {
    var index = e.currentTarget.dataset.index;
    var delta = e.currentTarget.dataset.delta;
    var items = this.data.cartItems.slice();
    var item = items[index];
    if (!item) return;

    var newQty = item.quantity + delta;
    if (newQty < 1) newQty = 1;

    item.quantity = newQty;
    item.subtotal = (item.price * newQty).toFixed(2);
    items[index] = item;

    this._recalcTotal(items);

    if (!this._isBuyNow) {
      cart.updateQuantity(item.cartItemId, newQty);
    }
  },

  onRemoveItem: function (e) {
    var index = e.currentTarget.dataset.index;
    var items = this.data.cartItems.slice();
    var removed = items.splice(index, 1)[0];

    this._recalcTotal(items);

    if (!this._isBuyNow && removed) {
      cart.removeFromCart(removed.cartItemId);
    }
  },

  _recalcTotal: function (items) {
    var totalPrice = 0;
    for (var i = 0; i < items.length; i++) {
      totalPrice += items[i].price * items[i].quantity;
    }
    var grandTotal = totalPrice + this.data.shippingFee;
    this.setData({
      cartItems: items,
      totalPrice: totalPrice,
      totalPriceDisplay: totalPrice.toFixed(2),
      grandTotal: grandTotal,
      grandTotalDisplay: grandTotal.toFixed(2),
    });
  },

  onRemarkInput: function (e) {
    this.setData({ remark: e.detail.value });
  },

  onSubmitOrder: function () {
    var that = this;
    if (that.data.submitting) return;

    var isPickup = that.data.deliveryMethod === 'pickup';

    if (!that.data.address || !that.data.address.name) {
      wx.showToast({ title: isPickup ? '请先添加提货人信息' : '请先添加收货地址', icon: 'none' });
      return;
    }
    if (!that.data.address.phone) {
      wx.showToast({ title: '请填写联系电话', icon: 'none' });
      return;
    }
    if (that.data.cartItems.length === 0) {
      wx.showToast({ title: '购物车为空', icon: 'none' });
      return;
    }

    that.setData({ submitting: true });

    var pickupContact = isPickup ? {
      name: that.data.address.name,
      phone: that.data.address.phone,
    } : null;

    var orderData = {
      items: that.data.cartItems.map(function (item) {
        var variantLabel = '';
        if (item.variantLabel) {
          variantLabel = item.variantLabel;
        } else if (item.variant) {
          variantLabel = item.variant.name || '';
        }
        return {
          productId: item._id || '',
          productNumId: item.id,
          name: item.name,
          image: cloudData.toFileId(item.image),
          variant: variantLabel,
          variantPath: item.variantPath || null,
          price: item.price,
          quantity: item.quantity,
        };
      }),
      address: that.data.deliveryMethod === 'delivery' ? that.data.address : null,
      pickupContact: pickupContact,
      shippingFee: that.data.shippingFee,
      deliveryMethod: that.data.deliveryMethod,
      remark: that.data.remark,
    };

    cloudData.createOrder(orderData).then(function (result) {
      that._orderSubmitted = true;
      if (that._isBuyNow) {
        getApp().globalData._buyNowItem = null;
      } else {
        cart.clearCart();
        if (typeof that.getTabBar === 'function' && that.getTabBar()) {
          that.getTabBar().updateCartBadge();
        }
      }
      that.setData({ submitting: false });
      wx.redirectTo({
        url: '/pages/payment/index?orderId=' + result._id + '&orderNo=' + result.orderNo,
      });
    }).catch(function (err) {
      console.error('[checkout] createOrder failed:', err);
      that.setData({ submitting: false });
      wx.showToast({ title: err.message || '订单创建失败', icon: 'none' });
    });
  },
});
