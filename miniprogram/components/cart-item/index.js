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
      this._resolveSrc(val || '');
    },
  },

  lifetimes: {
    attached: function () {
      this._retryCount = 0;
      this._resolveSrc(this.data.item.image || '');
    },
  },

  methods: {
    _resolveSrc: function (src) {
      var that = this;
      if (!src) {
        that.setData({ _displaySrc: '' });
        return;
      }
      if (src.indexOf('cloud://') === 0) {
        wx.cloud.getTempFileURL({
          fileList: [src],
          success: function (res) {
            var url = (res.fileList && res.fileList[0] && res.fileList[0].tempFileURL) || src;
            that.setData({ _displaySrc: url });
          },
          fail: function () {
            that.setData({ _displaySrc: src });
          },
        });
      } else {
        that.setData({ _displaySrc: src });
      }
    },

    onImgError: function () {
      var that = this;
      if (that._retryCount >= 3) return;
      that._retryCount++;
      var count = that._retryCount;
      var src = that.data.item.image;
      if (!src) return;
      setTimeout(function () {
        if (src.indexOf('cloud://') === 0) {
          that._resolveSrc(src);
          return;
        }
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
