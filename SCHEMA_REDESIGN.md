# Fairway Beast 产品数据库架构重设计文档

> 版本：v1.1 | 日期：2026-03-18  
> 背景：支持高尔夫组件产品（杆头/杆身/握把/接头等）既可独立销售，又可互为配件组合下单的复杂商品关系；支持组装服务费选项；支持后台高效批量上架与关联配置。

---

## 目录

1. [现状分析与问题](#1-现状分析与问题)
2. [产品分类体系设计](#2-产品分类体系设计)
3. [核心架构思路](#3-核心架构思路)
4. [数据库集合设计（完整 Schema）](#4-数据库集合设计完整-schema)
5. [商品关系模型详解](#5-商品关系模型详解)
6. [组装服务费设计](#6-组装服务费设计)
7. [购物车与订单结构升级](#7-购物车与订单结构升级)
8. [后台商品上架与关联配置流程](#8-后台商品上架与关联配置流程)
9. [数据迁移方案](#9-数据迁移方案)
10. [云函数 API 升级](#10-云函数-api-升级)
11. [小程序端改造要点](#11-小程序端改造要点)
12. [管理后台改造要点](#12-管理后台改造要点)
13. [索引与权限配置](#13-索引与权限配置)
14. [实施计划（分阶段）](#14-实施计划分阶段)

---

## 1. 现状分析与问题

### 1.1 当前 `products` 集合字段

```js
{
  _id, id, name, price, category,          // 基础信息
  image, images, detailImages,              // 图片
  description,                              // 描述（HTML）
  inCarousel, isNew, isHot, isFeatured,    // 展示标记
  variants: [{ name, price }],             // 简单规格（如尺寸/颜色）
  createdAt, updatedAt
}
```

### 1.2 现有架构的问题

| 问题 | 说明 |
|------|------|
| **无产品类型区分** | 杆头、杆身、握把都用相同字段，无法区分 |
| **无配件关系** | 杆身和杆头之间无任何关联数据 |
| **无兼容性信息** | 不知道哪根杆身适配哪个杆头 |
| **无组合下单支持** | 购物车只支持独立商品，无法附加配件 |
| **规格字段太简陋** | `variants` 仅存名称+价格，无法表达高尔夫特有规格（硬度、重量、长度等）|
| **无品牌字段** | 高尔夫配件品牌（Golf Pride、Titleist、Aldila 等）是关键信息 |
| **分类为扁平字符串** | `category: "配件"` 无法支持多级分类（如 握把 > 标准尺寸握把）|

---

## 2. 产品分类体系设计

基于 Golf Imports Australia 产品目录，设计两级分类体系：

```
一级分类（大类）        二级分类（小类）
─────────────────────────────────────────────────────
握把 Grips         → 标准握把 / 中号握把 / 大号握把 / 超小握把 / 推杆握把
杆身 Shafts        → 开球木杆身 / 球道木杆身 / 混合杆杆身 / 铁杆杆身 / 推杆杆身 / 挖起杆杆身
杆头 Heads         → 开球木杆头 / 球道木杆头 / 混合杆杆头 / 铁杆杆头 / 推杆杆头 / 挖起杆杆头
接头/适配器 Adaptors → （按品牌/型号）
耗材 Supplies      → 护套管 Ferrules / 加长件 Extensions / 缠绕带 Tape
工具 Tools         → 组装工具 / 拔杆机 / 扭力扳手
配件 Accessories   → 护套 Headcovers / 球 Balls / 其他
```

### 产品类型枚举（productType）

```
'grip'       - 握把
'shaft'      - 杆身
'head'       - 杆头
'adapter'    - 接头/适配器
'ferrule'    - 护套管
'extension'  - 加长件
'supply'     - 耗材（胶带、溶剂等）
'tool'       - 工具
'accessory'  - 其他配件
```

### 俱乐部类型枚举（clubType）

```
'driver'    - 开球木（1号木）
'fairway'   - 球道木（3/5号木）
'hybrid'    - 混合杆（小鸟腿）
'iron'      - 铁杆（4-9号 + P/A/S/G）
'wedge'     - 挖起杆（PW/AW/SW/LW/60°）
'putter'    - 推杆
'universal' - 通用（不限球杆类型）
```

---

## 3. 核心架构思路

### 3.1 设计原则：每件商品既是独立商品，也可成为他人的配件

```
┌──────────────────────────────────────────────────────────┐
│                     products 集合                         │
│                                                          │
│  [杆身A]  [杆头B]  [握把C]  [接头D]  [护套管E]             │
│     ↓        ↓       ↓       ↓        ↓                  │
│  各自都是独立可购买商品                                      │
│                                                          │
│  当用户查看 [杆身A] 时，系统展示可搭配的配件：               │
│    → 配件槽1: 杆头  → 查 productRelations → 找到 [杆头B]   │
│    → 配件槽2: 握把  → 查 productRelations → 找到 [握把C]   │
│    → 配件槽3: 接头  → 查 productRelations → 找到 [接头D]   │
│                                                          │
│  当用户查看 [杆头B] 时，同样可以查到 [杆身A] 作为可选配件     │
└──────────────────────────────────────────────────────────┘
```

### 3.2 三个核心新集合

| 集合 | 作用 |
|------|------|
| `products`（升级）| 增加 `productType`、`clubType`、`specs`、`brand`、`componentSlots` 等字段 |
| `productRelations`（新增）| 定义两个商品之间的双向兼容关系 |
| `categories`（升级）| 支持二级分类（增加 `parentId`、`productType`、`clubType` 字段）|

---

## 4. 数据库集合设计（完整 Schema）

### 4.1 `products` 集合（升级版）

```js
{
  // ── 系统字段 ──────────────────────────────────────
  _id: string,                    // 微信云数据库自动生成
  _openid: string,                // 创建者 openid（管理员）
  id: number,                     // 业务 ID（自增，用于 URL 传参，保持向后兼容）

  // ── 基础信息 ──────────────────────────────────────
  name: string,                   // 商品名称，如 "Aldila Rogue White 130 MSI Driver Shaft"
  brand: string,                  // 品牌，如 "Aldila", "Golf Pride", "Titleist"
  model: string,                  // 型号/系列，如 "Rogue White 130 MSI"
  sku: string,                    // SKU 编码（选填，库存管理用）

  // ── 分类信息 ──────────────────────────────────────
  categoryId: string,             // categories._id（一级分类）
  subCategoryId: string,          // categories._id（二级分类，可为空）
  productType: string,            // 产品类型枚举（见第2节）
  clubType: string,               // 球杆类型枚举（见第2节）

  // ── 价格 ──────────────────────────────────────────
  price: number,                  // 基础价格（元）
  compareAtPrice: number,         // 原价/划线价（选填，用于促销展示）

  // ── 产品规格（按 productType 填写不同字段）──────────
  specs: {
    // 【杆身 shaft 专用】
    flex: string,                 // 硬度: 'L' | 'A' | 'R' | 'S' | 'X' | 'XX'
    weight: number,               // 重量（克），如 55
    length: number,               // 长度（英寸），如 46
    torque: number,               // 扭矩（度），如 3.8
    kickPoint: string,            // 弯曲点: 'low' | 'mid' | 'high' | 'mid-high'
    tipDiameter: number,          // 尖端直径（mm），用于匹配接头/杆头
    buttDiameter: number,         // 握把端直径（mm），用于匹配握把

    // 【杆头 head 专用】
    loft: number,                 // 仰角（度），如 10.5
    handedness: string,           // 惯用手: 'right' | 'left'
    finish: string,               // 表面处理，如 'chrome' | 'black' | 'satin'
    hoseLDiameter: number,        // 杆颈内径（mm），用于匹配杆身/接头
    adjustable: boolean,          // 是否可调仰角

    // 【握把 grip 专用】
    size: string,                 // 尺寸: 'undersize' | 'standard' | 'midsize' | 'oversize'
    material: string,             // 材质: 'rubber' | 'cord' | 'synthetic' | 'leather'
    coreSize: number,             // 内径（英寸，0.580 或 0.600），用于匹配杆身

    // 【接头/适配器 adapter 专用】
    fitsBrand: string,            // 适配品牌，如 "Callaway", "TaylorMade"
    fitsModel: string,            // 适配型号
    tipSize: number,              // 杆身尖端直径要求（mm）

    // 【护套管 ferrule 专用】
    outerDiameter: number,        // 外径（mm）
    innerDiameter: number,        // 内径（mm）
    material: string,             // 'plastic' | 'carbon'

    // 【通用】
    color: string,                // 颜色
    notes: string,                // 备注（其他规格说明）
  },

  // ── 图片 ──────────────────────────────────────────
  image: string,                  // 主图 cloud:// fileID（兼容旧字段 = images[0]）
  images: string[],               // 主图列表 cloud:// fileIDs
  detailImages: string[],         // 详情图列表 cloud:// fileIDs

  // ── 详情 ──────────────────────────────────────────
  description: string,            // 商品描述（HTML 富文本）
  features: string[],             // 产品特点要点（字符串列表）

  // ── 展示标记 ──────────────────────────────────────
  inCarousel: boolean,            // 首页轮播
  isNew: boolean,                 // 新品标记
  isHot: boolean,                 // 热门标记
  isFeatured: boolean,            // 精选标记
  isActive: boolean,              // 是否上架（false = 下架，不展示给用户）

  // ── 规格变体（同一商品的多规格，如杆身的不同硬度）──
  variants: [
    {
      variantId: string,          // 唯一 ID（用于区分购物车中同商品不同规格）
      name: string,               // 规格名称，如 "Regular (R)" 或 "55g Stiff"
      price: number,              // 该规格的价格
      specs: {                    // 该规格特有的规格值（覆盖父级 specs）
        flex: string,
        weight: number,
        // ...其他需要覆盖的规格字段
      },
      stock: number,              // 库存（选填）
      sku: string,                // 该规格的 SKU（选填）
    }
  ],

  // ── 配件槽（定义此商品可搭配哪些类型的配件）─────────
  // 当用户查看此商品时，系统会显示可添加的配件类型
  componentSlots: [
    {
      slotKey: string,            // 槽标识，如 'head', 'grip', 'adapter', 'ferrule'
      label: string,              // 展示名称，如 '配杆头', '配握把', '配接头'
      required: boolean,          // 是否为完整套装所必需（仅提示用，不强制）
      allowedProductTypes: string[], // 允许的产品类型，如 ['head']
      allowedClubTypes: string[], // 允许的球杆类型，如 ['driver'] 或 ['universal']
      maxQuantity: number,        // 最多可选几个（默认 1）

      // ── 组装服务配置 ──────────────────────────────
      assemblyAvailable: boolean, // 此槽位是否提供商家组装服务
      assemblyFee: number,        // 组装费用（AUD），如 25.00
      assemblyLabel: string,      // 组装选项展示文字，如 '需要商家安装 (+$25)'
      assemblyDescription: string,// 组装服务说明，如 '包含上杆、测试、调整仰角'
    }
  ],

  // ── 系统字段 ──────────────────────────────────────
  sortOrder: number,              // 手动排序权重（越小越靠前）
  createdAt: Date,
  updatedAt: Date,
}
```

---

### 4.2 `productRelations` 集合（新增）

**核心集合——定义两个商品之间的双向兼容/搭配关系。**

```js
{
  _id: string,

  // 关系两端的商品（双向，A 和 B 没有主次之分）
  productIdA: string,             // products._id
  productIdB: string,             // products._id

  // 关系类型
  relationType: string,           // 见下方枚举

  // 槽位信息（从 A 的视角，B 占据哪个配件槽）
  // 反向查询时（从 B 的视角），系统自动推断
  slotKeyForA: string,            // A 中 B 所在的槽，如 B 是杆头，A 是杆身 → 'head'
  slotKeyForB: string,            // B 中 A 所在的槽，如 A 是杆身，B 是杆头 → 'shaft'

  // 关系质量
  compatibility: string,          // 兼容性: 'perfect' | 'good' | 'possible' | 'manual'
  notes: string,                  // 备注，如 "需要配合 0.335 尖端接头"

  // 管理信息
  createdAt: Date,
  updatedAt: Date,
}
```

**`relationType` 枚举：**

```
'shaft_head'     - 杆身与杆头的搭配关系
'shaft_grip'     - 杆身与握把的搭配关系
'shaft_adapter'  - 杆身与接头/适配器的搭配关系
'head_adapter'   - 杆头与接头/适配器的搭配关系
'shaft_ferrule'  - 杆身与护套管的搭配关系（铁杆）
'generic'        - 通用搭配关系
```

**示例数据：**

```js
// 示例1：杆身 A 与杆头 B 的关系
{
  productIdA: "shaft_aldila_rogue_id",
  productIdB: "head_titleist_ts2_id",
  relationType: "shaft_head",
  slotKeyForA: "head",        // 从 shaft 角度，配件槽 head
  slotKeyForB: "shaft",       // 从 head 角度，配件槽 shaft
  compatibility: "perfect",
  notes: "原厂搭配，0.335 尖端",
}

// 示例2：同样可以从杆头角度，把另一根杆身作为配件
{
  productIdA: "head_titleist_ts2_id",
  productIdB: "shaft_project_x_id",
  relationType: "shaft_head",
  slotKeyForA: "shaft",       // 从 head 角度，配件槽 shaft
  slotKeyForB: "head",        // 从 shaft 角度，配件槽 head
  compatibility: "good",
}
```

---

### 4.3 `categories` 集合（升级版）

```js
{
  _id: string,
  id: number,                     // 业务 ID（向后兼容）
  name: string,                   // 分类名称
  nameEn: string,                 // 英文名（选填，便于国际化）
  parentId: string | null,        // 父级分类 _id，null 表示一级分类
  level: number,                  // 层级：1 = 一级, 2 = 二级
  productType: string,            // 该分类对应的产品类型（选填，用于快速筛选）
  clubType: string,               // 该分类对应的球杆类型（选填）
  icon: string,                   // 分类图标（云存储 fileID）
  sortOrder: number,              // 排序权重
  isActive: boolean,
  createdAt: Date,
  updatedAt: Date,
}
```

**分类数据示例：**

```js
// 一级分类
{ id: 1, name: "握把", nameEn: "Grips",    parentId: null, level: 1, productType: "grip" }
{ id: 2, name: "杆身", nameEn: "Shafts",   parentId: null, level: 1, productType: "shaft" }
{ id: 3, name: "杆头", nameEn: "Heads",    parentId: null, level: 1, productType: "head" }
{ id: 4, name: "接头", nameEn: "Adaptors", parentId: null, level: 1, productType: "adapter" }
{ id: 5, name: "耗材", nameEn: "Supplies", parentId: null, level: 1 }
{ id: 6, name: "工具", nameEn: "Tools",    parentId: null, level: 1, productType: "tool" }
{ id: 7, name: "配件", nameEn: "Accessories", parentId: null, level: 1, productType: "accessory" }

// 二级分类（握把子类）
{ id: 101, name: "标准握把",   parentId: "id_of_grip", level: 2, productType: "grip", clubType: "universal" }
{ id: 102, name: "中号握把",   parentId: "id_of_grip", level: 2, productType: "grip" }
{ id: 103, name: "大号握把",   parentId: "id_of_grip", level: 2, productType: "grip" }
{ id: 104, name: "超小握把",   parentId: "id_of_grip", level: 2, productType: "grip" }
{ id: 105, name: "推杆握把",   parentId: "id_of_grip", level: 2, productType: "grip", clubType: "putter" }

// 二级分类（杆身子类）
{ id: 201, name: "开球木杆身", parentId: "id_of_shaft", level: 2, productType: "shaft", clubType: "driver" }
{ id: 202, name: "球道木杆身", parentId: "id_of_shaft", level: 2, productType: "shaft", clubType: "fairway" }
{ id: 203, name: "混合杆杆身", parentId: "id_of_shaft", level: 2, productType: "shaft", clubType: "hybrid" }
{ id: 204, name: "铁杆杆身",   parentId: "id_of_shaft", level: 2, productType: "shaft", clubType: "iron" }
{ id: 205, name: "推杆杆身",   parentId: "id_of_shaft", level: 2, productType: "shaft", clubType: "putter" }
{ id: 206, name: "挖起杆杆身", parentId: "id_of_shaft", level: 2, productType: "shaft", clubType: "wedge" }

// 二级分类（杆头子类）
{ id: 301, name: "开球木杆头", parentId: "id_of_head", level: 2, productType: "head", clubType: "driver" }
{ id: 302, name: "球道木杆头", parentId: "id_of_head", level: 2, productType: "head", clubType: "fairway" }
{ id: 303, name: "混合杆杆头", parentId: "id_of_head", level: 2, productType: "head", clubType: "hybrid" }
{ id: 304, name: "铁杆杆头",   parentId: "id_of_head", level: 2, productType: "head", clubType: "iron" }
{ id: 305, name: "推杆杆头",   parentId: "id_of_head", level: 2, productType: "head", clubType: "putter" }
{ id: 306, name: "挖起杆杆头", parentId: "id_of_head", level: 2, productType: "head", clubType: "wedge" }

// 二级分类（耗材子类）
{ id: 501, name: "护套管",   parentId: "id_of_supplies", level: 2, productType: "ferrule" }
{ id: 502, name: "加长件",   parentId: "id_of_supplies", level: 2, productType: "extension" }
{ id: 503, name: "缠绕带",   parentId: "id_of_supplies", level: 2, productType: "supply" }
{ id: 504, name: "安装溶剂", parentId: "id_of_supplies", level: 2, productType: "supply" }
```

---

### 4.4 `orders` 集合（升级版，支持配件组合）

```js
{
  _id: string,
  _openid: string,

  // 订单编号
  orderNo: string,                // 如 "FB20260318001"

  // 订单商品（支持商品+配件组合）
  items: [
    {
      // 主商品
      productId: string,          // products._id
      productNumId: number,       // products.id（向后兼容）
      name: string,
      brand: string,
      productType: string,
      image: string,              // cloud:// fileID 快照
      price: number,              // 下单时快照的价格
      quantity: number,
      variant: {                  // 选中的规格（可为 null）
        variantId: string,
        name: string,
        price: number,
      } | null,

      // 随此主商品一起下单的配件列表
      components: [
        {
          slotKey: string,        // 配件槽标识，如 'head', 'grip', 'adapter'
          slotLabel: string,      // 展示名称，如 '配杆头'
          productId: string,      // products._id
          productNumId: number,
          name: string,
          brand: string,
          productType: string,
          image: string,
          price: number,          // 下单时快照
          quantity: number,
          variant: {
            variantId: string,
            name: string,
            price: number,
          } | null,

          // ── 组装服务（下单时快照）──────────────────
          assemblySelected: boolean,
          assemblyFee: number,    // 快照组装费（AUD），0 = 未选择
          assemblyLabel: string,  // 快照组装说明
        }
      ],

      // 该行小计（含所有配件）
      lineTotal: number,
    }
  ],

  // 订单金额
  subtotal: number,               // 小计（不含运费）
  shippingFee: number,            // 运费
  discount: number,               // 优惠金额
  total: number,                  // 实付总额

  // 收货信息（快照，不引用 addresses._id）
  shippingAddress: {
    name: string,
    phone: string,
    province: string,
    city: string,
    district: string,
    detail: string,
  },

  // 订单状态
  status: string,                 // 见下方枚举

  // 物流信息
  logistics: {
    carrier: string,              // 快递公司
    trackingNo: string,           // 运单号
    timeline: [
      { time: Date, description: string }
    ],
  },

  // 备注
  customerNote: string,           // 用户备注
  adminNote: string,              // 管理员备注

  // 时间戳
  createdAt: Date,
  paidAt: Date | null,
  shippedAt: Date | null,
  completedAt: Date | null,
  cancelledAt: Date | null,
  updatedAt: Date,
}
```

**`status` 枚举：**

```
'pending_payment'   - 待付款
'paid'              - 已付款/待发货
'shipped'           - 已发货/待收货
'completed'         - 已完成
'cancelled'         - 已取消
'refunding'         - 退款中
'refunded'          - 已退款
```

---

### 4.5 其余集合（保持不变）

| 集合 | 变动 | 说明 |
|------|------|------|
| `announcements` | 无变动 | 保持原字段 |
| `addresses` | 无变动 | 保持原字段 |
| `favorites` | 小幅升级 | 增加 `productType`、`brand` 字段，便于收藏列表展示 |
| `faqs` | 无变动 | |
| `siteConfig` | 无变动 | |
| `users` | 无变动 | |

---

## 5. 商品关系模型详解

### 5.1 查询逻辑：获取某商品的可选配件

```js
// 云函数中：获取杆身 shaftId 的所有可搭配配件
async function getCompatibleComponents(shaftId) {
  const db = cloud.database();
  const _ = db.command;

  // 查询所有与此商品相关的关系（A 或 B 端都可以是此商品）
  const relationsRes = await db.collection('productRelations')
    .where(
      _.or([
        { productIdA: shaftId },
        { productIdB: shaftId }
      ])
    )
    .get();

  const relations = relationsRes.data;

  // 根据当前商品所处的端（A 或 B），找出对方商品 ID
  const componentMap = {};  // slotKey → [productId]

  for (const rel of relations) {
    let componentId, slotKey;
    if (rel.productIdA === shaftId) {
      componentId = rel.productIdB;
      slotKey = rel.slotKeyForA;   // 从 A（当前商品）视角，B 在哪个槽
    } else {
      componentId = rel.productIdA;
      slotKey = rel.slotKeyForB;   // 从 B（当前商品）视角，A 在哪个槽
    }
    if (!componentMap[slotKey]) componentMap[slotKey] = [];
    componentMap[slotKey].push(componentId);
  }

  // 批量获取配件商品信息
  const result = {};
  for (const [slotKey, ids] of Object.entries(componentMap)) {
    const productsRes = await db.collection('products')
      .where({ _id: _.in(ids), isActive: true })
      .get();
    result[slotKey] = productsRes.data;
  }

  return result;
  // 返回格式: { head: [...], grip: [...], adapter: [...] }
}
```

### 5.2 配件槽配置示例

**开球木杆身的 `componentSlots`：**

```js
componentSlots: [
  {
    slotKey: 'head',
    label: '配杆头（开球木）',
    required: false,
    allowedProductTypes: ['head'],
    allowedClubTypes: ['driver'],
    maxQuantity: 1,
    assemblyAvailable: true,
    assemblyFee: 30,
    assemblyLabel: '需要商家安装杆头 (+$30)',
    assemblyDescription: '包含杆头上杆、环氧胶粘合、固化检测',
  },
  {
    slotKey: 'grip',
    label: '配握把',
    required: false,
    allowedProductTypes: ['grip'],
    allowedClubTypes: ['driver', 'universal'],
    maxQuantity: 1,
    assemblyAvailable: true,
    assemblyFee: 10,
    assemblyLabel: '需要商家安装握把 (+$10)',
    assemblyDescription: '包含旧握把拆除（如有）、缠绕带、安装、固化',
  },
  {
    slotKey: 'adapter',
    label: '配接头/适配器',
    required: false,
    allowedProductTypes: ['adapter'],
    allowedClubTypes: ['driver', 'universal'],
    maxQuantity: 1,
    assemblyAvailable: false,  // 接头自行安装，不提供安装服务
    assemblyFee: 0,
    assemblyLabel: '',
    assemblyDescription: '',
  },
]
```

**开球木杆头的 `componentSlots`：**

```js
componentSlots: [
  {
    slotKey: 'shaft',
    label: '配杆身',
    required: false,
    allowedProductTypes: ['shaft'],
    allowedClubTypes: ['driver'],
    maxQuantity: 1,
    assemblyAvailable: true,
    assemblyFee: 30,
    assemblyLabel: '需要商家安装杆身 (+$30)',
    assemblyDescription: '包含杆身上杆、环氧胶粘合、固化检测',
  },
  {
    slotKey: 'adapter',
    label: '配接头',
    required: false,
    allowedProductTypes: ['adapter'],
    allowedClubTypes: ['driver', 'universal'],
    maxQuantity: 1,
    assemblyAvailable: false,
    assemblyFee: 0,
    assemblyLabel: '',
    assemblyDescription: '',
  },
]
```

**握把的 `componentSlots`：**

```js
componentSlots: []   // 握把通常不需要额外配件
// 但它会出现在 shaft、head 的配件槽中
```

> **注意**：组装费在 `componentSlots` 而非 `productRelations` 上配置。原因是同一根杆身无论配什么杆头，安装费用都是固定的（取决于工序，而非具体产品对）。如有特殊定价需求，可在 `productRelations.assemblyFeeOverride` 中覆盖。

### 5.3 关系方向性说明

`productRelations` 是**双向关系**，通过 `slotKeyForA` 和 `slotKeyForB` 说明双方各自的角色：

```
productIdA = shaft_X
productIdB = head_Y
relationType = 'shaft_head'
slotKeyForA = 'head'      ← 从 shaft_X 的视角：head_Y 放入 'head' 槽
slotKeyForB = 'shaft'     ← 从 head_Y 的视角：shaft_X 放入 'shaft' 槽
```

**这意味着：**
- 用户查看 `shaft_X` → 系统找到 `head_Y` 作为可选 "杆头" 配件
- 用户查看 `head_Y` → 系统找到 `shaft_X` 作为可选 "杆身" 配件
- **一条记录，双向生效**

---

## 6. 组装服务费设计

### 6.1 设计思路

```
用户选择配件 A（如杆身）
  └─ 下拉展示可搭配的配件（如杆头列表）
       └─ 用户选中某个杆头
            └─ 出现 "组装服务" 勾选框
                 ├─ 未勾选：仅购买零件，自行安装
                 └─ 勾选：商家负责安装，额外收取 $30 AUD
```

**组装费的定价逻辑**：组装费取决于**安装工序**（不同的槽位），而非具体哪两个产品搭配。因此配置在 `componentSlots.assemblyFee` 上，实现最简化的维护：

| 组装工序 | 费用示例 |
|---------|---------|
| 杆头上杆（杆身 + 杆头） | $30 AUD |
| 握把安装 | $10 AUD |
| 铁杆组装（一套 7-8 根） | $60 AUD |
| 接头安装（用户自行） | $0（不提供） |

### 6.2 `productRelations` 增加覆盖字段（可选）

如果特定商品组合有**不同于槽位默认值**的组装费，可在关系上覆盖：

```js
// productRelations 集合增加可选字段
{
  // ...原有字段...
  assemblyFeeOverride: number | null,  // null = 使用 componentSlots 默认值，数字 = 覆盖
  assemblyAvailableOverride: boolean | null, // null = 使用默认值
}
```

### 6.3 前端 UI 交互设计

```
┌─────────────────────────────────────────────────────┐
│  Aldila Rogue 130 MSI 开球木杆身   $1,200           │
├─────────────────────────────────────────────────────┤
│  配件选择                                            │
│                                                      │
│  🏌 配杆头                               [更换 ▼]  │
│     ✅ Titleist TSR3 开球木杆头  $2,800             │
│        ┌─────────────────────────────────────────┐  │
│        │  🔧 商家安装服务                          │  │
│        │  由专业技师完成杆身上杆、环氧胶粘合       │  │
│        │  ☐  需要商家安装  (+$30)                 │  │
│        └─────────────────────────────────────────┘  │
│                                                      │
│  🤝 配握把                               [选择 ▼]  │
│     未选择                                           │
│        ── 点击"选择"展开兼容握把列表 ──              │
│                                                      │
│  📎 配接头/适配器                        [选择 ▼]  │
│     未选择（接头不提供安装服务）                      │
├─────────────────────────────────────────────────────┤
│  小计：                                              │
│    杆身              $1,200                          │
│    + 杆头            $2,800                          │
│    + 安装服务         $208（≈$30 AUD）               │
│                                   合计 $4,208        │
│                              [加入购物车]             │
└─────────────────────────────────────────────────────┘
```

### 6.4 组装服务在 `siteConfig` 中的全局配置

在 `siteConfig` 集合中增加一条组装服务的全局说明文档，供前端展示：

```js
// siteConfig 集合中新增
{
  key: 'assemblyService',
  value: {
    enabled: true,
    description: '所有组装服务均由经验丰富的专业技师完成，提供 30 天安装质量保证。',
    turnaroundDays: 3,            // 组装周期（工作日）
    contactNote: '如需了解更多，请联系我们：sales@fairwaybest.com',
  }
}
```

---

## 7. 购物车与订单结构升级

### 7.1 购物车数据结构（客户端 globalData）

```js
// miniprogram/utils/cart.js 中的购物车项结构升级
{
  cartItemId: string,             // 唯一标识（同商品+规格+配件+组装选项才相同）
  
  // 主商品
  productId: string,              // _id
  productNumId: number,           // id
  name: string,
  brand: string,
  productType: string,
  image: string,
  price: number,
  quantity: number,
  variant: { variantId, name, price } | null,

  // 选择的配件（含组装服务）
  components: [
    {
      slotKey: string,            // 如 'head'
      slotLabel: string,          // 如 '配杆头'
      productId: string,
      productNumId: number,
      name: string,
      brand: string,
      productType: string,
      image: string,
      price: number,
      quantity: number,
      variant: { variantId, name, price } | null,

      // ── 组装服务 ──────────────────────────────────
      assemblySelected: boolean,  // 用户是否选择了组装服务
      assemblyFee: number,        // 组装费金额（0 = 未选择或不提供）
      assemblyLabel: string,      // 组装服务说明文字（用于展示）
    }
  ],

  // 小计（含配件 + 全部组装费）
  lineTotal: number,
}
```

### 7.2 cartItemId 生成规则

组装选项（`assemblySelected`）也计入 ID，避免同商品+不同组装选择被合并：

```js
// 确保相同商品+规格+配件+组装选择才被视为同一购物车项
function generateCartItemId(product, variant, components) {
  const variantKey = variant ? variant.variantId : 'no-variant';
  const componentKey = components
    .map(c => {
      const assemblyKey = c.assemblySelected ? 'asm' : 'no-asm';
      return `${c.slotKey}:${c.productId}:${c.variant?.variantId || 'nv'}:${assemblyKey}`;
    })
    .sort()
    .join('|');
  return `${product._id}_${variantKey}_${componentKey}`;
}
```

### 7.3 lineTotal 计算规则

```js
function calcLineTotal(cartItem) {
  const mainPrice = (cartItem.variant?.price ?? cartItem.price) * cartItem.quantity;
  const componentTotal = cartItem.components.reduce((sum, comp) => {
    const compPrice = (comp.variant?.price ?? comp.price) * comp.quantity;
    const asmFee = comp.assemblySelected ? comp.assemblyFee : 0;
    return sum + compPrice + asmFee;
  }, 0);
  return mainPrice + componentTotal;
}
```

---

## 8. 后台商品上架与关联配置流程

这是本文档新增的关键章节，解决**如何高效地在后台上架商品并配置配件关系**的问题。

---

### 8.1 上架流程总览

```
第一步：上架商品本体         第二步：配置配件槽         第三步：建立关联关系
─────────────────────       ─────────────────────       ─────────────────────
填写名称、品牌、价格    →    勾选此商品可接受       →    搜索并绑定具体的
填写规格（硬度/仰角等）      哪些类型的配件               兼容商品
设置图片、分类                设置每个槽的组装费           一键双向生效
```

---

### 8.2 商品表单设计（分步骤）

后台 `ProductForm.tsx` 改为**4步向导（Step Wizard）**，降低录入复杂度：

```
Step 1 基本信息          Step 2 规格参数          Step 3 配件槽配置        Step 4 关联商品
────────────────         ────────────────         ────────────────         ────────────────
商品名称（必填）           根据产品类型             勾选可接受的槽位          搜索已有商品
品牌（必填）               动态展示字段：           □ 配杆头                  绑定兼容关系
型号                       杆身类：                    组装费: $__             可批量操作
SKU                          硬度 [ R ▼]            □ 配握把
产品类型 [杆身 ▼]           重量 [  ]g                  组装费: $__
球杆类型 [开球木 ▼]          长度 [  ]"             □ 配接头（不提供安装）
分类 [杆身 > 开球木 ▼]       扭矩 [  ]°
基础价格 $                   弯曲点 [低 ▼]
划线价 $
是否上架 ○
```

---

### 8.3 Step 3：配件槽配置 UI（核心）

配件槽配置是**结构化的勾选表单**，每个槽位独立展开：

```
配件槽配置
─────────────────────────────────────────────────────────────────
  ☑ 配杆头
     允许类型：[杆头]    允许球杆类型：[开球木]
     最多选择：[1] 个
     ─────────────────────────────────────────────────────────
     🔧 组装服务
     ☑ 提供组装服务
     组装费：[  30  ] AUD
     组装说明文字：[需要商家安装杆头 (+$30)    ]
     服务描述：    [包含杆头上杆、环氧胶粘合、固化检测]

  ☑ 配握把
     允许类型：[握把]    允许球杆类型：[通用]
     最多选择：[1] 个
     ─────────────────────────────────────────────────────────
     🔧 组装服务
     ☑ 提供组装服务
     组装费：[  10  ] AUD
     组装说明文字：[需要商家安装握把 (+$10)    ]

  ☐ 配接头/适配器
     （展开后可配置，默认不提供组装）

  ☐ 配护套管 Ferrule
     （仅铁杆/楔形杆常用）

─────────────────────────────────────────────────────────────────
  [+ 新增自定义配件槽]
```

**产品类型预设模板**（减少重复操作）：

| 产品类型 | 系统预设配件槽 |
|---------|--------------|
| 杆身（开球木/球道木/混合杆）| 配杆头 + 配握把 + 配接头 |
| 杆身（铁杆/挖起杆）| 配杆头 + 配握把 + 配护套管 |
| 杆身（推杆）| 配杆头 + 配握把 |
| 杆头（所有类型）| 配杆身 + 配接头 |
| 握把 | 无（握把本身不需要配件）|
| 接头 | 无 |

当管理员选择了"产品类型"后，系统**自动填充推荐的配件槽**，管理员只需检查/微调，大幅减少重复录入。

---

### 8.4 Step 4：关联商品配置 UI（核心）

这一步完成 `productRelations` 的创建，是双向关系的配置入口。

```
关联商品（兼容配件）
─────────────────────────────────────────────────────────────────
  已配置的兼容关系：

  ┌──────┬──────────────────────────────────────┬──────────┬──────┐
  │ 槽位  │ 兼容商品                              │ 兼容性   │ 操作 │
  ├──────┼──────────────────────────────────────┼──────────┼──────┤
  │ 杆头  │ Titleist TSR3 开球木杆头              │ ⭐完美   │ [删] │
  │ 杆头  │ Callaway Paradym AI Smoke 杆头       │ ✅良好   │ [删] │
  │ 握把  │ Golf Pride Tour Velvet 握把（所有型）  │ ✅良好   │ [删] │
  │ 接头  │ Titleist SureFit Tour 接头            │ ⭐完美   │ [删] │
  └──────┴──────────────────────────────────────┴──────────┴──────┘

  [+ 添加关联商品]
─────────────────────────────────────────────────────────────────
```

**"添加关联商品"弹窗流程：**

```
①选择槽位          ②搜索商品                ③设置兼容性
────────────       ────────────────────      ────────────
[杆头      ▼]      搜索: [Titleist  🔍]      兼容性：[完美 ▼]
                   ─────────────────────     备注：[___________]
                   ✓ Titleist TSR3 Driver
                     Titleist TSR2 Driver   [取消]  [✅ 确认添加]
                     Titleist TS4 Driver
```

**关键特性：**
- 搜索时自动按**槽位允许的产品类型**过滤（选了"杆头"槽，只搜索杆头商品）
- 添加后**双向生效**：无需到对方商品再操作一次
- 支持**批量关联**：如"此杆身兼容所有 Golf Pride 握把"，可搜索后多选

---

### 8.5 快速批量关联（高效运营）

在商品列表页提供**批量关联工具**，适用于新品上架时快速与现有商品建立关系：

```
商品列表页  →  选中多个商品  →  批量操作  →  [批量设置兼容关系]

场景示例：
  新上架 5 款 Golf Pride 握把 → 批量关联到所有杆身商品（通用槽位）
  新上架 1 款接头 → 关联到特定品牌的杆身和杆头
```

**CSV 导入关系**（大批量操作）：

```csv
productSkuA,productSkuB,relationType,slotKeyForA,slotKeyForB,compatibility,notes
SHAFT-ALDILA-001,HEAD-TSR3-001,shaft_head,head,shaft,perfect,原厂推荐
SHAFT-ALDILA-001,GRIP-TOURVELVET-STD,shaft_grip,grip,shaft,good,
SHAFT-ALDILA-001,GRIP-TOURVELVET-MID,shaft_grip,grip,shaft,good,
```

后台提供 CSV 模板下载 + 上传导入入口。

---

### 8.6 后台商品详情页"关联概览"

在商品详情/编辑页顶部显示当前商品的关联状态：

```
┌─────────────────────────────────────────────────────────────┐
│ 关联概览                                              [管理] │
│                                                             │
│ 此商品作为主商品时，可搭配：                                  │
│   杆头 ×3   握把 ×12   接头 ×2                              │
│                                                             │
│ 此商品作为配件出现在以下商品中：                              │
│   → Titleist TSR3 杆头（作为：杆身）                         │
│   → Callaway Paradym 杆头（作为：杆身）                      │
└─────────────────────────────────────────────────────────────┘
```

---

### 8.7 `siteConfig` 中的组装费全局默认值

后台"设置"页可配置组装费的**全局默认值**，新建配件槽时自动填入：

```js
// siteConfig 集合
{
  key: 'assemblyDefaults',
  value: {
    shaft_head: { fee: 30, label: '需要商家安装 (+$30)', description: '包含上杆、固化检测' },
    shaft_grip: { fee: 10, label: '需要商家安装握把 (+$10)', description: '包含拆除旧握把、安装' },
    iron_set_assembly: { fee: 60, label: '铁杆套装组装 (+$60)', description: '7 根铁杆全套组装' },
    ferrule: { fee: 5,  label: '护套管安装 (+$5)',  description: '' },
  }
}
```

---

## 9. 数据迁移方案

### 7.1 旧字段兼容处理

现有 `products` 数据的 `category` 字段为字符串（如 `"配件"`），新架构使用 `categoryId`。迁移云函数需：

1. 将旧的 `category` 字符串映射到新的 `categories._id`
2. 根据分类名推断 `productType`
3. 保留 `id` 字段不变（向后兼容）

### 7.2 迁移云函数 `migrateProducts`

```js
// cloudfunctions/migrateProducts/index.js
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

// 旧分类名 → 新分类 ID 的映射（迁移时填入实际 _id）
const CATEGORY_MAP = {
  '握把': { categoryId: 'cat_grip_id',    productType: 'grip' },
  '杆身': { categoryId: 'cat_shaft_id',   productType: 'shaft' },
  '杆头': { categoryId: 'cat_head_id',    productType: 'head' },
  '配件': { categoryId: 'cat_accessory_id', productType: 'accessory' },
  // 根据实际数据补充...
};

exports.main = async (event) => {
  const { data: products } = await db.collection('products').limit(100).get();

  for (const product of products) {
    const mapping = CATEGORY_MAP[product.category] || {
      categoryId: 'cat_accessory_id',
      productType: 'accessory',
    };

    await db.collection('products').doc(product._id).update({
      data: {
        // 新字段
        categoryId: mapping.categoryId,
        productType: mapping.productType,
        clubType: 'universal',
        brand: '',
        model: '',
        sku: '',
        specs: {},
        features: [],
        isActive: true,
        componentSlots: [],
        subCategoryId: '',
        compareAtPrice: 0,
        sortOrder: product.id,
        // variants 升级：为每个 variant 添加 variantId
        variants: (product.variants || []).map((v, i) => ({
          ...v,
          variantId: `${product._id}_v${i}`,
          specs: {},
          stock: 0,
        })),
        updatedAt: db.serverDate(),
      },
    });
  }

  return { migrated: products.length };
};
```

---

## 10. 云函数 API 升级

### 10.1 `productApi` 云函数新增 actions

在现有 `cloudfunctions/productApi/index.js` 中增加：

```js
// ── 新增 action ──────────────────────────────────────────────────

// 获取商品的可搭配配件
case 'getCompatibleComponents': {
  const { productId } = data;
  // ... 查询 productRelations（见 5.1 章节逻辑）
  return await getCompatibleComponents(productId);
}

// 搜索可作为特定槽位配件的商品
case 'searchComponentProducts': {
  const { productType, clubType, keyword, page = 1, pageSize = 20 } = data;
  const query = db.collection('products').where({
    productType,
    isActive: true,
    ...(clubType && clubType !== 'universal'
      ? { clubType: db.command.in([clubType, 'universal']) }
      : {}),
  });
  // ...分页查询
}

// 创建/更新商品关系
case 'upsertProductRelation': {
  // ...
}

// 删除商品关系
case 'deleteProductRelation': {
  // ...
}

// 获取商品关系列表（管理后台用）
case 'getProductRelations': {
  const { productId } = data;
  // ...
}
```

### 10.2 Express Server 新增路由（`admin/server/index.js`）

```js
// 产品关系管理 API
GET    /api/products/:id/relations          → 获取商品关系
POST   /api/product-relations               → 创建关系
PUT    /api/product-relations/:id           → 更新关系
DELETE /api/product-relations/:id           → 删除关系

// 搜索可用配件（用于关系配置时的选择器）
GET    /api/products?productType=head&clubType=driver   → 按类型筛选商品
```

### 10.3 `admin/src/api/index.ts` 新增接口

```typescript
// 新增类型定义
export interface ProductSpecs {
  // 杆身
  flex?: string;
  weight?: number;
  length?: number;
  torque?: number;
  kickPoint?: string;
  tipDiameter?: number;
  buttDiameter?: number;
  // 杆头
  loft?: number;
  handedness?: string;
  finish?: string;
  hoseLDiameter?: number;
  adjustable?: boolean;
  // 握把
  size?: string;
  material?: string;
  coreSize?: number;
  // 接头
  fitsBrand?: string;
  fitsModel?: string;
  tipSize?: number;
  // 护套管
  outerDiameter?: number;
  innerDiameter?: number;
  // 通用
  color?: string;
  notes?: string;
}

export interface ComponentSlot {
  slotKey: string;
  label: string;
  required: boolean;
  allowedProductTypes: string[];
  allowedClubTypes: string[];
  maxQuantity: number;
}

export interface ProductVariant {
  variantId: string;
  name: string;
  price: number;
  specs?: Partial<ProductSpecs>;
  stock?: number;
  sku?: string;
}

export interface ProductRelation {
  _id?: string;
  productIdA: string;
  productIdB: string;
  relationType: string;
  slotKeyForA: string;
  slotKeyForB: string;
  compatibility: 'perfect' | 'good' | 'possible' | 'manual';
  notes?: string;
}

// 升级 Product 接口（向后兼容旧字段）
export interface Product {
  _id: string;
  id: number;
  name: string;
  brand?: string;             // 新增
  model?: string;             // 新增
  sku?: string;               // 新增
  price: number;
  compareAtPrice?: number;    // 新增
  categoryId?: string;        // 新增（新字段）
  category?: string;          // 旧字段（向后兼容）
  subCategoryId?: string;     // 新增
  productType?: string;       // 新增
  clubType?: string;          // 新增
  specs?: ProductSpecs;       // 新增
  image: string;
  imageUrl?: string;
  images?: string[];
  imageUrls?: string[];
  detailImages?: string[];
  detailImageUrls?: string[];
  description: string;
  features?: string[];        // 新增
  inCarousel: boolean;
  isNew: boolean;
  isHot: boolean;
  isFeatured: boolean;
  isActive?: boolean;         // 新增
  variants: ProductVariant[]; // 升级（variantId 字段）
  componentSlots?: ComponentSlot[]; // 新增
  sortOrder?: number;         // 新增
  createdAt: string;
  updatedAt: string;
}
```

---

## 11. 小程序端改造要点

### 11.1 商品详情页（`product-detail`）改造

**新增功能：**
1. 展示产品规格信息（`specs` 字段）
2. 展示品牌信息
3. **配件选择区块**：根据 `componentSlots` 展示可选配件
4. 选择配件后加入购物车时携带配件信息

**配件选择 UI 流程：**

```
商品详情页
  └─ 配件区块（foreach componentSlots）
       ├─ "配杆头" 区块
       │    ├─ 未选择 → 点击 → 弹出配件选择弹窗
       │    │                   ├─ 展示兼容的杆头列表（来自 productRelations）
       │    │                   ├─ 点击某个杆头 → 选中
       │    │                   └─ 可清空选择
       │    └─ 已选择 → 展示选中的杆头名称+价格
       │
       ├─ "配握把" 区块
       │    └─ 同上...
       │
       └─ "配接头" 区块
            └─ 同上...
```

**`cloud-data.js` 新增方法：**

```js
// 获取商品的可搭配配件
async function getCompatibleComponents(productId) {
  const result = await wx.cloud.callFunction({
    name: 'productApi',
    data: { action: 'getCompatibleComponents', data: { productId } }
  });
  return result.result;  // { head: [...], grip: [...], adapter: [...] }
}

// 按产品类型搜索商品（用于配件选择弹窗）
async function searchProductsByType(params) {
  const result = await wx.cloud.callFunction({
    name: 'productApi',
    data: { action: 'searchComponentProducts', data: params }
  });
  return result.result;
}
```

### 11.2 购物车页（`cart`）改造

购物车需要展示配件信息：

```
购物车
  └─ 商品项（主商品 + 配件）
       ├─ 主商品行：[图片] [名称] [规格] [单价] [数量] [小计]
       └─ 配件列表（缩进展示）
            ├─ 🔧 杆头：[名称] [规格] [+$价格]
            └─ 🤝 握把：[名称] [规格] [+$价格]
```

### 11.3 分类页（`category`）改造

支持二级分类展示（侧边栏）：

```
一级分类（左侧列表）  →  二级分类（顶部 tabs）  →  商品列表
   握把                     标准握把 / 中号握把         [商品卡片]
   杆身                     开球木 / 球道木 / 铁杆       [商品卡片]
   杆头                     ...                          [商品卡片]
```

---

## 12. 管理后台改造要点

### 12.1 商品表单页（`ProductForm.tsx`）升级

新增字段：
- 品牌（Brand）：文本输入
- 型号（Model）：文本输入
- SKU：文本输入
- 产品类型（Product Type）：下拉选择（grip/shaft/head 等）
- 球杆类型（Club Type）：下拉选择（driver/iron 等）
- 产品规格（Specs）：根据选择的 `productType` 动态展示对应的规格字段
  - 杆身：显示硬度、重量、长度、扭矩、弯曲点
  - 杆头：显示仰角、惯用手、表面处理
  - 握把：显示尺寸、材质、内径
- 是否上架（isActive）：开关
- 排序权重（sortOrder）：数字输入
- 配件槽配置（componentSlots）：可增删的配件槽列表

### 12.2 新增商品关系管理页（`ProductRelations.tsx`）

功能：
- 搜索商品 A（选择器）
- 选择配件槽位
- 搜索商品 B（根据槽位过滤类型）
- 设置兼容性等级
- 保存关系
- 批量导入关系（CSV）

### 12.3 分类管理页（`Categories.tsx`）升级

支持：
- 二级分类的增删改
- 分类图标上传
- 分类排序（拖拽）

---

## 13. 索引与权限配置

### 13.1 `productRelations` 集合索引

```
productIdA                  普通索引（查询 A 端）
productIdB                  普通索引（查询 B 端）
relationType                普通索引
productIdA + relationType   组合索引
productIdB + relationType   组合索引
```

### 13.2 `products` 集合新增索引

```
productType                 普通索引（按类型筛选配件）
clubType                    普通索引
productType + clubType      组合索引
brand                       普通索引（品牌筛选）
isActive                    普通索引
categoryId                  普通索引
subCategoryId               普通索引
```

### 13.3 `categories` 集合索引

```
parentId                    普通索引（查询子分类）
level                       普通索引
```

### 13.4 权限配置

| 集合 | 权限 |
|------|------|
| `productRelations` | 所有用户可读；仅管理员（通过云函数）可写 |
| `products`（新字段）| 保持原权限不变 |
| `categories`（新字段）| 保持原权限不变 |

---

## 14. 实施计划（分阶段）

### Phase 1：数据库基础升级（预计 2 天）

- [ ] 在云开发控制台创建 `productRelations` 集合
- [ ] 为 `productRelations` 配置权限（所有用户可读，仅创建者/管理员可写）
- [ ] 为 `productRelations` 配置索引（productIdA、productIdB）
- [ ] 更新 `categories` 集合：增加 `parentId`、`level`、`productType`、`clubType`、`sortOrder` 字段
- [ ] 手动录入完整的二级分类数据（参见 4.3 节示例）
- [ ] 在 `siteConfig` 中写入 `assemblyDefaults` 和 `assemblyService` 配置（参见 8.7 节）

### Phase 2：现有商品数据迁移（预计 1 天）

- [ ] 创建 `migrateProducts` 云函数（参见 9.2 节）
- [ ] 测试迁移云函数（用 1 条数据验证）
- [ ] 执行全量迁移（为所有商品添加 `productType`、`categoryId`、`isActive`、`brand` 等字段）
- [ ] 验证迁移结果（在控制台检查数据）

### Phase 3：云函数升级（预计 2 天）

- [ ] 升级 `productApi` 云函数，增加以下 actions：
  - `getCompatibleComponents`
  - `searchComponentProducts`
  - `upsertProductRelation`
  - `deleteProductRelation`
  - `getProductRelations`
  - `getAssemblyDefaults`（读取 siteConfig 中的组装费默认值）
- [ ] 升级 `list`、`get` actions：支持 `productType`、`clubType`、`brand` 过滤参数
- [ ] 部署并测试所有新 actions

### Phase 4：管理后台升级（预计 4 天）

- [ ] 升级 `admin/src/api/index.ts`：新增 `ComponentSlot`、`ProductRelation`、`ProductSpecs` 等类型
- [ ] 升级 `ProductForm.tsx` 为 4 步向导（参见 8.2 节）：
  - [ ] Step 1：基本信息（含品牌、型号、产品类型、球杆类型）
  - [ ] Step 2：规格参数（按 productType 动态渲染字段）
  - [ ] Step 3：配件槽配置（含**组装服务费**字段，参见 8.3 节）
  - [ ] Step 4：关联商品（参见 8.4 节）
- [ ] 在 Step 3 中实现**产品类型预设模板**（选择杆身自动填充推荐槽位）
- [ ] 在 Step 4 中实现**关联商品弹窗**（按槽位类型过滤搜索）
- [ ] 升级 `Categories.tsx`：支持二级分类管理
- [ ] 升级 `ProductForm.tsx` 中的 `variants`：支持 `variantId`、规格覆盖
- [ ] 在商品详情/列表页增加**关联概览**模块（参见 8.6 节）
- [ ] 新增 CSV 关系导入功能（参见 8.5 节）
- [ ] 升级 `Settings.tsx`：组装费全局默认值配置（参见 8.7 节）
- [ ] 在 Express Server 中添加产品关系、组装默认值相关路由

### Phase 5：小程序端改造（预计 4-5 天）

- [ ] 升级 `cloud-data.js`：新增以下方法：
  - `getCompatibleComponents(productId)`
  - `searchProductsByType(params)`
  - `getAssemblyDefaults()`
- [ ] 改造 `product-detail` 页：
  - [ ] 展示品牌、规格信息（杆身硬度/重量、杆头仰角等）
  - [ ] 添加**配件选择区块** UI（按 `componentSlots` 渲染）
  - [ ] 创建**配件选择弹窗组件** `component-picker`（展示兼容列表）
  - [ ] 每个已选配件下显示**组装服务勾选框**（仅当 `assemblyAvailable: true`）
  - [ ] 实时更新小计（主商品 + 配件 + 组装费）
  - [ ] 携带配件+组装信息加入购物车
- [ ] 改造 `cart` 页：
  - [ ] 展示购物车项的配件信息（缩进子行）
  - [ ] 展示组装费行（如已选择）
  - [ ] 正确计算含配件和组装费的行小计
- [ ] 改造 `category` 页：支持二级分类侧边栏
- [ ] 升级 `cart.js`：新数据结构（含 `assemblySelected`、`assemblyFee`）
- [ ] 升级 `checkout` 页：订单中包含配件和组装服务信息

### Phase 6：后台录入商品关系数据（持续进行）

- [ ] 在"设置"页配置组装费全局默认值（作为所有新商品槽的默认值）
- [ ] 为每个商品配置 `componentSlots`（利用产品类型预设模板快速完成）
- [ ] 使用 CSV 批量导入功能建立商品之间的兼容关系
- [ ] 手动补充特殊关系（特定品牌组合的组装费覆盖值）
- [ ] 验证前端完整购买流程（选配件 → 选组装 → 加购物车 → 下单）

---

## 附录 A：完整集合清单

| 集合名 | 类型 | 变动情况 |
|--------|------|---------|
| `products` | 商品 | **大幅升级**（新增 10+ 字段） |
| `categories` | 分类 | **小幅升级**（支持二级） |
| `productRelations` | 商品配件关系 | **全新创建** |
| `announcements` | 公告 | 无变动 |
| `orders` | 订单 | **升级**（支持配件组合） |
| `addresses` | 地址 | 无变动 |
| `favorites` | 收藏 | 小幅升级（新增 brand/productType） |
| `users` | 用户 | 无变动 |
| `faqs` | 常见问题 | 无变动 |
| `siteConfig` | 站点配置 | **小幅升级**（新增 `assemblyDefaults`、`assemblyService` 配置项）|

---

## 附录 B：`productRelations` 录入示例

以下为一套开球木定制示例的关系记录：

```js
// 杆身 ↔ 杆头
{
  productIdA: "aldila_rogue_130_shaft_id",
  productIdB: "titleist_tsr3_driver_head_id",
  relationType: "shaft_head",
  slotKeyForA: "head",
  slotKeyForB: "shaft",
  compatibility: "perfect",
  notes: "0.335 尖端，原厂推荐搭配",
}

// 杆身 ↔ 握把
{
  productIdA: "aldila_rogue_130_shaft_id",
  productIdB: "golf_pride_tour_velvet_grip_id",
  relationType: "shaft_grip",
  slotKeyForA: "grip",
  slotKeyForB: "shaft",
  compatibility: "good",
  notes: "",
}

// 杆头 ↔ 接头（如果杆头需要接头）
{
  productIdA: "titleist_tsr3_driver_head_id",
  productIdB: "titleist_sure_fit_adapter_id",
  relationType: "head_adapter",
  slotKeyForA: "adapter",
  slotKeyForB: "head",
  compatibility: "perfect",
  notes: "TSR 系列专用 SureFit Tour 接头",
}

// 铁杆杆身 ↔ 护套管
{
  productIdA: "kbs_tour_iron_shaft_id",
  productIdB: "standard_ferrule_id",
  relationType: "shaft_ferrule",
  slotKeyForA: "ferrule",
  slotKeyForB: "shaft",
  compatibility: "good",
  notes: "适用于 .370 杆身",
}
```

---

*文档结束*
