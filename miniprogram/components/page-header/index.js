Component({
  properties: {
    title: { type: String, value: '' },
  },
  data: {
    statusBarHeight: 0,
  },
  lifetimes: {
    attached: function () {
      var sysInfo = wx.getSystemInfoSync();
      this.setData({ statusBarHeight: sysInfo.statusBarHeight || 20 });
    },
  },
  methods: {
    onBack: function () {
      wx.navigateBack({ delta: 1 });
    },
  },
});
