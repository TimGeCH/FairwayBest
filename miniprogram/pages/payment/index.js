Page({
  onPay: function () {
    wx.showToast({ title: '支付成功', icon: 'success' });
    setTimeout(function () {
      wx.navigateTo({ url: '/pages/orders/index?tab=pending_receipt' });
    }, 1500);
  },
});
