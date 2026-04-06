var cloudData = require('../../utils/cloud-data');

var AU_STATES = ['NSW', 'VIC', 'QLD', 'SA', 'WA', 'TAS', 'NT', 'ACT'];

var STATE_CITIES = {
  NSW: [
    'Sydney', 'Newcastle', 'Wollongong', 'Central Coast', 'Coffs Harbour',
    'Wagga Wagga', 'Albury', 'Port Macquarie', 'Tamworth', 'Orange',
    'Dubbo', 'Bathurst', 'Lismore', 'Maitland', 'Armidale',
    'Broken Hill', 'Griffith', 'Queanbeyan', 'Campbelltown', 'Penrith',
    'Parramatta', 'Blacktown', 'Liverpool', 'Hurstville', 'Bankstown',
    'Chatswood', 'Hornsby', 'Manly', 'Bondi', 'Randwick',
  ],
  VIC: [
    'Melbourne', 'Geelong', 'Ballarat', 'Bendigo', 'Shepparton',
    'Mildura', 'Warrnambool', 'Wodonga', 'Traralgon', 'Wangaratta',
    'Horsham', 'Sale', 'Bairnsdale', 'Swan Hill', 'Echuca',
    'Melton', 'Sunbury', 'Frankston', 'Dandenong', 'Box Hill',
    'Ringwood', 'Werribee', 'Cranbourne', 'Pakenham', 'Caroline Springs',
  ],
  QLD: [
    'Brisbane', 'Gold Coast', 'Sunshine Coast', 'Townsville', 'Cairns',
    'Toowoomba', 'Mackay', 'Rockhampton', 'Bundaberg', 'Hervey Bay',
    'Gladstone', 'Mount Isa', 'Redland City', 'Logan City', 'Ipswich',
    'Caloundra', 'Noosa', 'Maroochydore', 'Palm Beach', 'Surfers Paradise',
  ],
  SA: [
    'Adelaide', 'Mount Gambier', 'Whyalla', 'Murray Bridge', 'Port Augusta',
    'Port Lincoln', 'Port Pirie', 'Victor Harbor', 'Gawler', 'Salisbury',
    'Elizabeth', 'Morphett Vale', 'Modbury', 'Marion', 'Unley',
  ],
  WA: [
    'Perth', 'Bunbury', 'Geraldton', 'Kalgoorlie', 'Albany',
    'Karratha', 'Broome', 'Mandurah', 'Rockingham', 'Armadale',
    'Joondalup', 'Fremantle', 'Midland', 'Cannington', 'Morley',
  ],
  TAS: [
    'Hobart', 'Launceston', 'Devonport', 'Burnie', 'Kingston',
    'Ulverstone', 'Wynyard', 'George Town', 'Smithton', 'Queenstown',
  ],
  NT: [
    'Darwin', 'Alice Springs', 'Palmerston', 'Katherine', 'Nhulunbuy',
    'Tennant Creek', 'Jabiru', 'Humpty Doo', 'Howard Springs',
  ],
  ACT: [
    'Canberra', 'Belconnen', 'Woden Valley', 'Tuggeranong', 'Gungahlin',
    'Weston Creek', 'Molonglo Valley', 'Queanbeyan East',
  ],
};

function getCitiesForState(state) {
  var cities = STATE_CITIES[state] || [];
  return cities.concat(['其他 / Other']);
}

Page({
  data: {
    isEdit: false,
    editId: null,
    saving: false,
    stateList: AU_STATES,
    statePickerIndex: -1,
    cityList: [],
    cityPickerIndex: -1,
    isCustomCity: false,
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
        var cityVal = address.city || '';

        var cities = stateVal ? getCitiesForState(stateVal) : [];
        var cityIdx = cities.indexOf(cityVal);
        var isCustom = false;
        if (cityVal && cityIdx === -1) {
          isCustom = true;
          cityIdx = cities.length - 1;
        }

        this.setData({
          isEdit: true,
          editId: address._id || null,
          statePickerIndex: stateIdx >= 0 ? stateIdx : -1,
          cityList: cities,
          cityPickerIndex: cityIdx >= 0 ? cityIdx : -1,
          isCustomCity: isCustom,
          formData: {
            name: address.name || '',
            phone: address.phone || '',
            streetAddress: address.streetAddress || address.detail || '',
            city: cityVal,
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
    var state = AU_STATES[idx];
    var cities = getCitiesForState(state);
    this.setData({
      statePickerIndex: idx,
      'formData.state': state,
      cityList: cities,
      cityPickerIndex: -1,
      isCustomCity: false,
      'formData.city': '',
    });
  },

  onCityPick: function (e) {
    var idx = Number(e.detail.value);
    var cities = this.data.cityList;
    var picked = cities[idx];

    if (picked === '其他 / Other') {
      this.setData({
        cityPickerIndex: idx,
        isCustomCity: true,
        'formData.city': '',
      });
    } else {
      this.setData({
        cityPickerIndex: idx,
        isCustomCity: false,
        'formData.city': picked,
      });
    }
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
