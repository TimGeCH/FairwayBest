Page({
  onConfirm: function () {
    wx.showToast({ title: '已确认收货', icon: 'success' });
    setTimeout(function () {
      wx.navigateTo({ url: '/pages/orders/index?tab=pending_review' });
    }, 1000);
  },

  onCancel: function () {
    wx.navigateBack();
  },
});
