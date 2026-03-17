var cloudData = require('../../utils/cloud-data');

Page({
  data: {
    addresses: [],
  },

  onLoad: function () {
    // TODO: fetch user addresses from cloud when address system is ready
    this.setData({ addresses: cloudData.mockAddresses.slice() });
  },

  onShow: function () {
    this.setData({ addresses: cloudData.mockAddresses.slice() });
  },

  onSetDefault: function (e) {
    var id = e.currentTarget.dataset.id;
    var list = this.data.addresses.map(function (a) {
      return Object.assign({}, a, { isDefault: a.id === id });
    });
    this.setData({ addresses: list });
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
        if (res.confirm) {
          var list = that.data.addresses.filter(function (a) { return a.id !== id; });
          that.setData({ addresses: list });
          wx.showToast({ title: '已删除', icon: 'none' });
        }
      },
    });
  },

  onAdd: function () {
    wx.navigateTo({ url: '/pages/address-form/index' });
  },
});
