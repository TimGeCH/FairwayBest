/**
 * Cloud database access layer - replaces mock-data.js
 *
 * READ operations: direct database queries (fast, no cloud function overhead)
 * WRITE operations: via productApi cloud function (admin privileges, validation)
 */

var _db = null;
var _productCache = null;

function _getDb() {
  if (!_db) {
    _db = wx.cloud.database();
  }
  return _db;
}

function _callProductApi(action, data) {
  return wx.cloud.callFunction({
    name: 'productApi',
    data: { action: action, data: data },
  }).then(function (res) {
    var result = res.result;
    if (!result.success) {
      throw new Error(result.errMsg || 'Cloud function error');
    }
    return result.data;
  });
}

function _invalidateCache() {
  _productCache = null;
}

function _fetchAll(collectionName) {
  var db = _getDb();
  return db.collection(collectionName).count().then(function (res) {
    var total = res.total;
    if (total === 0) return [];
    var batchSize = 20;
    var tasks = [];
    for (var i = 0; i < total; i += batchSize) {
      tasks.push(db.collection(collectionName).skip(i).limit(batchSize).get());
    }
    return Promise.all(tasks).then(function (results) {
      var all = [];
      for (var j = 0; j < results.length; j++) {
        all = all.concat(results[j].data);
      }
      return all;
    });
  }).catch(function (err) {
    console.warn('[cloud-data] Collection "' + collectionName + '" not available:', err.errCode || err.message);
    return [];
  });
}

// ── READ (direct database) ──────────────────────────────────────

function getAllProducts(forceRefresh) {
  if (_productCache && !forceRefresh) {
    return Promise.resolve(_productCache);
  }
  return _fetchAll('products').then(function (list) {
    _productCache = list;
    return list;
  });
}

function getCarouselProducts() {
  return getAllProducts().then(function (products) {
    return products.filter(function (p) { return p.inCarousel; });
  });
}

function getProductsByFilter(filterKey) {
  return getAllProducts().then(function (products) {
    return products.filter(function (p) { return p[filterKey]; });
  });
}

function getProductsByCategory(categoryValue) {
  return getAllProducts().then(function (products) {
    return products.filter(function (p) { return p.category === categoryValue; });
  });
}

function getProductById(id) {
  return getAllProducts().then(function (products) {
    var numId = Number(id);
    return products.find(function (p) {
      return p.id === numId || p.id === id || p._id === id;
    }) || null;
  });
}

// ── WRITE (via cloud function) ──────────────────────────────────

function createProduct(data) {
  return _callProductApi('create', data).then(function (result) {
    _invalidateCache();
    return result;
  });
}

function updateProduct(data) {
  return _callProductApi('update', data).then(function (result) {
    _invalidateCache();
    return result;
  });
}

function deleteProduct(_id) {
  return _callProductApi('delete', { _id: _id }).then(function (result) {
    _invalidateCache();
    return result;
  });
}

function listProducts(params) {
  return _callProductApi('list', params);
}

// Static fallback data for collections not yet in the database

var announcements = [
  '满1000元免运费',
  '新品上市：探索最新装备',
  '加入会员享受专属福利',
];

var specialCategories = [
  { id: 'new', name: '新品上市', filterKey: 'isNew' },
  { id: 'hot', name: '热门推荐', filterKey: 'isHot' },
  { id: 'featured', name: '精选商品', filterKey: 'isFeatured' },
];

var categories = [
  { id: 'clubs', name: '球杆', value: '球杆' },
  { id: 'apparel', name: '服饰', value: '服饰' },
  { id: 'accessories', name: '配件', value: '配件' },
  { id: 'custom', name: '定制', value: '定制' },
  { id: 'services', name: '服务', value: '服务' },
];

var userOrders = [];

var mockAddresses = [];

var faqs = [
  { id: 1, question: '如何查询订单状态？', answer: '您可以在"我的"页面点击"全部订单"，在订单列表中查看每个订单的实时状态。发货后也可以点击"查看物流"获取详细配送信息。' },
  { id: 2, question: '支持哪些支付方式？', answer: '我们目前支持微信支付（人民币结算）和线下转账（澳币结算）。在结算页面您可以自由选择支付币种。' },
  { id: 3, question: '退换货政策是什么？', answer: '商品在不影响二次销售的情况下，支持7天无理由退换货。定制类商品（如球杆定制服务）除质量问题外不支持退换。' },
  { id: 4, question: '发货需要多长时间？', answer: '现货商品通常在支付成功后48小时内发货。预售或定制商品请参考商品详情页的预计发货时间。' },
  { id: 5, question: '如何联系人工客服？', answer: '您可以点击页面下方的"在线客服"按钮，或拨打我们的客服热线。工作时间为周一至周日 9:00-22:00。' },
];

var logisticsTimeline = [];

var returnReasons = [
  '七天无理由退换',
  '商品质量问题',
  '商品与描述不符',
  '发错货/漏发',
  '其他原因',
];

var mockAddress = {
  name: '张三',
  phone: '138****1234',
  province: '广东省',
  city: '深圳市',
  district: '南山区',
  detail: '科技园南路XX号',
};

module.exports = {
  // Read (direct database)
  getAllProducts: getAllProducts,
  getCarouselProducts: getCarouselProducts,
  getProductsByFilter: getProductsByFilter,
  getProductsByCategory: getProductsByCategory,
  getProductById: getProductById,

  // Write (via cloud function)
  createProduct: createProduct,
  updateProduct: updateProduct,
  deleteProduct: deleteProduct,
  listProducts: listProducts,

  // Static fallback data
  announcements: announcements,
  specialCategories: specialCategories,
  categories: categories,
  userOrders: userOrders,
  mockAddresses: mockAddresses,
  faqs: faqs,
  logisticsTimeline: logisticsTimeline,
  returnReasons: returnReasons,
  mockAddress: mockAddress,
};
