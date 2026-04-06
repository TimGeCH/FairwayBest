var cloudData = require('../../utils/cloud-data');

var AU_STATES = ['NSW', 'VIC', 'QLD', 'SA', 'WA', 'TAS', 'NT', 'ACT'];

Page({
  data: {
    isEdit: false,
    editId: null,
    saving: false,
    stateList: AU_STATES,
    statePickerIndex: -1,
    formData: {
      name: '',
      phone: '',
      streetAddress: '',
      city: '',
      state: '',
      postcode: '',
      isDefault: false,
    },
  },

  onLoad: function (options) {
    if (options && options.data) {
      try {
        var address = JSON.parse(decodeURIComponent(options.data));
        var stateVal = address.state || address.province || '';
        var stateIdx = AU_STATES.indexOf(stateVal);

        this.setData({
          isEdit: true,
          editId: address._id || null,
          statePickerIndex: stateIdx >= 0 ? stateIdx : -1,
          formData: {
            name: address.name || '',
            phone: address.phone || '',
            streetAddress: address.streetAddress || address.detail || '',
            city: address.city || '',
            state: stateVal,
            postcode: address.postcode || address.district || '',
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

  onStatePick: function (e) {
    var idx = Number(e.detail.value);
    this.setData({
      statePickerIndex: idx,
      'formData.state': AU_STATES[idx],
    });
  },

  onSwitchChange: function (e) {
    this.setData({ 'formData.isDefault': e.detail.value });
  },

  onSave: function () {
    var d = this.data.formData;
    if (!d.name) {
      wx.showToast({ title: 'Please enter name', icon: 'none' });
      return;
    }
    if (!d.phone) {
      wx.showToast({ title: 'Please enter phone', icon: 'none' });
      return;
    }
    if (!d.streetAddress) {
      wx.showToast({ title: 'Please enter street address', icon: 'none' });
      return;
    }
    if (!d.city) {
      wx.showToast({ title: 'Please enter suburb/city', icon: 'none' });
      return;
    }
    if (!d.state) {
      wx.showToast({ title: 'Please select state', icon: 'none' });
      return;
    }
    if (!d.postcode) {
      wx.showToast({ title: 'Please enter postcode', icon: 'none' });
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
