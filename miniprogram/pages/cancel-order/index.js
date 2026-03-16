Page({
  onConfirm: function () {
    wx.showToast({ title: '订单已取消', icon: 'success' });
    setTimeout(function () {
      wx.navigateTo({ url: '/pages/orders/index?tab=all' });
    }, 1000);
  },

  onBack: function () {
    wx.navigateBack();
  },
});
