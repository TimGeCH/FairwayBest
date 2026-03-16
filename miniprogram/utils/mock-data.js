/**
 * Mock data ported from Demo/src/data/mockData.ts
 * Will be replaced by cloud API calls when backend is ready
 */

const products = [
  { id: 1, name: 'Titleist Pro V1 Golf Balls', price: 380.00, category: '配件', image: 'https://justgolfstuff.ca/cdn/shop/articles/pexels-tyler-hendy-54123_1.jpg?v=1690501702&width=1200', description: 'The #1 ball on worldwide tours, offering exceptional distance and greenside control.', isNew: false, isHot: true, isFeatured: true, inCarousel: true, variants: [{ name: '1盒 (12个)', price: 380.00 }, { name: '2盒 (24个)', price: 740.00 }] },
  { id: 2, name: 'TaylorMade Stealth 2 Driver', price: 4500.00, category: '球杆', image: 'https://images.unsplash.com/photo-1592916314725-54d5d3953921?auto=format&fit=crop&q=80&w=400', description: 'New carbon face design for more distance and higher forgiveness.', isNew: true, isHot: true, isFeatured: false, inCarousel: true },
  { id: 3, name: 'Callaway Chrome Soft Golf Balls', price: 350.00, category: '配件', image: 'https://images.unsplash.com/photo-1587329310686-91414b8e3cb7?auto=format&fit=crop&q=80&w=400', description: 'Designed for players seeking ultimate soft feel and stable flight.', isNew: false, isHot: false, isFeatured: true, inCarousel: false },
  { id: 4, name: 'FootJoy Pro|SL Spikeless Shoes', price: 1280.00, category: '服饰', image: 'https://images.unsplash.com/photo-1595341888016-a392ef81b7de?auto=format&fit=crop&q=80&w=400', description: 'Tour-level spikeless performance, offering unmatched grip and comfort.', isNew: true, isHot: false, isFeatured: true, inCarousel: false, variants: [{ name: '40', price: 1280.00 }, { name: '41', price: 1280.00 }, { name: '42', price: 1280.00 }, { name: '43', price: 1280.00 }] },
  { id: 5, name: 'Scotty Cameron Phantom X Putter', price: 3200.00, category: '球杆', image: 'https://images.unsplash.com/photo-1535139262971-c51845709a48?auto=format&fit=crop&q=80&w=400', description: 'Precision milled for ultimate putting feel and stability.', isNew: false, isHot: true, isFeatured: false, inCarousel: true },
  { id: 6, name: 'Nike Dri-FIT Polo Shirt', price: 499.00, category: '服饰', image: 'https://images.unsplash.com/photo-1581655353564-df123a1eb820?auto=format&fit=crop&q=80&w=400', description: 'Classic breathable fabric to keep you dry and comfortable on the course.', isNew: false, isHot: true, isFeatured: true, inCarousel: false, variants: [{ name: 'S', price: 499.00 }, { name: 'M', price: 499.00 }, { name: 'L', price: 499.00 }, { name: 'XL', price: 520.00 }] },
  { id: 7, name: 'Custom Club Fitting Service', price: 800.00, category: '定制', image: 'https://images.unsplash.com/photo-1592916314725-54d5d3953921?auto=format&fit=crop&q=80&w=400', description: 'Professional technicians use advanced radar to tailor the best club parameters for you.', isNew: true, isHot: false, isFeatured: false, inCarousel: false },
  { id: 8, name: 'Indoor Simulator Package (10 Hrs)', price: 1500.00, category: '服务', image: 'https://images.unsplash.com/photo-1587329310686-91414b8e3cb7?auto=format&fit=crop&q=80&w=400', description: 'Top-tier indoor simulator experience, unaffected by weather.', isNew: false, isHot: false, isFeatured: true, inCarousel: false },
  { id: 9, name: 'Ping G430 MAX Driver', price: 4800.00, category: '球杆', image: 'https://images.unsplash.com/photo-1592916314725-54d5d3953921?auto=format&fit=crop&q=80&w=400', description: 'Ultimate forgiveness, extreme distance.', isNew: true, isHot: true, isFeatured: true, inCarousel: false },
  { id: 10, name: 'Mizuno Pro 241 Irons', price: 9800.00, category: '球杆', image: 'https://images.unsplash.com/photo-1535139262971-c51845709a48?auto=format&fit=crop&q=80&w=400', description: 'Pure forged feel, designed for low handicap players.', isNew: true, isHot: false, isFeatured: true, inCarousel: false },
  { id: 11, name: 'Titleist Vokey SM10 Wedge', price: 1450.00, category: '球杆', image: 'https://images.unsplash.com/photo-1587329310686-91414b8e3cb7?auto=format&fit=crop&q=80&w=400', description: 'Precise control, multiple bounce options.', isNew: true, isHot: true, isFeatured: false, inCarousel: false },
  { id: 12, name: 'Adidas Tour360 24 Shoes', price: 1599.00, category: '服饰', image: 'https://images.unsplash.com/photo-1595341888016-a392ef81b7de?auto=format&fit=crop&q=80&w=400', description: 'Classic evolved, providing all-around wrap and support.', isNew: true, isHot: true, isFeatured: true, inCarousel: false },
  { id: 13, name: 'Under Armour Sun Sleeves', price: 199.00, category: '配件', image: 'https://images.unsplash.com/photo-1581655353564-df123a1eb820?auto=format&fit=crop&q=80&w=400', description: 'UPF50+ protection, cooling touch.', isNew: false, isHot: true, isFeatured: false, inCarousel: false },
  { id: 14, name: 'Garmin Approach S70 Watch', price: 5880.00, category: '配件', image: 'https://images.unsplash.com/photo-1535139262971-c51845709a48?auto=format&fit=crop&q=80&w=400', description: 'Super bright AMOLED screen, 43000+ preloaded courses.', isNew: true, isHot: true, isFeatured: true, inCarousel: false },
  { id: 15, name: 'Bettinardi BB1 Putter', price: 3500.00, category: '球杆', image: 'https://images.unsplash.com/photo-1592916314725-54d5d3953921?auto=format&fit=crop&q=80&w=400', description: 'Handcrafted in the USA, classic blade shape.', isNew: false, isHot: false, isFeatured: true, inCarousel: false },
  { id: 16, name: 'Titleist Players Golf Bag', price: 2800.00, category: '配件', image: 'https://images.unsplash.com/photo-1587329310686-91414b8e3cb7?auto=format&fit=crop&q=80&w=400', description: 'Lightweight design, versatile storage.', isNew: true, isHot: false, isFeatured: true, inCarousel: false },
  { id: 17, name: 'Puma IGNITE Spikeless Shoes', price: 999.00, category: '服饰', image: 'https://images.unsplash.com/photo-1595341888016-a392ef81b7de?auto=format&fit=crop&q=80&w=400', description: 'Stylish look, comfortable cushioning.', isNew: false, isHot: true, isFeatured: false, inCarousel: false },
  { id: 18, name: 'Golf Swing Analysis Service', price: 500.00, category: '服务', image: 'https://images.unsplash.com/photo-1581655353564-df123a1eb820?auto=format&fit=crop&q=80&w=400', description: '1-on-1 video analysis with a pro coach.', isNew: true, isHot: false, isFeatured: true, inCarousel: false },
  { id: 19, name: 'TaylorMade TP5 Golf Balls', price: 390.00, category: '配件', image: 'https://images.unsplash.com/photo-1535139262971-c51845709a48?auto=format&fit=crop&q=80&w=400', description: '5-layer construction for comprehensive performance.', isNew: false, isHot: true, isFeatured: false, inCarousel: false },
  { id: 20, name: 'Callaway Paradym Ai Smoke Driver', price: 4900.00, category: '球杆', image: 'https://images.unsplash.com/photo-1592916314725-54d5d3953921?auto=format&fit=crop&q=80&w=400', description: 'Ai smart face, sweet spot everywhere.', isNew: true, isHot: true, isFeatured: true, inCarousel: false },
  { id: 21, name: 'J.Lindeberg Stretch Pants', price: 1290.00, category: '服饰', image: 'https://images.unsplash.com/photo-1587329310686-91414b8e3cb7?auto=format&fit=crop&q=80&w=400', description: '4-way stretch fabric, slim fit.', isNew: false, isHot: false, isFeatured: true, inCarousel: false },
  { id: 22, name: 'Club Grip Replacement Service', price: 100.00, category: '定制', image: 'https://images.unsplash.com/photo-1595341888016-a392ef81b7de?auto=format&fit=crop&q=80&w=400', description: 'Professional hand replacement, multiple grips available.', isNew: false, isHot: true, isFeatured: false, inCarousel: false },
  { id: 23, name: 'Bushnell Tour V6 Rangefinder', price: 2980.00, category: '配件', image: 'https://images.unsplash.com/photo-1581655353564-df123a1eb820?auto=format&fit=crop&q=80&w=400', description: 'Precise distance, with slope compensation.', isNew: true, isHot: true, isFeatured: true, inCarousel: false },
  { id: 24, name: 'Titleist Visor', price: 260.00, category: '服饰', image: 'https://images.unsplash.com/photo-1535139262971-c51845709a48?auto=format&fit=crop&q=80&w=400', description: 'Classic style, breathable and comfortable.', isNew: false, isHot: true, isFeatured: false, inCarousel: false },
];

