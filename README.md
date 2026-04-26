# FairwayBest — 部署指南

> 微信小程序电商 + 后台管理系统 CMS  
> 技术栈：微信云开发（云函数 / 云数据库 / 云存储）+ React 管理后台（Express.js）

---

## 目录

- [项目结构](#项目结构)
- [环境准备](#环境准备)
- [第一步：注册微信小程序](#第一步注册微信小程序)
- [第二步：开通云开发](#第二步开通云开发)
- [第三步：创建数据库集合](#第三步创建数据库集合)
- [第四步：部署云函数](#第四步部署云函数)
- [第五步：配置小程序代码](#第五步配置小程序代码)
- [第六步：部署管理后台 CMS](#第六步部署管理后台-cms)
- [第七步：OmiPay 支付集成（可选）](#第七步omipay-支付集成可选)
- [第八步：配置定时任务](#第八步配置定时任务)
- [重要说明](#重要说明)

---

## 项目结构

```
FairwayBest/
├── miniprogram/            # 微信小程序前端
│   ├── app.js              # 应用入口 — 云开发初始化 & 登录
│   ├── app.json            # 页面配置、TabBar、全局配置
│   ├── utils/
│   │   ├── cloud-data.js   # 云数据库访问层（商品、订单、购物车等）
│   │   └── cart.js         # 购物车管理（内存 + 云数据库双层架构）
│   ├── pages/              # 18 个页面（首页、分类、购物车、我的、结算等）
│   └── components/         # 公共组件（retry-image、skeleton、product-card 等）
│
├── cloudfunctions/         # 微信云函数（Node.js）
│   ├── login/              # 用户登录 & 自动注册
│   ├── productApi/         # 商品、分类、品牌、标签、广告、公告、站点配置
│   ├── orderApi/           # 订单、用户管理、积分、管理员账号、自动关单/自动完成
│   ├── shippingApi/        # 运费规则（澳洲城市 & 区域）
│   └── paymentApi/         # OmiPay 支付集成（微信支付跨境 AUD→CNY）
│
├── admin/                  # CMS 管理后台
│   ├── src/                # React 前端（TypeScript + Tailwind CSS）
│   ├── server/index.js     # Express.js API 网关 → 微信云函数
│   ├── Dockerfile          # Docker 构建配置（Node 20 Alpine，端口 8080）
│   ├── firebase.json       # Firebase Hosting + Cloud Run 重写规则
│   └── .env.example        # 环境变量模板
│
├── project.config.json     # 微信开发者工具项目配置
└── docs/
    └── OMIPAY_INTEGRATION.md
```

---

## 环境准备

| 工具 | 用途 | 下载地址 |
|------|------|----------|
| **微信开发者工具** | 小程序开发 & 部署 | https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html |
| **Node.js 20+** | 管理后台服务端运行环境 | https://nodejs.org |
| **Docker** | 管理后台容器化部署 | https://www.docker.com |
| **Git** | 版本控制 | https://git-scm.com |

---

## 第一步：注册微信小程序

1. 访问 [微信公众平台](https://mp.weixin.qq.com/?token=&lang=zh_CN)
2. 注册一个**小程序**账号（需要企业主体才能开通支付功能）
3. 注册完成后，进入 **开发 → 开发管理 → 开发设置**：
   - 记录你的 **AppID**（例如 `wx3d933f10f8a45d39`）
   - 记录你的 **AppSecret**（如需要可点击"重置"，请妥善保管）

### AppID 和 AppSecret 是什么？

| 密钥 | 用途 | 使用位置 |
|------|------|----------|
| **AppID** | 小程序的唯一标识。云开发初始化、云函数调用、支付集成都需要用到 | `project.config.json` → `appid` 字段；管理后台 → `WX_APPID` 环境变量（仅外部托管时需要）；`paymentApi` → OmiPay `app_id` 参数 |
| **AppSecret** | 与 AppID 配对的密钥。用于从外部服务器调用微信 HTTP API 时获取 `access_token` | 管理后台 → `WX_APPSECRET` 环境变量（仅当 CMS 部署在微信云托管之外时需要） |

> **安全提示**：AppSecret 绝对不能提交到版本控制或暴露给客户端。它仅用于服务器之间的通信。

---

## 第二步：开通云开发

1. 打开 **微信开发者工具**，导入项目
2. 点击工具栏中的 **云开发** 按钮，打开云开发控制台
3. 创建一个新的云环境（或使用已有环境）
4. 记录你的 **云环境 ID**（例如 `cloud1-7gvi1afj818dcc63`）

### 更新云环境 ID

在以下文件中替换云环境 ID：

**`miniprogram/app.js`** — 第 12 行：
```javascript
wx.cloud.init({
  env: 'your-cloud-env-id',   // ← 替换为你的云环境 ID
  traceUser: true,
});
```

---

## 第三步：创建数据库集合

微信云开发 SDK 无法通过代码创建集合（除非在云函数中使用 `db.createCollection()`）。你**必须**在云开发控制台中手动创建以下集合。

路径：**微信开发者工具 → 云开发 → 数据库**

### 需要创建的集合

| 集合名称 | 说明 | 权限 |
|----------|------|------|
| `products` | 商品目录（名称、价格、图片、规格、库存等） | **仅创建者可读写** |
| `categories` | 商品分类（名称、图标、排序） | **仅创建者可读写** |
| `brands` | 商品品牌（名称、排序） | **仅创建者可读写** |
| `labels` | 商品标签（名称、颜色、文字颜色、排序） | **仅创建者可读写** |
| `ads` | 首页轮播广告（图片、标题、链接、导航类型） | **仅创建者可读写** |
| `announcements` | 滚动公告文字 | **仅创建者可读写** |
| `orders` | 订单记录（商品、状态、支付、物流） | **仅创建者可读写** |
| `users` | 用户资料（昵称、头像、积分、余额） | **仅创建者可读写** |
| `addresses` | 用户收货地址 | **仅创建者可读写** |
| `favorites` | 用户收藏的商品 | **仅创建者可读写** |
| `carts` | 用户购物车（云端持久化） | **仅创建者可读写** |
| `shipping_rules` | 运费规则（按城市/区域） | **仅创建者可读写** |
| `site_config` | 站点配置（帮助页：微信号、电话、常见问题） | **仅创建者可读写** |
| `points_log` | 积分变动记录 | **仅创建者可读写** |
| `adminusers` | CMS 管理员账号（用户名、密码哈希、角色） | **仅创建者可读写** |

### 权限配置

所有集合都应使用 **"仅创建者可读写"** 权限。

这是最严格的默认设置 — 云函数以管理员权限运行，可以绕过这些规则；而客户端 SDK 调用会自动按 `_openid` 过滤。

设置方法：点击集合名称 → **权限设置** → 选择 **"仅创建者可读写"**。

### 初始化数据

创建 `shipping_rules` 集合后，调用一次 `shippingApi:initDefaults` 云函数来填充默认的澳洲运费区域：

```javascript
// 在微信开发者工具控制台中执行：
wx.cloud.callFunction({
  name: 'shippingApi',
  data: { action: 'initDefaults' }
}).then(console.log)
```

这将创建 9 个默认区域：Sydney、Melbourne、Brisbane、Perth、Adelaide、Canberra、Hobart、Darwin，以及一个"偏远地区"默认规则。

---

## 第四步：部署云函数

共有 **5 个云函数**需要部署。对于每个云函数：

1. 在微信开发者工具中，右键点击 `cloudfunctions/` 下的云函数文件夹
2. 选择 **上传并部署：云端安装依赖**

### 云函数列表

| 函数名 | 依赖 | 说明 |
|--------|------|------|
| `login` | `wx-server-sdk` | 自动登录，首次访问时创建用户记录 |
| `productApi` | `wx-server-sdk` | 商品增删改查、分类、品牌、标签、广告、公告、batchInit 批量初始化 |
| `orderApi` | `wx-server-sdk` | 订单、用户管理、积分、管理员账号、自动关单/自动完成 |
| `shippingApi` | `wx-server-sdk` | 运费规则增删改查 |
| `paymentApi` | `wx-server-sdk` | OmiPay 支付创建、回调、查询、退款 |

### paymentApi 环境变量

如果使用 OmiPay 支付，需要在以下位置设置环境变量：  
**云开发控制台 → 云函数 → paymentApi → 编辑 → 环境变量**

| 变量名 | 说明 |
|--------|------|
| `OMIPAY_M_NUMBER` | OmiPay 商户号 |
| `OMIPAY_SECRET_KEY` | OmiPay 密钥 |
| `OMIPAY_APP_ID` | 你的小程序 AppID（用于微信支付） |
| `OMIPAY_NOTIFY_URL` | 支付回调 URL（必须是可公开访问的 HTTPS 地址） |

> 如果不设置这些变量，`paymentApi` 将以 **模拟模式** 运行 — 适合开发测试。

### 订单通知邮件环境变量

新订单创建和付款成功时会自动发送邮件通知管理员。需要在 **`orderApi` 和 `paymentApi` 两个云函数** 上都设置以下环境变量：  
**云开发控制台 → 云函数 → orderApi / paymentApi → 编辑 → 环境变量**

| 变量名 | 说明 | 示例 |
|--------|------|------|
| `SMTP_HOST` | SMTP 服务器地址 | `smtp.163.com`、`smtp.qq.com`、`smtp.gmail.com` |
| `SMTP_PORT` | SMTP 端口（SSL 用 465，非 SSL 用 25 或 587） | `465` |
| `SMTP_USER` | 发件人邮箱地址 | `notify@example.com` |
| `SMTP_PASS` | 邮箱授权码（非登录密码，需在邮箱设置中生成） | |
| `NOTIFY_TO` | 管理员收件邮箱（多个用逗号分隔） | `admin@example.com,boss@example.com` |

> 如果不设置这些变量，通知功能自动跳过，不影响正常下单和付款流程。

---

## 第五步：配置小程序代码

### 5.1 更新 `project.config.json`

```json
{
  "appid": "你的-appid",
  "projectname": "你的项目名称"
}
```

### 5.2 上传小程序

1. 在微信开发者工具中打开项目
2. 点击右上角 **上传**
3. 设置版本号和描述
4. 前往 [微信公众平台](https://mp.weixin.qq.com) → **版本管理** → 提交审核

---

## 第六步：部署管理后台 CMS

管理后台有两种部署方式：

### 方案 A：微信云托管 — 推荐（适合国内）

**控制台**：https://cloud.weixin.qq.com/cloudrun

这是最简单的方案。在微信云托管内运行时，服务器使用 **云调用**（无需 `access_token` 的特权 API 调用）。

1. 前往 [微信云托管控制台](https://cloud.weixin.qq.com/cloudrun)
2. 创建新服务
3. 关联 Git 仓库或上传 Docker 镜像
4. 设置环境变量：

| 变量名 | 值 | 是否必需 |
|--------|------|----------|
| `CLOUD_ENV` | 你的云环境 ID | ✅ |
| `JWT_SECRET` | 随机安全字符串（32 字符以上） | ✅ |
| `ADMIN_USERNAME` | 初始管理员用户名（默认：`FairwayBeastAdmin`） | ✅ |
| `ADMIN_PASSWORD_HASH` | 管理员密码的 bcrypt 哈希值 | ✅ |
| `API_PORT` | `80`（微信云托管默认端口） | ✅ |
| `WX_APPID` | **留空** | ❌ 不需要 |
| `WX_APPSECRET` | **留空** | ❌ 不需要 |

5. 更新 `Dockerfile` 端口：

```dockerfile
ENV PORT=80
EXPOSE 80
```

6. 部署服务

### 方案 B：Firebase Hosting + Cloud Run — 适合海外托管

当你想避免微信云托管的域名备案要求，或需要在中国境外托管时，使用此方案。

1. 安装 Firebase CLI：`npm install -g firebase-tools`
2. 执行 `firebase login` 和 `firebase init`
3. 构建 Docker 镜像：

```bash
cd admin
docker build -t fairwaybest-cms .
```

4. 部署到 Cloud Run：

```bash
# 标记并推送到 Google Artifact Registry
docker tag fairwaybest-cms asia-east1-docker.pkg.dev/YOUR_PROJECT/fairwaybest/cms
docker push asia-east1-docker.pkg.dev/YOUR_PROJECT/fairwaybest/cms

# 部署到 Cloud Run
gcloud run deploy fairwaybest-cms \
  --image asia-east1-docker.pkg.dev/YOUR_PROJECT/fairwaybest/cms \
  --region asia-east1 \
  --port 8080 \
  --set-env-vars "CLOUD_ENV=你的云环境ID,JWT_SECRET=你的密钥,ADMIN_USERNAME=你的管理员,ADMIN_PASSWORD_HASH=你的bcrypt哈希,WX_APPID=你的appid,WX_APPSECRET=你的appsecret"
```

5. 部署前端到 Firebase Hosting：

```bash
cd admin
npm run build
firebase deploy --only hosting
```

6. `firebase.json` 会将 `/api/**` 和 `/auth/**` 重写到 Cloud Run，`**` 重写到 `index.html`（SPA）。

**关键区别**：外部部署时，需要设置 `WX_APPID` 和 `WX_APPSECRET` — 服务器会自动通过 `/cgi-bin/stable_token` API 获取并缓存 `access_token`。

### 生成管理员密码哈希

```bash
node -e "const bcrypt=require('bcryptjs'); bcrypt.hash('你的密码', 10).then(h=>console.log(h))"
```

### 创建首个管理员账号

CMS 支持多账号管理。首次使用环境变量中的凭据登录，然后进入 **账号管理** 创建其他账号。

管理员账号存储在 `adminusers` 集合中，角色分为：
- `owner`：可以创建/删除其他账号
- `admin`：标准管理员权限

### 本地开发

```bash
cd admin
cp .env.example .env     # 编辑填入你的配置值
npm install
npm run dev              # 启动 Express 服务器（端口 3001）+ Vite 开发服务器（端口 5173）
```

Vite 开发服务器会将 `/api` 请求代理到 Express 服务器（配置在 `vite.config.ts` 中）。

---

## 第七步：OmiPay 支付集成（可选）

本项目集成了 **OmiPay**（澳洲跨境支付平台），用于微信支付 AUD→CNY 跨境收款。

详细技术文档请参阅 `docs/OMIPAY_INTEGRATION.md`。

### 快速配置

1. 在 [OmiPay](https://www.omipay.com.au) 注册并获取商户凭据
2. 在 `paymentApi` 云函数上设置环境变量（见第四步）
3. 将 `OMIPAY_NOTIFY_URL` 配置为你的 paymentApi 的 HTTP 触发器 URL
4. 如果没有配置凭据，系统将以 **模拟模式** 运行 — 可以创建订单但支付是模拟的

### 支付流程

```
用户 → 小程序 → paymentApi (createPayment) → OmiPay MakeAppletOrder
                                                    ↓
用户 ← wx.requestPayment ← paymentParams ← OmiPay 返回 timeStamp/nonceStr/paySign
                                                    ↓
                                         OmiPay 回调 → paymentApi (handleWebhook) → 更新订单状态
```

---

## 第八步：配置定时任务

系统包含两个需要定期执行的维护功能：

### 自动关闭超时未支付订单

将 `pending_payment` 状态的订单在 30 分钟后自动关闭。

```javascript
// 云函数定时触发器配置：
// 名称：autoCloseExpiredOrders
// Cron：0 */5 * * * *（每 5 分钟）
wx.cloud.callFunction({
  name: 'orderApi',
  data: { action: 'autoCloseExpiredOrders', data: { timeoutMinutes: 30 } }
})
```

### 自动完成已收货订单

将 `received` 状态的订单在 14 天后自动转为 `completed`。

```javascript
// 云函数定时触发器配置：
// 名称：autoCompleteReceivedOrders
// Cron：0 0 2 * * *（每天凌晨 2:00）
wx.cloud.callFunction({
  name: 'orderApi',
  data: { action: 'autoCompleteReceivedOrders', data: { days: 14 } }
})
```

设置定时触发器：**云开发控制台 → 云函数 → orderApi → 触发器 → 添加触发器**。

---

## 重要说明

### 云存储路径

上传的文件存储在微信云存储中，路径规范如下：

| 路径模式 | 内容 |
|----------|------|
| `product_images/{productId}/main/*.webp` | 商品主图 |
| `product_images/{productId}/desc/*.webp` | 商品详情图（富文本） |
| `ad_images/*.webp` | 首页轮播广告图 |
| `category_icons/*.webp` | 分类图标 |
| `avatars/{openid}_*.jpg` | 用户头像 |

管理后台使用 `sharp` 库自动将图片转换为 WebP 格式（85% 质量）。

### `cloud://` URL

数据库中所有文件引用都以 `cloud://` 文件 ID 形式存储（例如 `cloud://cloud1-xxx.636c-cloud1-xxx-1234567890/product_images/1/main/image.webp`）。小程序和管理后台都会在运行时将其解析为临时 HTTPS URL。

### 服务端缓存

管理后台服务器实现了多层缓存：
- **URL 缓存**：`cloud://` → HTTPS URL 映射（10 分钟 TTL）
- **响应缓存**：商品列表（2 分钟）、分类（5 分钟）、统计（1 分钟）、订单（10 秒）、用户（15 秒）
- **客户端 SWR**：浏览器级别的 stale-while-revalidate 缓存（10 分钟过期时间）

### 小程序性能优化

- **batchInit**：应用启动时单次云函数调用返回所有商品、广告、分类、品牌、标签和公告，并预解析图片 URL
- **wx.storage 缓存**：batchInit 结果缓存在本地存储（30 分钟 TTL），可在冷启动时快速恢复
- **预加载**：`cloudData.preloadInit()` 在 `onLaunch` 中与用户登录并发执行

### 微信云托管 vs 外部托管

| 特性 | 微信云托管 | 外部托管（Firebase/AWS 等） |
|------|------------|---------------------------|
| `access_token` 管理 | 不需要（云调用自动处理） | 需要（`WX_APPID` + `WX_APPSECRET`） |
| 域名 ICP 备案 | 自定义域名需要 | 不需要 |
| 到微信 API 的网络 | 内部低延迟 | 公网 |
| Dockerfile `PORT` | `80` | `8080`（Cloud Run 默认） |

### 安全检查清单

- [ ] 将 `JWT_SECRET` 改为强随机值（至少 32 个字符）
- [ ] 设置强管理员密码并生成 bcrypt 哈希
- [ ] 永远不要将 `.env` 文件提交到版本控制（`.gitignore` 已配置）
- [ ] 保密 `AppSecret` — 只存储在环境变量中
- [ ] OmiPay `OMIPAY_SECRET_KEY` 绝不能暴露给客户端
- [ ] 所有数据库集合使用"仅创建者可读写"权限
- [ ] 生产环境检查并更新 `OMIPAY_NOTIFY_URL`

### 常见问题

| 问题 | 原因 | 解决方案 |
|------|------|----------|
| 云函数返回 `errcode: 87014` | 云环境 ID 不匹配 | 确认 `CLOUD_ENV` 与实际云环境一致 |
| 管理后台显示 "Cloud function error: 40001" | `access_token` 无效或过期 | 确保 `WX_APPID` 和 `WX_APPSECRET` 正确（仅外部托管时） |
| 图片显示 403 错误 | 临时 URL 过期 | 系统会自动重新解析 URL；清除浏览器缓存或等待缓存过期 |
| 小程序登录失败 | 云环境未初始化 | 检查 `app.js` 中的云环境 ID 是否与控制台一致 |
| CMS 上传失败 | 缺少 `WX_APPID`/`WX_APPSECRET` 环境变量 | 外部托管时需要设置这些变量 |
| 数据库集合未找到 | 集合未创建 | 在云开发控制台手动创建（见第三步） |
| OmiPay 返回 "FAIL" | 商户凭据缺失或错误 | 检查 `paymentApi` 环境变量；没有凭据时系统会回退到模拟模式 |

### 复用到新项目时需要修改的内容

1. 修改 `project.config.json` 中的 `appid`
2. 更新 `miniprogram/app.js` 中的云环境 ID
3. 修改管理后台 `.env` 中的 `CLOUD_ENV`
4. 更新 `project.config.json` 中的 `projectname`
5. 更新 `miniprogram/app.json` → `window.navigationBarTitleText` 中的应用标题
6. 更新 `checkout/index.js` 和 `order-detail/index.js` 中的默认自提地址（搜索 `Orion Rd`）
7. 更新 `orderApi/index.js` 中的订单号前缀（默认：`FW`）
8. 更新支付页面中剪贴板复制的品牌名称 `FairwayBeast`
9. 更换云环境后重新部署所有云函数
10. 在新云环境中创建数据库集合（第三步）

---

## 快速参考：控制台地址

| 控制台 | 地址 | 用途 |
|--------|------|------|
| 微信公众平台 | https://mp.weixin.qq.com | 小程序管理、AppID/AppSecret、版本审核 |
| 微信开发者工具 | （桌面应用） | 代码编辑、云函数部署、调试 |
| 微信云托管 | https://cloud.weixin.qq.com/cloudrun | CMS Docker 部署（方案 A） |
| 云开发控制台 | 通过 微信开发者工具 → 云开发 | 数据库、云函数、存储、环境管理 |

---

## 许可证

私有项目，保留所有权利。
