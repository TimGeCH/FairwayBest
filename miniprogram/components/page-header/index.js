Component({
  properties: {
    title: { type: String, value: '' },
  },
  methods: {
    onBack: function () {
      wx.navigateBack({ delta: 1 });
    },
  },
});
