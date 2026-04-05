var app = getApp();

Page({
  data: {
    status: 'loading',
    token: '',
    userNickname: '',
    confirming: false,
    errorMsg: '',
  },

  onLoad: function (options) {
    var token = options.token || decodeURIComponent(options.scene || '') || '';
    if (!token) {
      this.setData({ status: 'invalid' });
      return;
    }
    this.setData({ token: token });
    this._checkUserAndToken(token);
  },

  _checkUserAndToken: function (token) {
    var self = this;
    var userInfo = app.globalData.userInfo;
    var nickname = (userInfo && userInfo.nickname) || '';

    self.setData({
      status: 'ready',
      userNickname: nickname,
    });
  },

  onConfirm: function () {
    var self = this;
    if (self.data.confirming) return;
    self.setData({ confirming: true });

    wx.cloud.callFunction({
      name: 'orderApi',
      data: {
        action: 'scanLoginConfirm',
        data: { token: self.data.token },
      },
    }).then(function (res) {
      var result = res.result;
      if (result && result.success) {
        self.setData({ status: 'confirmed', confirming: false });
        wx.showToast({ title: '登录成功', icon: 'success' });
        setTimeout(function () {
          wx.navigateBack({ delta: 1, fail: function () { /* ignore */ } });
        }, 2000);
      } else {
        var errMsg = (result && result.errMsg) || '确认失败';
        if (errMsg === 'NOT_ADMIN') {
          self.setData({ status: 'not_admin', confirming: false });
        } else {
          self.setData({ status: 'error', errorMsg: errMsg, confirming: false });
        }
      }
    }).catch(function (err) {
      console.error('[scan-login] confirm error:', err);
      self.setData({ status: 'error', errorMsg: '网络错误', confirming: false });
    });
  },

  onCancel: function () {
    wx.navigateBack({ delta: 1, fail: function () { /* ignore */ } });
  },
});