const announcements = [
  '满1000元免运费',
  '新品上市：探索最新装备',
  '加入会员享受专属福利',
];

const specialCategories = [
  { id: 'new', name: '新品上市', filterKey: 'isNew' },
  { id: 'hot', name: '热门推荐', filterKey: 'isHot' },
  { id: 'featured', name: '精选商品', filterKey: 'isFeatured' },
];

const categories = [
  { id: 'clubs', name: '球杆', value: '球杆' },
  { id: 'apparel', name: '服饰', value: '服饰' },
  { id: 'accessories', name: '配件', value: '配件' },
  { id: 'custom', name: '定制', value: '定制' },
  { id: 'services', name: '服务', value: '服务' },
];

const orders = [
  { id: 'ORD-001', customer: 'Zhang San', date: '2023-10-25', total: 4880.00, status: '已发货' },
  { id: 'ORD-002', customer: 'Li Si', date: '2023-10-26', total: 1280.00, status: '处理中' },
  { id: 'ORD-003', customer: 'Wang Wu', date: '2023-10-27', total: 380.00, status: '待处理' },
];

var userOrders = [
  {
    id: 'ORD-20231025-01',
    date: '2023-10-25 14:30',
    status: 'pending_receipt',
    statusLabel: '卖家已发货',
    total: 4880.00,
    items: [
      { name: 'TaylorMade Stealth 2 Driver', price: 4500.00, quantity: 1, image: 'https://images.unsplash.com/photo-1592916314725-54d5d3953921?auto=format&fit=crop&q=80&w=400', variant: '9.0° Stiff' },
      { name: 'Titleist Pro V1 Golf Balls', price: 380.00, quantity: 1, image: 'https://justgolfstuff.ca/cdn/shop/articles/pexels-tyler-hendy-54123_1.jpg?v=1690501702&width=1200', variant: '1盒 (12个)' },
    ],
  },
  {
    id: 'ORD-20231020-02',
    date: '2023-10-20 09:15',
    status: 'pending_review',
    statusLabel: '交易成功',
    total: 1280.00,
    items: [
      { name: 'FootJoy Pro|SL Spikeless Shoes', price: 1280.00, quantity: 1, image: 'https://images.unsplash.com/photo-1595341888016-a392ef81b7de?auto=format&fit=crop&q=80&w=400', variant: '42码' },
    ],
  },
  {
    id: 'ORD-20231015-03',
    date: '2023-10-15 18:45',
    status: 'pending_payment',
    statusLabel: '等待买家付款',
    total: 499.00,
    items: [
      { name: 'Nike Dri-FIT Polo Shirt', price: 499.00, quantity: 1, image: 'https://images.unsplash.com/photo-1581655353564-df123a1eb820?auto=format&fit=crop&q=80&w=400', variant: 'L码 黑色' },
    ],
  },
];

