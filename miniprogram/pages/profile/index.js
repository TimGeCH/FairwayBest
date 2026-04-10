var cloudData = require('../../utils/cloud-data');

Page({
  data: {
    nickname: '',
    avatarUrl: '',
    avatarInitial: 'U',
    editNickname: '',
    saving: false,
    loginReady: false,
    loading: true,
    beastEnergy: 0,
    pendingPaymentCount: 0,
    shippedCount: 0,
    completedCount: 0,
    menuItems: [
      { id: 'favorites', label: '我的收藏', iconPath: '/assets/icons/heart.svg', url: '/pages/favorites/index' },
      { id: 'address', label: '收货地址', iconPath: '/assets/icons/map-pin.svg', url: '/pages/addresses/index' },
      { id: 'help', label: '帮助与客服', iconPath: '/assets/icons/help-circle.svg', url: '/pages/help/index' },
    ],
  },

  _nicknameSaveTimer: null,

  onLoad: function () {
    var that = this;
    var app = getApp();
    app.onLoginReady(function (profile) {
      that._applyProfile(profile);
    });
    if (app.globalData.userProfile) {
      this._applyProfile(app.globalData.userProfile);
    }
  },

  onShow: function () {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 3 });
    }
    var app = getApp();
    if (app.globalData._isLoggedOut) {
      this._showLoggedOutState();
      return;
    }
    cloudData.getUserProfile().then(function (profile) {
      if (profile) this._applyProfile(profile);
    }.bind(this));
    this._loadOrderCounts();
    this._loadBeastEnergy();
  },

  onHide: function () {
    this._saveNicknameIfChanged();
  },

  onUnload: function () {
    this._saveNicknameIfChanged();
  },

  _applyProfile: function (profile) {
    if (!profile) return;
    var nickname = profile.nickname || '';
    var initial = nickname ? nickname.charAt(0).toUpperCase() : 'U';
    this.setData({
      nickname: nickname,
      avatarUrl: profile.avatarUrl || '',
      editNickname: nickname,
      avatarInitial: initial,
      loginReady: true,
      loading: false,
    });
  },

  // ── Avatar: tap to pick WeChat avatar ───────────────────────
  onChooseAvatar: function (e) {
    var tempFilePath = e.detail.avatarUrl;
    if (!tempFilePath) return;

    var that = this;
    var app = getApp();
    var openid = app.globalData.openid || 'unknown';
    var cloudPath = 'avatars/' + openid + '_' + Date.now() + '.jpg';

    that.setData({ avatarUrl: tempFilePath, saving: true });

    wx.cloud.uploadFile({
      cloudPath: cloudPath,
      filePath: tempFilePath,
      success: function (uploadRes) {
        cloudData.updateUserProfile({ avatarUrl: uploadRes.fileID }).then(function () {
          that.setData({ avatarUrl: uploadRes.fileID, saving: false });
          wx.showToast({ title: '头像已更新', icon: 'success' });
        });
      },
      fail: function () {
        that.setData({ saving: false });
        wx.showToast({ title: '头像上传失败', icon: 'none' });
      },
    });
  },

  // ── Nickname: type="nickname" surfaces WeChat real name on tap ──
  onNicknameChange: function (e) {
    var value = e.detail.value || '';
    this.setData({ editNickname: value });

    if (this._nicknameSaveTimer) clearTimeout(this._nicknameSaveTimer);
    var that = this;
    this._nicknameSaveTimer = setTimeout(function () {
      that._saveNicknameIfChanged();
    }, 1500);
  },

  onNicknameBlur: function () {
    this._saveNicknameIfChanged();
  },

  _saveNicknameIfChanged: function () {
    if (this._nicknameSaveTimer) {
      clearTimeout(this._nicknameSaveTimer);
      this._nicknameSaveTimer = null;
    }

    var name = (this.data.editNickname || '').trim();
    if (!name || name === this.data.nickname || this.data.saving) return;

    var that = this;
    that.setData({ saving: true });
    cloudData.updateUserProfile({ nickname: name }).then(function () {
      that.setData({
        nickname: name,
        avatarInitial: name.charAt(0).toUpperCase(),
        saving: false,
      });
      wx.showToast({ title: '昵称已保存', icon: 'success', duration: 1200 });
    }).catch(function () {
      that.setData({ saving: false });
      wx.showToast({ title: '保存失败', icon: 'none' });
    });
  },

  _loadBeastEnergy: function () {
    var that = this;
    cloudData.getMyPoints().then(function (points) {
      that.setData({ beastEnergy: points || 0 });
    });
  },

  _loadOrderCounts: function () {
    var that = this;
    cloudData.getOrders('all').then(function (list) {
      if (!Array.isArray(list)) return;
      var pending = 0;
      var shipped = 0;
      var completed = 0;
      list.forEach(function (o) {
        if (o.status === 'pending_payment') pending++;
        else if (o.status === 'shipped') shipped++;
        else if (o.status === 'completed') completed++;
      });
      that.setData({
        pendingPaymentCount: pending,
        shippedCount: shipped,
        completedCount: completed,
      });
    });
  },

  onCopyMemberCode: function () {
    var app = getApp();
    var openid = app.globalData.openid || '';
    if (!openid) {
      wx.showToast({ title: '请先登录', icon: 'none' });
      return;
    }
    wx.setClipboardData({
      data: openid,
      success: function () {
        wx.showToast({ title: '会员码已复制', icon: 'success' });
      },
    });
  },

  // ── Navigation ───────────────────────────────────────────────
  onViewAllOrders: function () {
    wx.navigateTo({ url: '/pages/orders/index?tab=all' });
  },

  onOrderTab: function (e) {
    wx.navigateTo({ url: '/pages/orders/index?tab=' + e.currentTarget.dataset.tab });
  },

  onMenuItemTap: function (e) {
    var url = e.currentTarget.dataset.url;
    if (url) {
      wx.navigateTo({ url: url });
    } else {
      wx.showToast({ title: '功能开发中', icon: 'none', duration: 1500 });
    }
  },

  _showLoggedOutState: function () {
    this.setData({
      nickname: '',
      avatarUrl: '',
      avatarInitial: 'U',
      editNickname: '',
      loginReady: false,
      loading: false,
      beastEnergy: 0,
      pendingPaymentCount: 0,
      shippedCount: 0,
      completedCount: 0,
    });
  },

  onLogout: function () {
    var that = this;
    wx.showModal({
      title: '提示',
      content: '确定要退出登录吗？',
      confirmText: '确定',
      cancelText: '取消',
      success: function (res) {
        if (!res.confirm) return;

        var app = getApp();
        app.logout();

        that._showLoggedOutState();

        if (typeof that.getTabBar === 'function' && that.getTabBar()) {
          that.getTabBar().updateCartBadge();
        }

        wx.showToast({ title: '已退出登录', icon: 'success', duration: 1500 });
      },
    });
  },

  onReLogin: function () {
    var that = this;
    that.setData({ loading: true });
    var app = getApp();
    app.reLogin(function (profile) {
      that._applyProfile(profile);
      that._loadOrderCounts();
      that._loadBeastEnergy();
    });
  },
});
