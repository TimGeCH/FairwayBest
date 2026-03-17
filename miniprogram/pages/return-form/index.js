var cloudData = require('../../utils/cloud-data');

Page({
  data: {
    returnType: 'refund',
    reason: '',
    description: '',
    reasons: cloudData.returnReasons,
  },

  onTypeSelect: function (e) {
    this.setData({ returnType: e.currentTarget.dataset.type });
  },

  onReasonChange: function (e) {
    var idx = e.detail.value;
    this.setData({ reason: this.data.reasons[idx] });
  },

  onDescInput: function (e) {
    this.setData({ description: e.detail.value });
  },

  onUpload: function () {
    wx.chooseImage({
      count: 3,
      success: function () {
        wx.showToast({ title: '图片已选择', icon: 'none' });
      },
    });
  },

  onSubmit: function () {
    if (!this.data.reason) {
      wx.showToast({ title: '请选择申请原因', icon: 'none' });
      return;
    }
    wx.showToast({ title: '申请已提交', icon: 'success' });
    setTimeout(function () {
      wx.navigateTo({ url: '/pages/orders/index?tab=returns' });
    }, 1000);
  },
});
