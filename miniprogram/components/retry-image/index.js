var cloudData = require('../../utils/cloud-data');

Component({
  options: {
    virtualHost: true,
    addGlobalClass: true,
    styleIsolation: 'apply-shared',
  },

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
      this._resolveSrc(val);
    },
  },

  lifetimes: {
    attached: function () {
      this._retryCount = 0;
      this._resolveSrc(this.data.src);
    },
  },

  methods: {
    _resolveSrc: function (src) {
      var that = this;
      if (!src) {
        that.setData({ displaySrc: '', failed: false });
        return;
      }
      var fileId = cloudData.toFileId(src);
      if (fileId && fileId.indexOf('cloud://') === 0) {
        wx.cloud.getTempFileURL({
          fileList: [fileId],
          success: function (res) {
            var url = (res.fileList && res.fileList[0] && res.fileList[0].tempFileURL) || src;
            that.setData({ displaySrc: url, failed: false });
          },
          fail: function () {
            that.setData({ displaySrc: src, failed: false });
          },
        });
      } else {
        that.setData({ displaySrc: src, failed: false });
      }
    },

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
        var fileId = cloudData.toFileId(src);
        if (fileId && fileId.indexOf('cloud://') === 0) {
          that._resolveSrc(fileId);
          return;
        }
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