var mockAddresses = [
  {
    id: 1,
    name: '张三',
    phone: '13800138000',
    province: '广东省',
    city: '深圳市',
    district: '南山区',
    detail: '粤海街道科技园高新南四道18号创维半导体设计大厦',
    isDefault: true,
  },
  {
    id: 2,
    name: '张三',
    phone: '13800138000',
    province: '北京市',
    city: '北京市',
    district: '朝阳区',
    detail: '建国路87号北京SKP购物中心',
    isDefault: false,
  },
];

var faqs = [
  { id: 1, question: '如何查询订单状态？', answer: '您可以在"我的"页面点击"全部订单"，在订单列表中查看每个订单的实时状态。发货后也可以点击"查看物流"获取详细配送信息。' },
  { id: 2, question: '支持哪些支付方式？', answer: '我们目前支持微信支付（人民币结算）和线下转账（澳币结算）。在结算页面您可以自由选择支付币种。' },
  { id: 3, question: '退换货政策是什么？', answer: '商品在不影响二次销售的情况下，支持7天无理由退换货。定制类商品（如球杆定制服务）除质量问题外不支持退换。' },
  { id: 4, question: '发货需要多长时间？', answer: '现货商品通常在支付成功后48小时内发货。预售或定制商品请参考商品详情页的预计发货时间。' },
  { id: 5, question: '如何联系人工客服？', answer: '您可以点击页面下方的"在线客服"按钮，或拨打我们的客服热线。工作时间为周一至周日 9:00-22:00。' },
];

