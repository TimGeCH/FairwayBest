Page({
  data: {
    menuItems: [
      { id: 'favorites', label: '我的收藏', iconPath: '/assets/icons/heart.svg', url: '/pages/favorites/index' },
      { id: 'address', label: '收货地址', iconPath: '/assets/icons/map-pin.svg', url: '/pages/addresses/index' },
      { id: 'payment', label: '支付方式', iconPath: '/assets/icons/credit-card.svg', url: '' },
      { id: 'help', label: '帮助与客服', iconPath: '/assets/icons/help-circle.svg', url: '/pages/help/index' },
      { id: 'settings', label: '设置', iconPath: '/assets/icons/settings.svg', url: '' },
    ],
  },

  onShow: function () {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 3 });
    }
  },

  onViewAllOrders: function () {
    wx.navigateTo({ url: '/pages/orders/index?tab=all' });
  },

  onOrderTab: function (e) {
    var tab = e.currentTarget.dataset.tab;
    wx.navigateTo({ url: '/pages/orders/index?tab=' + tab });
  },

  onMenuItemTap: function (e) {
    var url = e.currentTarget.dataset.url;
    if (url) {
      wx.navigateTo({ url: url });
    } else {
      wx.showToast({ title: '功能开发中', icon: 'none', duration: 1500 });
    }
  },

  onOpenAdmin: function () {
    wx.showModal({
      title: '管理后台',
      content: '请在浏览器中打开 http://localhost:5173 访问 Web 管理后台',
      showCancel: false,
      confirmText: '知道了',
    });
  },

  onLogout: function () {
    wx.showModal({
      title: '提示',
      content: '确定要退出登录吗？',
      confirmText: '确定',
      cancelText: '取消',
      success: function (res) {
        if (res.confirm) {
          wx.showToast({ title: '已退出登录', icon: 'success', duration: 1500 });
        }
      },
    });
  },
});
