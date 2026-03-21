var cloudData = require('../../utils/cloud-data');

Page({
  data: {
    activeTab: 'all',
    tabs: [
      { id: 'all', label: '全部' },
      { id: 'pending_payment', label: '待付款' },
      { id: 'paid', label: '待发货' },
      { id: 'shipped', label: '待收货' },
      { id: 'received', label: '待评价' },
    ],
    orders: [],
    loading: true,
  },

  onLoad: function (options) {
    var tab = (options && options.tab) || 'all';
    this.setData({ activeTab: tab });
  },

  onShow: function () {
    this._loadOrders();
  },

  _loadOrders: function () {
    var that = this;
    that.setData({ loading: true });
    var status = that.data.activeTab;

    cloudData.getOrders(status).then(function (list) {
      var formatted = (list || []).map(function (order) {
        var items = Array.isArray(order.items) ? order.items : [];
        var totalCount = items.reduce(function (acc, cur) {
          return acc + (cur.quantity || 1);
        }, 0);
        var formattedItems = items.map(function (item) {
          return Object.assign({}, item, {
            priceDisplay: (item.price || 0).toFixed(2),
          });
        });
        var dateStr = '';
        if (order.createdAt) {
          var d = typeof order.createdAt === 'string'
            ? new Date(order.createdAt)
            : new Date(order.createdAt);
          if (!isNaN(d.getTime())) {
            dateStr = d.getFullYear() + '-' +
              String(d.getMonth() + 1).padStart(2, '0') + '-' +
              String(d.getDate()).padStart(2, '0');
          }
        }
        return Object.assign({}, order, {
          items: formattedItems,
          totalDisplay: (order.totalAmount || 0).toFixed(2),
          totalCount: totalCount,
          date: dateStr,
        });
      });
      that.setData({ orders: formatted, loading: false });
    }).catch(function () {
      that.setData({ loading: false });
    });
  },

  onTabTap: function (e) {
    var id = e.currentTarget.dataset.id;
    if (id === this.data.activeTab) return;
    this.setData({ activeTab: id });
    this._loadOrders();
  },

  onOrderTap: function (e) {
    var id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: '/pages/order-detail/index?id=' + id });
  },

  onCancelOrder: function (e) {
    var orderId = e.currentTarget.dataset.id;
    var that = this;
    wx.showModal({
      title: '取消订单',
      content: '确定要取消该订单吗？',
      success: function (res) {
        if (!res.confirm) return;
        cloudData.cancelOrder(orderId).then(function () {
          wx.showToast({ title: '订单已取消', icon: 'success' });
          that._loadOrders();
        }).catch(function (err) {
          wx.showToast({ title: err.message || '取消失败', icon: 'none' });
        });
      },
    });
  },

  onConfirmReceipt: function (e) {
    var orderId = e.currentTarget.dataset.id;
    var that = this;
    wx.showModal({
      title: '确认收货',
      content: '确认已收到商品？',
      success: function (res) {
        if (!res.confirm) return;
        cloudData.confirmReceipt(orderId).then(function () {
          wx.showToast({ title: '已确认收货', icon: 'success' });
          that._loadOrders();
        }).catch(function (err) {
          wx.showToast({ title: err.message || '操作失败', icon: 'none' });
        });
      },
    });
  },
});
