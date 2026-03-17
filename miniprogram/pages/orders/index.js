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
    loading: true,
  },

  onLoad: function (options) {
    var tab = (options && options.tab) || 'all';
    this.setData({ activeTab: tab });
    this._loadOrders(tab);
  },

  onShow: function () {
    this._loadOrders(this.data.activeTab);
  },

  _loadOrders: function (tab) {
    var that = this;
    that.setData({ loading: true });
    cloudData.getOrders().then(function (list) {
      var formatted = list.map(function (order) {
        var items = Array.isArray(order.items) ? order.items : [];
        var totalCount = items.reduce(function (acc, cur) { return acc + (cur.quantity || 1); }, 0);
        var total = order.total || 0;
        var formattedItems = items.map(function (item) {
          return Object.assign({}, item, { priceDisplay: (item.price || 0).toFixed(2) });
        });
        return Object.assign({}, order, {
          items: formattedItems,
          totalDisplay: total.toFixed(2),
          totalCount: totalCount,
        });
      });
      that.setData({ allOrders: formatted, loading: false });
      that.filterOrders(tab || that.data.activeTab);
    }).catch(function () {
      that.setData({ loading: false });
    });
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
