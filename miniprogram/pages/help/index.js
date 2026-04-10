var cloudData = require('../../utils/cloud-data');

Page({
  data: {
    faqs: [],
    openFaqId: null,
    wechatId: '',
    phone: '',
    loading: true,
  },

  onLoad: function () {
    var that = this;
    cloudData.getSiteConfig().then(function (config) {
      that.setData({
        faqs: config.faqs,
        wechatId: config.wechatId,
        phone: config.phone,
        loading: false,
      });
    }).catch(function () {
      that.setData({
        faqs: cloudData.faqs,
        loading: false,
      });
    });
  },

  onToggleFaq: function (e) {
    var id = e.currentTarget.dataset.id;
    this.setData({ openFaqId: this.data.openFaqId === id ? null : id });
  },

  onOnlineService: function () {
    var wechatId = this.data.wechatId;
    if (wechatId) {
      wx.setClipboardData({
        data: wechatId,
        success: function () {
          wx.showToast({ title: '微信号已复制', icon: 'success' });
        },
      });
    } else {
      wx.showToast({ title: '暂无在线客服', icon: 'none' });
    }
  },

  onCallService: function () {
    var phone = this.data.phone;
    if (phone) {
      wx.makePhoneCall({ phoneNumber: phone });
    } else {
      wx.showToast({ title: '暂无客服电话', icon: 'none' });
    }
  },
});
