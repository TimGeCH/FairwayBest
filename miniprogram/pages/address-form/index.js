Page({
  data: {
    isEdit: false,
    formData: {
      name: '',
      phone: '',
      province: '',
      city: '',
      district: '',
      detail: '',
      isDefault: false,
    },
  },

  onLoad: function (options) {
    if (options && options.data) {
      try {
        var address = JSON.parse(decodeURIComponent(options.data));
        this.setData({ isEdit: true, formData: address });
      } catch (e) { /* ignore parse error */ }
    }
  },

  onInput: function (e) {
    var key = e.currentTarget.dataset.key;
    var val = e.detail.value;
    this.setData({ ['formData.' + key]: val });
  },

  onSwitchChange: function (e) {
    this.setData({ 'formData.isDefault': e.detail.value });
  },

  onSave: function () {
    var d = this.data.formData;
    if (!d.name || !d.phone || !d.province || !d.city || !d.district || !d.detail) {
      wx.showToast({ title: '请完善地址信息', icon: 'none' });
      return;
    }
    wx.showToast({ title: '保存成功', icon: 'success' });
    setTimeout(function () { wx.navigateBack(); }, 1000);
  },
});
