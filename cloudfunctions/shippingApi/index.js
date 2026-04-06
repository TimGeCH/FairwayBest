const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const COLLECTION = 'shipping_rules';

const DEFAULT_ZONES = [
  {
    zoneName: 'Sydney / 悉尼',
    aliases: ['Sydney', '悉尼', 'SYDNEY', 'sydney', 'Sydny'],
    fee: 15,
    isDefault: false,
    sortOrder: 0,
  },
  {
    zoneName: 'Melbourne / 墨尔本',
    aliases: ['Melbourne', '墨尔本', 'MELBOURNE', 'melbourne', 'Melborne'],
    fee: 15,
    isDefault: false,
    sortOrder: 1,
  },
  {
    zoneName: 'Brisbane / 布里斯班',
    aliases: ['Brisbane', '布里斯班', 'BRISBANE', 'brisbane'],
    fee: 18,
    isDefault: false,
    sortOrder: 2,
  },
  {
    zoneName: 'Perth / 珀斯',
    aliases: ['Perth', '珀斯', 'PERTH', 'perth'],
    fee: 20,
    isDefault: false,
    sortOrder: 3,
  },
  {
    zoneName: 'Adelaide / 阿德莱德',
    aliases: ['Adelaide', '阿德莱德', 'ADELAIDE', 'adelaide'],
    fee: 18,
    isDefault: false,
    sortOrder: 4,
  },
  {
    zoneName: 'Canberra / 堪培拉',
    aliases: ['Canberra', '堪培拉', 'CANBERRA', 'canberra'],
    fee: 18,
    isDefault: false,
    sortOrder: 5,
  },
  {
    zoneName: 'Hobart / 霍巴特',
    aliases: ['Hobart', '霍巴特', 'HOBART', 'hobart'],
    fee: 22,
    isDefault: false,
    sortOrder: 6,
  },
  {
    zoneName: 'Darwin / 达尔文',
    aliases: ['Darwin', '达尔文', 'DARWIN', 'darwin'],
    fee: 25,
    isDefault: false,
    sortOrder: 7,
  },
  {
    zoneName: '偏远地区 / Remote Area',
    aliases: [],
    fee: 30,
    isDefault: true,
    sortOrder: 99,
  },
];

exports.main = async function (event) {
  var action = event.action;
  var data = event.data || {};

  try {
    switch (action) {
      case 'getRules':
        return await getRules();
      case 'addRule':
        return await addRule(data);
      case 'updateRule':
        return await updateRule(data);
      case 'deleteRule':
        return await deleteRule(data);
      case 'initDefaults':
        return await initDefaults();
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
    aliases: Array.isArray(data.aliases) ? data.aliases : [],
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
  if (data.aliases !== undefined) update.aliases = data.aliases;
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
