const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const COLLECTION = 'shipping_rules';

const AU_STATES = ['NSW', 'VIC', 'QLD', 'SA', 'WA', 'TAS', 'NT', 'ACT'];

const STATE_CITIES = {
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

var ALL_CITIES = [];
AU_STATES.forEach(function (s) {
  (STATE_CITIES[s] || []).forEach(function (c) {
    ALL_CITIES.push(c);
  });
});

const DEFAULT_ZONES = [
  { zoneName: 'Sydney', fee: 15, isDefault: false, sortOrder: 0 },
  { zoneName: 'Melbourne', fee: 15, isDefault: false, sortOrder: 1 },
  { zoneName: 'Brisbane', fee: 18, isDefault: false, sortOrder: 2 },
  { zoneName: 'Perth', fee: 20, isDefault: false, sortOrder: 3 },
  { zoneName: 'Adelaide', fee: 18, isDefault: false, sortOrder: 4 },
  { zoneName: 'Canberra', fee: 18, isDefault: false, sortOrder: 5 },
  { zoneName: 'Hobart', fee: 22, isDefault: false, sortOrder: 6 },
  { zoneName: 'Darwin', fee: 25, isDefault: false, sortOrder: 7 },
  { zoneName: '偏远地区 / Remote Area', fee: 30, isDefault: true, sortOrder: 99 },
];

exports.main = async function (event) {
  var action = event.action;
  var data = event.data || {};

  try {
    switch (action) {
      case 'getRules':
        return await getRules();
      case 'getStateCities':
        return { success: true, data: { states: AU_STATES, stateCities: STATE_CITIES } };
      case 'addRule':
        return await addRule(data);
      case 'updateRule':
        return await updateRule(data);
      case 'deleteRule':
        return await deleteRule(data);
      case 'initDefaults':
        return await initDefaults();
      case 'batchAdd':
        return await batchAdd(data);
      case 'deleteAll':
        return await deleteAll();
      default:
        return { success: false, errMsg: 'Unknown action: ' + action };
    }
  } catch (err) {
    console.error('[shippingApi] error:', err);
    return { success: false, errMsg: err.message || 'Internal error' };
  }
};

async function getRules() {
  var res = await db.collection(COLLECTION).orderBy('sortOrder', 'asc').limit(100).get();
  return { success: true, data: res.data || [] };
}

async function addRule(data) {
  if (!data.zoneName) {
    return { success: false, errMsg: 'zoneName is required' };
  }
  var doc = {
    zoneName: data.zoneName,
    fee: Number(data.fee) || 0,
    isDefault: !!data.isDefault,
    sortOrder: Number(data.sortOrder) || 0,
    createdAt: db.serverDate(),
  };
  var res = await db.collection(COLLECTION).add({ data: doc });
  return { success: true, data: { _id: res._id } };
}

async function updateRule(data) {
  if (!data._id) {
    return { success: false, errMsg: '_id is required' };
  }
  var update = {};
  if (data.zoneName !== undefined) update.zoneName = data.zoneName;
  if (data.fee !== undefined) update.fee = Number(data.fee) || 0;
  if (data.isDefault !== undefined) update.isDefault = !!data.isDefault;
  if (data.sortOrder !== undefined) update.sortOrder = Number(data.sortOrder) || 0;

  await db.collection(COLLECTION).doc(data._id).update({ data: update });
  return { success: true };
}

async function deleteRule(data) {
  if (!data._id) {
    return { success: false, errMsg: '_id is required' };
  }
  var doc = await db.collection(COLLECTION).doc(data._id).get();
  if (doc.data && doc.data.isDefault) {
    return { success: false, errMsg: 'Cannot delete the default remote area rule' };
  }
  await db.collection(COLLECTION).doc(data._id).remove();
  return { success: true };
}

async function initDefaults() {
  var existing = await db.collection(COLLECTION).count();
  if (existing.total > 0) {
    return { success: true, data: { message: 'Rules already exist, skipping init' } };
  }
  var tasks = DEFAULT_ZONES.map(function (zone) {
    return db.collection(COLLECTION).add({
      data: Object.assign({}, zone, { createdAt: db.serverDate() }),
    });
  });
  await Promise.all(tasks);
  return { success: true, data: { message: 'Initialized ' + DEFAULT_ZONES.length + ' default zones' } };
}

async function batchAdd(data) {
  var cities = Array.isArray(data.cities) ? data.cities : [];
  var fee = Number(data.fee) || 0;
  if (cities.length === 0) return { success: false, errMsg: 'No cities provided' };

  var existingRes = await db.collection(COLLECTION).limit(500).get();
  var existingNames = new Set((existingRes.data || []).map(function (r) { return r.zoneName.toLowerCase(); }));

  var toAdd = cities.filter(function (c) { return !existingNames.has(c.toLowerCase()); });
  var sortBase = (existingRes.data || []).length;

  var tasks = toAdd.map(function (city, idx) {
    return db.collection(COLLECTION).add({
      data: {
        zoneName: city,
        fee: fee,
        isDefault: false,
        sortOrder: sortBase + idx,
        createdAt: db.serverDate(),
      },
    });
  });
  await Promise.all(tasks);
  return { success: true, data: { added: toAdd.length, skipped: cities.length - toAdd.length } };
}

async function deleteAll() {
  var count = 0;
  async function removeBatch() {
    var res = await db.collection(COLLECTION).limit(20).get();
    if (!res.data || res.data.length === 0) return;
    for (var i = 0; i < res.data.length; i++) {
      await db.collection(COLLECTION).doc(res.data[i]._id).remove();
      count++;
    }
    if (res.data.length === 20) await removeBatch();
  }
  await removeBatch();
  return { success: true, data: { deleted: count } };
}
