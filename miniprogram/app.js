App({
  onLaunch() {
    if (!wx.cloud) {
      console.error('请使用 2.2.3+ 基础库以使用云能力');
      return;
    }
    wx.cloud.init({
      env: 'cloud1-7gvi1afj818dcc63',
      traceUser: true,
    });

    this.globalData = {
      cart: [],
      userInfo: null,
    };
  },

  globalData: {
    cart: [],
    userInfo: null,
  },
});
