# Fairway Beast 云服务接入开发文档

## 目录

1. [项目现状](#1-项目现状)
2. [云开发环境配置](#2-云开发环境配置)
3. [小程序端 — 云服务初始化](#3-小程序端--云服务初始化)
4. [云数据库](#4-云数据库)
5. [云存储](#5-云存储)
6. [云函数](#6-云函数)
7. [Web 管理后台方案](#7-web-管理后台方案)
8. [鉴权与登录](#8-鉴权与登录)
9. [安全规则与权限](#9-安全规则与权限)
10. [实施计划](#10-实施计划)

---

## 1. 项目现状

### 目录结构

```
FairwayBeast/
├── miniprogram/              # 小程序前端
│   ├── app.js                # 入口（未接入云服务）
│   ├── pages/                # 17 个页面
│   ├── components/           # 8 个组件
│   └── utils/
│       ├── cart.js           # 购物车（使用 globalData）
│       └── mock-data.js      # ⚠️ 所有数据来源（需替换）
├── cloudfunctions/           # 云函数目录
│   └── quickstartFunctions/  # 初始模板（未使用）
├── Demo/                     # React Web 端 UI 参考
│   └── src/admin/            # 后台管理 UI 原型
└── project.config.json       # appid: wx3d933f10f8a45d39
```

### 需要替换的 mock 数据

| 数据 | 当前位置 | 使用页面 |
|------|---------|---------|
| 24 个商品 | `mock-data.js` | home, category, product-detail, favorites |
| 公告 | `mock-data.js` | home |
| 分类 | `mock-data.js` | category |
| 用户订单 | `mock-data.js` | orders |
| 收货地址 | `mock-data.js` | addresses, checkout |
| FAQ | `mock-data.js` | help |
| 物流时间线 | `mock-data.js` | logistics |
| 退货原因 | `mock-data.js` | return-form |

### 云开发环境

- **环境 ID**: `cloud1-7gvi1afj818dcc63`
- **AppID**: `wx3d933f10f8a45d39`

---

## 2. 云开发环境配置

### 2.1 开发者工具配置

`project.config.json` 中已有关键配置：

```json
{
  "miniprogramRoot": "miniprogram/",
  "cloudfunctionRoot": "cloudfunctions/",
  "appid": "wx3d933f10f8a45d39"
}
```

### 2.2 云开发控制台操作清单

在微信开发者工具中打开**云开发控制台**，依次完成：

- [ ] 确认环境 `cloud1-7gvi1afj818dcc63` 已激活
- [ ] 数据库 → 创建以下集合（见第 4 节）
- [ ] 存储 → 确认存储空间可用
- [ ] 设置 → 记录环境 ID 用于代码初始化

### 2.3 官方文档参考

| 主题 | 链接 |
|------|------|
| 云开发快速入门 | https://developers.weixin.qq.com/miniprogram/dev/wxcloud/basis/getting-started.html |
| 云开发 API 参考 | https://developers.weixin.qq.com/miniprogram/dev/wxcloud/reference-client-api/ |
| 云开发 HTTP API | https://developers.weixin.qq.com/miniprogram/dev/wxcloud/reference-http-api/ |

---

## 3. 小程序端 — 云服务初始化

### 3.1 在 app.js 中初始化

```js
// miniprogram/app.js
App({
  onLaunch() {
    if (!wx.cloud) {
      console.error('请使用 2.2.3+ 基础库以使用云能力');
      return;
    }
    wx.cloud.init({
      env: 'cloud1-7gvi1afj818dcc63',
      traceUser: true,  // 记录用户访问（可选）
    });

    this.globalData = {
      cart: [],
      userInfo: null,
    };
  },
  globalData: {
    cart: [],
    userInfo: null,
  },
});
```

**要点：**
- `wx.cloud.init` 全局只需调用一次，放在 `onLaunch` 中
- `env` 参数可以是字符串（所有服务统一环境），也可以是对象（分别指定数据库、存储、云函数的环境）
- 文档：https://developers.weixin.qq.com/miniprogram/dev/wxcloud/reference-client-api/init.html

---

## 4. 云数据库

### 4.1 集合设计

需在**云开发控制台 → 数据库**中手动创建以下集合：

| 集合名 | 用途 | 权限建议 | 说明 |
|--------|------|---------|------|
| `products` | 商品数据 | 所有用户可读，仅管理员可写 | 核心数据 |
| `categories` | 商品分类 | 所有用户可读，仅管理员可写 | 配置数据 |
| `announcements` | 首页公告 | 所有用户可读，仅管理员可写 | 配置数据 |
| `orders` | 用户订单 | 仅创建者可读写 | 用户级数据 |
| `addresses` | 收货地址 | 仅创建者可读写 | 用户级数据 |
| `favorites` | 收藏记录 | 仅创建者可读写 | 用户级数据 |
| `faqs` | 常见问题 | 所有用户可读，仅管理员可写 | 配置数据 |
| `siteConfig` | 站点配置 | 所有用户可读，仅管理员可写 | 退货原因、运费等 |

### 4.2 products 集合字段设计

```js
{
  _id: "自动生成",
  _openid: "创建者openid",
  id: 1,                          // Number, 业务ID（用于URL传参）
  name: "Titleist Pro V1",        // String
  price: 380.00,                  // Number
  category: "配件",                // String
  image: "cloud://xxx/a.jpg",     // String, 云存储 fileID
  description: "商品描述...",      // String
  isNew: false,                   // Boolean
  isHot: true,                    // Boolean
  isFeatured: true,               // Boolean
  inCarousel: true,               // Boolean, 首页轮播
  variants: [                     // Array（可选）
    { name: "1盒(12个)", price: 380.00 }
  ],
  createdAt: "serverDate",        // Date
  updatedAt: "serverDate"         // Date
}
```

**建议索引：** `id`（唯一）、`category`、`isNew`、`isHot`、`isFeatured`

### 4.3 小程序端数据库操作示例

```js
// 获取数据库引用
const db = wx.cloud.database();

// ── 查询：获取所有商品 ──
const res = await db.collection('products')
  .orderBy('id', 'asc')
  .limit(100)        // 小程序端单次最多 20 条，需设置 limit
  .get();
const products = res.data;

// ── 查询：按分类筛选 ──
const res = await db.collection('products')
  .where({ category: '球杆' })
  .get();

// ── 查询：按 ID 获取单个商品 ──
const res = await db.collection('products')
  .where({ id: Number(productId) })
  .get();
const product = res.data[0];

// ── 注意：小程序端单次 get() 默认最多返回 20 条 ──
// 需要 .limit(100) 或分页查询获取更多数据
// 云函数端默认最多 100 条
```

### 4.4 分页查询模式（超过 20 条数据时必须使用）

```js
async function fetchAll(collectionName) {
  const db = wx.cloud.database();
  const countRes = await db.collection(collectionName).count();
  const total = countRes.total;
  const batchSize = 20;  // 小程序端上限
  const tasks = [];
  for (let i = 0; i < total; i += batchSize) {
    tasks.push(
      db.collection(collectionName).skip(i).limit(batchSize).get()
    );
  }
  const results = await Promise.all(tasks);
  return results.reduce((acc, r) => acc.concat(r.data), []);
}
```

### 4.5 数据写入（在云函数中执行，见第 6 节）

```js
// 云函数中写入数据（拥有管理员权限）
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

// 新增
await db.collection('products').add({
  data: {
    id: 1,
    name: 'Titleist Pro V1',
    price: 380.00,
    // ... 其他字段
    createdAt: db.serverDate(),
  }
});

// 更新
await db.collection('products').doc('文档_id').update({
  data: { price: 399.00, updatedAt: db.serverDate() }
});

// 删除
await db.collection('products').doc('文档_id').remove();
```

---

## 5. 云存储

### 5.1 核心概念

- 所有文件存储在腾讯云 COS 中，通过 `cloud://` 协议的 **fileID** 访问
- 小程序 `<image>` 组件可直接使用 `cloud://` 地址
- Web 端需通过 `getTempFileURL` 将 `cloud://` 转为临时 HTTPS URL

### 5.2 小程序端上传图片

```js
// 1. 选择图片
const chooseRes = await wx.chooseMedia({ count: 1, mediaType: ['image'] });
const tempFilePath = chooseRes.tempFiles[0].tempFilePath;

// 2. 上传到云存储
const ext = tempFilePath.split('.').pop();
const cloudPath = `products/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;

const uploadRes = await wx.cloud.uploadFile({
  cloudPath: cloudPath,
  filePath: tempFilePath,
});

const fileID = uploadRes.fileID;
// fileID 格式：cloud://cloud1-7gvi1afj818dcc63.xxxx/products/1234_abc.jpg
```

### 5.3 显示云存储图片

```xml
<!-- 小程序端：直接使用 cloud:// 地址 -->
<image src="{{product.image}}" mode="aspectFill" />
<!-- product.image = "cloud://cloud1-7gvi1afj818dcc63.xxxx/products/1234.jpg" -->
```

### 5.4 获取临时 HTTPS 链接（Web 端显示用）

```js
// 小程序端或云函数中
const res = await wx.cloud.getTempFileURL({
  fileList: ['cloud://xxx/a.jpg', 'cloud://xxx/b.jpg'],
});
// res.fileList[0].tempFileURL → "https://xxx.tcb.qcloud.la/..."
// 临时链接有效期默认 2 小时
```

### 5.5 云函数中上传文件

```js
// 云函数中处理管理后台上传的文件
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

exports.main = async (event) => {
  const { fileContent, fileName } = event;
  const result = await cloud.uploadFile({
    cloudPath: `products/${Date.now()}_${fileName}`,
    fileContent: Buffer.from(fileContent, 'base64'),
  });
  return { fileID: result.fileID };
};
```

### 5.6 HTTP API 上传（Web 管理后台用）

Web 端无法直接使用 `wx.cloud`，需通过微信 HTTP API：

```
步骤一：获取上传凭证
POST https://api.weixin.qq.com/tcb/uploadfile?access_token=TOKEN
Body: { "env": "cloud1-xxx", "path": "products/xxx.jpg" }
返回: { url, token, authorization, file_id, cos_file_id }

步骤二：上传文件到 COS
POST {url}
Content-Type: multipart/form-data
Fields: key, Signature, x-cos-security-token, x-cos-meta-fileid, file

步骤三：文件已在云存储中，file_id 即可用于存储到数据库
```

- 文档：https://developers.weixin.qq.com/miniprogram/dev/wxcloud/reference-http-api/storage/uploadFile.html

---

## 6. 云函数

### 6.1 角色定位

云函数运行在**服务端**，拥有**管理员权限**，适用于：
- 需要写入数据库的操作（绕过前端权限限制）
- 敏感操作（支付、验证）
- 聚合查询、批量操作
- 被 Web 管理后台通过 HTTP API 调用

### 6.2 创建云函数

在 `cloudfunctions/` 目录下创建文件夹，每个文件夹是一个云函数：

```
cloudfunctions/
├── quickstartFunctions/   # 已有模板
└── productApi/            # 需要创建
    ├── index.js
    ├── package.json
    └── config.json
```

**package.json:**
```json
{
  "name": "productApi",
  "version": "1.0.0",
  "main": "index.js",
  "dependencies": {
    "wx-server-sdk": "~2.6.3"
  }
}
```

**index.js 示例:**
```js
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async (event) => {
  const { action, data } = event;

  switch (action) {
    case 'createProduct':
      return await db.collection('products').add({ data });

    case 'updateProduct': {
      const { _id, ...fields } = data;
      return await db.collection('products').doc(_id).update({ data: fields });
    }

    case 'deleteProduct':
      return await db.collection('products').doc(data._id).remove();

    default:
      return { error: 'Unknown action' };
  }
};
```

### 6.3 部署云函数

在微信开发者工具中：右键云函数文件夹 → **上传并部署：云端安装依赖**

### 6.4 小程序端调用云函数

```js
const res = await wx.cloud.callFunction({
  name: 'productApi',
  data: {
    action: 'createProduct',
    data: { name: '新商品', price: 100, category: '配件' }
  }
});
console.log(res.result);
```

### 6.5 HTTP API 调用云函数（Web 管理后台用）

```
POST https://api.weixin.qq.com/tcb/invokecloudfunction
  ?access_token=ACCESS_TOKEN
  &env=cloud1-7gvi1afj818dcc63
  &name=productApi

Body (JSON):
{
  "action": "createProduct",
  "data": { "name": "新商品", "price": 100 }
}
```

**获取 access_token：**
```
GET https://api.weixin.qq.com/cgi-bin/token
  ?grant_type=client_credential
  &appid=wx3d933f10f8a45d39
  &secret=你的AppSecret
```

- access_token 有效期 2 小时，需缓存并提前刷新
- AppSecret 在 [微信公众平台](https://mp.weixin.qq.com) → 开发管理 → 开发设置 中获取
- **注意**：HTTP API 调用云函数时**超时限制 5 秒**，无法获取用户 OpenID
- 文档：https://developers.weixin.qq.com/miniprogram/dev/wxcloud/reference-http-api/functions/invokeCloudFunction.html

---

## 7. Web 管理后台方案

### 7.1 架构选型

```
┌─────────────────────────────────────────────────────┐
│  React Web Admin (Vite + Tailwind)                  │
│  UI 来源: Demo/src/admin/                           │
│  功能: 商品 CRUD、图片上传、订单管理                    │
└──────────────┬──────────────────────────────────────┘
               │ REST API (fetch)
┌──────────────▼──────────────────────────────────────┐
│  Express Server (本地运行)                           │
│  - 缓存 access_token                                │
│  - 代理调用微信云函数 HTTP API                        │
│  - 代理上传文件到云存储                               │
│  - 将 cloud:// 图片转为临时 HTTPS URL                │
└──────────────┬──────────────────────────────────────┘
               │ HTTPS (微信 API)
┌──────────────▼──────────────────────────────────────┐
│  微信云开发                                          │
│  - 云函数 (productApi 等)                            │
│  - 云数据库 (products, categories 等)                │
│  - 云存储 (商品图片)                                  │
└─────────────────────────────────────────────────────┘
```

### 7.2 为什么需要 Express 中间层

| 方案 | 问题 |
|------|------|
| ~~前端直接用 @cloudbase/js-sdk~~ | 匿名登录无权调用微信云函数；需在云控制台开启多项配置 |
| ~~前端直接调微信 HTTP API~~ | 需要 AppSecret，不能暴露在前端代码中 |
| **Express 代理（推荐）** | AppSecret 安全存于服务端 `.env`；标准 REST API；可缓存 token |

### 7.3 Express Server 职责

```
GET    /api/products          → callCloudFunction('productApi', { action: 'list' })
GET    /api/products/:id      → callCloudFunction('productApi', { action: 'get', ... })
POST   /api/products          → callCloudFunction('productApi', { action: 'create', ... })
PUT    /api/products/:id      → callCloudFunction('productApi', { action: 'update', ... })
DELETE /api/products/:id      → callCloudFunction('productApi', { action: 'delete', ... })
POST   /api/upload            → 微信上传凭证 API + COS 上传
GET    /api/categories        → callCloudFunction('productApi', { action: 'getCategories' })
```

### 7.4 核心依赖

```json
{
  "express": "^4.21",
  "cors": "^2.8",
  "multer": "^1.4",
  "form-data": "^4.0",
  "dotenv": "^16.4",
  "concurrently": "^9.1"
}
```

### 7.5 环境变量 (.env)

```env
WX_APPID=wx3d933f10f8a45d39
WX_SECRET=在微信公众平台获取
CLOUD_ENV=cloud1-7gvi1afj818dcc63
API_PORT=3001
```

### 7.6 Vite 代理配置

```ts
// vite.config.ts
export default defineConfig({
  server: {
    proxy: {
      '/api': { target: 'http://localhost:3001', changeOrigin: true }
    }
  }
});
```

---

## 8. 鉴权与登录

### 8.1 小程序端用户登录

小程序用户**自动鉴权**——每次调用云开发 API 时，SDK 自动携带用户的 OpenID。

```js
// 获取当前用户 OpenID（通过云函数）
// 云函数中：
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  return {
    openid: wxContext.OPENID,
    appid: wxContext.APPID,
  };
};
```

### 8.2 数据库 _openid 自动注入

小程序端通过 `db.collection().add()` 新增的记录，会自动写入 `_openid` 字段（当前用户的 OpenID），配合权限规则实现**用户只能读写自己的数据**。

### 8.3 Web 管理后台鉴权

HTTP API 调用通过 `access_token` 鉴权（由 AppID + AppSecret 获取），拥有**管理员权限**，不绑定任何用户身份。

### 8.4 管理员身份校验（进阶）

如需限制管理后台功能仅管理员可用，可在云函数中校验：

```js
// 方案一：白名单 OpenID
const ADMIN_OPENIDS = ['oXXXX_admin1', 'oXXXX_admin2'];

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  // HTTP API 调用时 OPENID 为空，视为管理员
  if (OPENID && !ADMIN_OPENIDS.includes(OPENID)) {
    return { error: 'Unauthorized' };
  }
  // ... 执行操作
};
```

---

## 9. 安全规则与权限

### 9.1 权限方案选择

微信云开发提供两种权限控制：

| 方案 | 适用场景 | 灵活度 |
|------|---------|--------|
| **简易权限** | 简单 CRUD | 四种预设，控制台选择即可 |
| **安全规则** | 精细控制 | 支持条件表达式，JSON 配置 |

### 9.2 推荐权限配置

**公开数据集合**（products, categories, announcements, faqs, siteConfig）：

- 简易权限：**所有用户可读，仅创建者可写**
- 或安全规则：
```json
{
  "read": true,
  "write": "doc._openid == auth.openid"
}
```

> 管理员通过云函数写入数据不受此限制（云函数拥有管理员权限）

**用户私有数据**（orders, addresses, favorites）：

- 简易权限：**仅创建者可读写**
- 或安全规则：
```json
{
  "read": "doc._openid == auth.openid",
  "write": "doc._openid == auth.openid"
}
```

### 9.3 索引配置

在云开发控制台 → 数据库 → 集合 → 索引管理：

| 集合 | 索引字段 | 类型 |
|------|---------|------|
| `products` | `id` | 唯一索引 |
| `products` | `category` | 普通索引 |
| `products` | `isNew, isHot, isFeatured` | 组合索引 |
| `orders` | `_openid, status` | 组合索引 |
| `favorites` | `_openid, productId` | 组合索引 |

- 文档：https://developers.weixin.qq.com/miniprogram/dev/wxcloud/guide/database/index.html

---

## 10. 实施计划

### Phase 1：基础设施（无前端改动）

- [ ] `app.js` 添加 `wx.cloud.init`
- [ ] 在云开发控制台创建所有集合
- [ ] 为每个集合设置权限规则
- [ ] 创建必要索引

### Phase 2：云函数

- [ ] 创建 `productApi` 云函数（商品 CRUD + 分类查询）
- [ ] 创建 `initData` 云函数（将 mock-data.js 中的数据导入云数据库）
- [ ] 部署并测试所有云函数
- [ ] 调用 `initData` 导入初始商品数据

### Phase 3：小程序前端改造

- [ ] 创建 `miniprogram/utils/cloud-data.js` 封装云数据库查询（替代 mock-data.js）
  - 所有方法返回 Promise
  - 内置内存缓存避免重复请求
  - 包含容错处理（集合不存在时返回空数组）
- [ ] 逐页替换数据源：
  - [ ] home → 轮播、公告、分区商品
  - [ ] category → 分类列表、商品列表
  - [ ] product-detail → 单个商品查询
  - [ ] favorites → 用户收藏（需用户系统）
  - [ ] orders → 用户订单（需用户系统）
  - [ ] help → FAQ 列表
  - [ ] checkout → 运费配置、收货地址
  - [ ] addresses → 用户地址管理
  - [ ] return-form → 退货原因配置
- [ ] 验证所有页面正常加载
- [ ] 删除 `mock-data.js`

### Phase 4：云存储接入

- [ ] 商品图片上传逻辑（通过云函数或管理后台）
- [ ] 前端 `<image>` 组件使用 `cloud://` 地址
- [ ] 用户头像等个人文件上传

### Phase 5：Web 管理后台

- [ ] 搭建项目结构（React + Vite + Tailwind）
- [ ] 创建 Express Server（token 管理 + API 代理）
- [ ] 实现商品列表页（搜索、筛选、删除、轮播切换）
- [ ] 实现商品表单页（新建 + 编辑共用，图片上传到云存储）
- [ ] 对接 Dashboard 展示真实统计数据
- [ ] UI 1:1 复刻 `Demo/src/admin/` 的设计

### Phase 6：用户系统（进阶）

- [ ] 用户登录（获取 OpenID）
- [ ] 收藏功能（favorites 集合）
- [ ] 收货地址管理（addresses 集合）
- [ ] 订单系统（orders 集合）
- [ ] 管理员角色校验

---

## 附录：关键 API 速查

| 操作 | 小程序端 | 云函数中 | HTTP API |
|------|---------|---------|----------|
| 初始化 | `wx.cloud.init()` | `cloud.init()` | N/A |
| 查询数据 | `db.collection().get()` | 同左 | `POST /tcb/databasequery` |
| 写入数据 | `db.collection().add()` | 同左 | `POST /tcb/databaseadd` |
| 更新数据 | `db.doc().update()` | 同左 | `POST /tcb/databaseupdate` |
| 删除数据 | `db.doc().remove()` | 同左 | `POST /tcb/databasedelete` |
| 上传文件 | `wx.cloud.uploadFile()` | `cloud.uploadFile()` | `POST /tcb/uploadfile` |
| 获取临时URL | `wx.cloud.getTempFileURL()` | `cloud.getTempFileURL()` | `POST /tcb/batchdownloadfile` |
| 调用云函数 | `wx.cloud.callFunction()` | `cloud.callFunction()` | `POST /tcb/invokecloudfunction` |
| 获取 Token | N/A | N/A | `GET /cgi-bin/token` |
