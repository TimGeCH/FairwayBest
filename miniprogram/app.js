var cartUtil = require('./utils/cart');
var cloudData = require('./utils/cloud-data');

// Enable share/forward on all pages by default.
// Pages with their own onShareAppMessage will override this.
(function () {
  var _Page = Page;
  Page = function (config) {
    if (!config.onShareAppMessage) {
      config.onShareAppMessage = function () {
        return {
          title: 'Fairway Beast 高尔夫精品',
          path: '/pages/home/index',
        };
      };
    }
    _Page(config);
  };
})();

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

    cloudData.preloadInit();

    var loggedOut = false;
    try { loggedOut = wx.getStorageSync('_loggedOut') === true; } catch (_) {}

    if (!loggedOut) {
      _initLogin(this);
    } else {
      this.globalData._isLoggedOut = true;
    }
  },

  globalData: {
    cart: [],
    openid: null,
    userProfile: null,
    _loginCallbacks: [],
    _isLoggedOut: false,
  },

  onLoginReady: function (cb) {
    if (this.globalData._isLoggedOut) return;
    if (this.globalData.openid) {
      cb(this.globalData.userProfile);
    } else {
      this.globalData._loginCallbacks.push(cb);
    }
  },

  logout: function () {
    this.globalData.openid = null;
    this.globalData.userProfile = null;
    this.globalData._isLoggedOut = true;
    this.globalData._loginCallbacks = [];
    cartUtil.resetForLogout();
    try { wx.setStorageSync('_loggedOut', true); } catch (_) {}
  },

  reLogin: function (cb) {
    this.globalData._isLoggedOut = false;
    try { wx.removeStorageSync('_loggedOut'); } catch (_) {}
    _initLogin(this);
    if (cb) this.onLoginReady(cb);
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
      app.globalData._isLoggedOut = false;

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
