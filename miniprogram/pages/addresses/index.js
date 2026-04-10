var cloudData = require('../../utils/cloud-data');

Page({
  data: {
    addresses: [],
    loading: true,
  },

  onLoad: function () {
    this._loadAddresses();
  },

  onShow: function () {
    // Refresh after returning from address-form
    this._loadAddresses();
  },

  _loadAddresses: function () {
    var app = getApp();
    if (app.globalData._isLoggedOut) {
      this.setData({ addresses: [], loading: false });
      return;
    }
    var that = this;
    that.setData({ loading: true });
    cloudData.getAddresses().then(function (list) {
      that.setData({ addresses: list, loading: false });
    }).catch(function () {
      that.setData({ loading: false });
    });
  },

  onSetDefault: function (e) {
    var id = e.currentTarget.dataset.id;
    var that = this;
    // Optimistic UI update
    var list = that.data.addresses.map(function (a) {
      return Object.assign({}, a, { isDefault: a._id === id });
    });
    that.setData({ addresses: list });
    cloudData.setDefaultAddress(id).catch(function () {
      wx.showToast({ title: '设置失败，请重试', icon: 'none' });
      that._loadAddresses();
    });
  },

  onEdit: function (e) {
    var idx = e.currentTarget.dataset.index;
    var address = this.data.addresses[idx];
    wx.navigateTo({
      url: '/pages/address-form/index?data=' + encodeURIComponent(JSON.stringify(address)),
    });
  },

  onDelete: function (e) {
    var id = e.currentTarget.dataset.id;
    var that = this;
    wx.showModal({
      title: '提示',
      content: '确定删除该地址？',
      success: function (res) {
        if (!res.confirm) return;
        cloudData.deleteAddress(id).then(function () {
          var list = that.data.addresses.filter(function (a) { return a._id !== id; });
          that.setData({ addresses: list });
          wx.showToast({ title: '已删除', icon: 'none' });
        }).catch(function () {
          wx.showToast({ title: '删除失败，请重试', icon: 'none' });
        });
      },
    });
  },

  onAdd: function () {
    wx.navigateTo({ url: '/pages/address-form/index' });
  },
});
