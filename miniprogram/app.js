var cartUtil = require('./utils/cart');

App({
  onLaunch() {
    if (!wx.cloud) {
      console.error('[app] 请使用 2.2.3+ 基础库以使用云能力');
      return;
    }

    wx.cloud.init({
      env: 'cloud1-7gvi1afj818dcc63',
      traceUser: true,
    });

    _initLogin(this);
  },

  globalData: {
    cart: [],
    openid: null,
    userProfile: null,
    _loginCallbacks: [],
  },

  onLoginReady: function (cb) {
    if (this.globalData.openid) {
      cb(this.globalData.userProfile);
    } else {
      this.globalData._loginCallbacks.push(cb);
    }
  },
});

function _initLogin(app) {
  console.log('[login] calling login CF...');
  wx.cloud.callFunction({ name: 'login' })
    .then(function (res) {
      var result = res.result;
      console.log('[login] CF result:', JSON.stringify(result));

      if (!result || !result.success) {
        var errMsg = (result && result.error) || 'unknown error';
        console.error('[login] CF returned failure:', errMsg);
        wx.showToast({ title: '登录失败: ' + errMsg.slice(0, 20), icon: 'none', duration: 3000 });
        return;
      }

      app.globalData.openid = result.openid;
      app.globalData.userProfile = result.profile || null;

      console.log('[login] ok — openid:', result.openid,
        '| isNewUser:', result.isNewUser,
        '| nickname:', result.profile && result.profile.nickname);

      cartUtil.loadCartFromCloud().then(function () {
        console.log('[login] cart restored from cloud, items:', app.globalData.cart.length);
      });

      var cbs = app.globalData._loginCallbacks.splice(0);
      cbs.forEach(function (cb) { cb(result.profile); });
    })
    .catch(function (err) {
      var msg = (err && (err.errMsg || err.message)) || String(err);
      console.error('[login] callFunction error:', msg);
      wx.showToast({ title: '登录异常: ' + msg.slice(0, 20), icon: 'none', duration: 3000 });
    });
}
