Component({
  options: {
    addGlobalClass: true,
    styleIsolation: 'apply-shared',
  },

  externalClasses: ['custom-class'],

  properties: {
    src: { type: String, value: '' },
    mode: { type: String, value: 'aspectFill' },
    lazyLoad: { type: Boolean, value: true },
    className: { type: String, value: '' },
    maxRetry: { type: Number, value: 3 },
  },

  data: {
    displaySrc: '',
    failed: false,
  },

  observers: {
    src: function (val) {
      this._retryCount = 0;
      this.setData({ displaySrc: val, failed: false });
    },
  },

  lifetimes: {
    attached: function () {
      this._retryCount = 0;
      this.setData({ displaySrc: this.data.src });
    },
  },

  methods: {
    onImgError: function () {
      var that = this;
      var max = that.data.maxRetry;
      if (that._retryCount >= max) {
        that.setData({ failed: true });
        return;
      }
      that._retryCount++;
      var delay = that._retryCount * 1500;
      setTimeout(function () {
        var src = that.data.src;
        if (!src) return;
        // Append or update a cache-bust param to force re-fetch
        var sep = src.indexOf('?') === -1 ? '?' : '&';
        var bustSrc = src + sep + '_retry=' + that._retryCount + '_' + Date.now();
        that.setData({ displaySrc: bustSrc, failed: false });
      }, delay);
    },

    onImgLoad: function () {
      this.setData({ failed: false });
    },
  },
});
