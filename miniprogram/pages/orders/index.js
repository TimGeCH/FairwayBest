var cloudData = require('../../utils/cloud-data');

Page({
  data: {
    activeTab: 'all',
    tabs: [
      { id: 'all', label: '全部' },
      { id: 'pending_payment', label: '待付款' },
      { id: 'pending_receipt', label: '待收货' },
      { id: 'pending_review', label: '待评价' },
      { id: 'returns', label: '退换/售后' },
    ],
    allOrders: [],
    filteredOrders: [],
  },

  onLoad: function (options) {
    var tab = (options && options.tab) || 'all';
    // TODO: fetch user orders from cloud when order system is ready
    var formatted = cloudData.userOrders.map(function (order) {
      var totalCount = order.items.reduce(function (acc, cur) { return acc + cur.quantity; }, 0);
      var items = order.items.map(function (item) {
        return Object.assign({}, item, { priceDisplay: item.price.toFixed(2) });
      });
      return Object.assign({}, order, {
        items: items,
        totalDisplay: order.total.toFixed(2),
        totalCount: totalCount,
      });
    });
    this.setData({ allOrders: formatted, activeTab: tab });
    this.filterOrders(tab);
  },

  onTabTap: function (e) {
    var id = e.currentTarget.dataset.id;
    this.setData({ activeTab: id });
    this.filterOrders(id);
  },

  filterOrders: function (tab) {
    var list = this.data.allOrders;
    if (tab !== 'all') {
      list = list.filter(function (o) { return o.status === tab; });
    }
    this.setData({ filteredOrders: list });
  },

  onCancelOrder: function () {
    wx.navigateTo({ url: '/pages/cancel-order/index' });
  },

  onPayNow: function () {
    wx.navigateTo({ url: '/pages/payment/index' });
  },

  onViewLogistics: function () {
    wx.navigateTo({ url: '/pages/logistics/index' });
  },

  onConfirmReceipt: function () {
    wx.navigateTo({ url: '/pages/confirm-receipt/index' });
  },

  onReturnForm: function () {
    wx.navigateTo({ url: '/pages/return-form/index' });
  },

  onReviewForm: function () {
    wx.navigateTo({ url: '/pages/review-form/index' });
  },
});
