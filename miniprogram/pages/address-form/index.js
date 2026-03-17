var cloudData = require('../../utils/cloud-data');

Page({
  data: {
    isEdit: false,
    editId: null,
    saving: false,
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
        this.setData({
          isEdit: true,
          editId: address._id || null,
          formData: {
            name: address.name || '',
            phone: address.phone || '',
            province: address.province || '',
            city: address.city || '',
            district: address.district || '',
            detail: address.detail || '',
            isDefault: !!address.isDefault,
          },
        });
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
    if (this.data.saving) return;

    var that = this;
    that.setData({ saving: true });

    var savePromise;
    if (this.data.isEdit && this.data.editId) {
      savePromise = cloudData.updateAddress(this.data.editId, d);
    } else {
      savePromise = cloudData.addAddress(d);
    }

    // If this address is set as default, update all others
    if (d.isDefault && !this.data.isEdit) {
      savePromise = savePromise.then(function (res) {
        var newId = res && res._id;
        if (newId) return cloudData.setDefaultAddress(newId);
      });
    } else if (d.isDefault && this.data.editId) {
      savePromise = savePromise.then(function () {
        return cloudData.setDefaultAddress(that.data.editId);
      });
    }

    savePromise.then(function () {
      wx.showToast({ title: '保存成功', icon: 'success' });
      setTimeout(function () { wx.navigateBack(); }, 800);
    }).catch(function () {
      that.setData({ saving: false });
      wx.showToast({ title: '保存失败，请重试', icon: 'none' });
    });
  },
});
