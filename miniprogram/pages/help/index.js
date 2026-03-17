var cloudData = require('../../utils/cloud-data');

Page({
  data: {
    faqs: [],
    openFaqId: null,
  },

  onLoad: function () {
    this.setData({ faqs: cloudData.faqs });
  },

  onToggleFaq: function (e) {
    var id = e.currentTarget.dataset.id;
    this.setData({ openFaqId: this.data.openFaqId === id ? null : id });
  },

  onOnlineService: function () {
    wx.showToast({ title: '功能开发中', icon: 'none' });
  },

  onCallService: function () {
    wx.makePhoneCall({ phoneNumber: '4001234567' });
  },
});
