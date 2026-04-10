function checkPreOrder(labels) {
  if (!Array.isArray(labels)) return false;
  for (var i = 0; i < labels.length; i++) {
    if (typeof labels[i] === 'string' && labels[i].indexOf('预定') !== -1) return true;
  }
  return false;
}

Component({
  properties: {
    product: {
      type: Object,
      value: {}
    },
    cardStyle: {
      type: String,
      value: 'vertical'
    },
    actionType: {
      type: String,
      value: 'cart'
    }
  },

  data: {
    _displaySrc: '',
  },

  observers: {
    'product.image': function (val) {
      this._retryCount = 0;
      this.setData({ _displaySrc: val || '' });
    },
  },

  lifetimes: {
    attached: function () {
      this._retryCount = 0;
      this.setData({ _displaySrc: this.data.product.image || '' });
    },
  },

  methods: {
    onImgError: function () {
      var that = this;
      if (that._retryCount >= 3) return;
      that._retryCount++;
      var count = that._retryCount;
      var src = that.data.product.image;
      if (!src) return;
      setTimeout(function () {
        var sep = src.indexOf('?') === -1 ? '?' : '&';
        that.setData({ _displaySrc: src + sep + '_retry=' + count + '_' + Date.now() });
      }, count * 1500);
    },

    onTapCard() {
      this.triggerEvent('cardtap', { product: this.data.product })
    },

    onActionTap(e) {
      e.stopPropagation && e.stopPropagation()
      var product = this.data.product
      if (this.data.actionType === 'favorite') {
        this.triggerEvent('addfav', { product: product })
        return
      }
      var canPreOrder = checkPreOrder(product.labels)
      if (!canPreOrder && product.stock !== undefined && product.stock <= 0) {
        wx.showToast({ title: '该商品已售罄', icon: 'none' })
        return
      }
      this.triggerEvent('addcart', { product: product })
    }
  }
})