var logisticsTimeline = [
  { time: '2023-10-26 14:30', title: '已签收', desc: '您的包裹已由物业代签收。', active: true },
  { time: '2023-10-26 09:15', title: '派送中', desc: '顺丰速运 派件员 正在为您派件。', active: false },
  { time: '2023-10-25 18:45', title: '运输中', desc: '快件已到达 深圳南山集散中心。', active: false },
  { time: '2023-10-25 10:20', title: '已揽收', desc: '顺丰速运 已收取快件。', active: false },
  { time: '2023-10-25 09:00', title: '已发货', desc: '包裹正在等待揽收。', active: false },
];

var returnReasons = [
  '七天无理由退换',
  '商品质量问题',
  '商品与描述不符',
  '发错货/漏发',
  '其他原因',
];

const mockAddress = {
  name: '张三',
  phone: '138****1234',
  province: '广东省',
  city: '深圳市',
  district: '南山区',
  detail: '科技园南路XX号',
};

function getProductById(id) {
  return products.find(function(p) { return p.id === Number(id); }) || null;
}

function getProductsByCategory(categoryValue) {
  return products.filter(function(p) { return p.category === categoryValue; });
}

function getProductsByFilter(filterKey) {
  return products.filter(function(p) { return p[filterKey]; });
}

function getCarouselProducts() {
  return products.filter(function(p) { return p.inCarousel; });
}

module.exports = {
  products: products,
  announcements: announcements,
  specialCategories: specialCategories,
  categories: categories,
  orders: orders,
  userOrders: userOrders,
  mockAddresses: mockAddresses,
  faqs: faqs,
  logisticsTimeline: logisticsTimeline,
  returnReasons: returnReasons,
  mockAddress: mockAddress,
  getProductById: getProductById,
  getProductsByCategory: getProductsByCategory,
  getProductsByFilter: getProductsByFilter,
  getCarouselProducts: getCarouselProducts,
};
