Page({
  data: {
    rating: 5,
    reviewText: '',
  },

  onStarTap: function (e) {
    this.setData({ rating: e.currentTarget.dataset.star });
  },

  onReviewInput: function (e) {
    this.setData({ reviewText: e.detail.value });
  },

  onSubmit: function () {
    wx.showToast({ title: '评价已提交', icon: 'success' });
    setTimeout(function () {
      wx.navigateTo({ url: '/pages/orders/index?tab=all' });
    }, 1000);
  },
});
