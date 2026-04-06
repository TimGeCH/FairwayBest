Component({
  properties: {
    item: {
      type: Object,
      value: {}
    }
  },

  data: {
    _displaySrc: '',
  },

  observers: {
    'item.image': function (val) {
      this._retryCount = 0;
      this.setData({ _displaySrc: val || '' });
    },
  },

  lifetimes: {
    attached: function () {
      this._retryCount = 0;
      this.setData({ _displaySrc: this.data.item.image || '' });
    },
  },

  methods: {
    onImgError: function () {
      var that = this;
      if (that._retryCount >= 3) return;
      that._retryCount++;
      var count = that._retryCount;
      var src = that.data.item.image;
      if (!src) return;
      setTimeout(function () {
        var sep = src.indexOf('?') === -1 ? '?' : '&';
        that.setData({ _displaySrc: src + sep + '_retry=' + count + '_' + Date.now() });
      }, count * 1500);
    },

    onQuantityChange(e) {
      this.triggerEvent('quantitychange', {
        cartItemId: this.data.item.cartItemId,
        quantity: e.detail.quantity
      })
    },

    onRemove() {
      this.triggerEvent('remove', {
        cartItemId: this.data.item.cartItemId
      })
    }
  }
})
