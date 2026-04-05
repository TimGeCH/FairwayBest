# OmiPay 支付集成可行性研究报告

> FairwayBest 微信小程序 × OmiPay (澳大利亚认证支付平台)
> 研究日期: 2026-03-14 | 修订: 2026-04-05 (v7 — 新增订单详情支付信息、配货单双币显示、超时关单、退款追踪)
> 基于: [OmiPay Web API v2.0 完整在线文档](https://www.omipay.net/Help/API_new.html)（用户手动提取全文）+ Word 文档 v2.06.1 修订记录

---

## 一、研究结论摘要

| # | 问题 | 结论 | 说明 |
|---|------|------|------|
| 1 | 是否支持澳币银行卡直接支付 | ⚠️ **待验证** | 公开文档未列出 `CREDITCARD`，但 Word v2.06.1 修订记录(2018-10-25)明确提及"Visa/Master卡支付接口"。极可能是 `MakeOnlineOrder` 的隐藏 platform 值，需商户号实测 |
| 2 | 微信支付后转澳币进入 OmiPay | ✅ 完全支持 | 核心功能：用户微信钱包付 CNY → OmiPay 汇率换算 → AUD 结算到商户澳洲银行账户 |
| 3 | Admin CMS 适配 | ✅ 可行 | 需增加 OmiPay 订单号、汇率、CNY/AUD 双金额、支付状态同步、退款管理 |
| 4 | 是否支持沙盒/模拟测试 | ⚠️ 官方未提供沙盒 | 文档中无 Sandbox。我们实现本地 Mock 模式 + 小额真实测试 |

---

## 二、OmiPay 平台概述

### 2.1 公司背景
- **公司**: OmiPay Pty Ltd，总部悉尼
- **资质**: 持有澳大利亚金融服务牌照 (AFSL)，受 AUSTRAC 和 ASIC 监管
- **联系**: +61 2 9261 0979 / info@omipay.com.au
- **结算周期**: T+0 / T+1 / T+2 / T+3

### 2.2 API 规格
| 项目 | 规格 |
|------|------|
| 传输协议 | HTTPS |
| 数据格式 | JSON / UTF-8 |
| 签名算法 | MD5 |
| 币种 | AUD 和 CNY |
| 时区 | EST（澳洲东部标准时间） |
| 超时 | 5 分钟 |
| API 域名 | `omipay.com.au`（澳洲）/ `omipay.com.cn`（中国） |

### 2.3 支付平台完整列表

| 平台 | `platform` 参数值 | 说明 | 文档状态 |
|------|-------------------|------|---------|
| 微信支付 | `WECHATPAY` | 跨境 CNY→AUD | ✅ 文档明确列出 |
| 支付宝 | `ALIPAY` | 跨境 CNY→AUD | ✅ 文档明确列出 |
| 银联国际 | `UPI` | UnionPay International | ✅ 文档明确列出 |
| 支付宝在线 | `ALIPAYONLINE` | 线上支付场景 | ✅ 文档明确列出 |
| Alipay+ | `ALIPAYPLUS` | 东南亚等地区钱包 | ✅ 文档明确列出 |
| POLi | `POLI` | 澳洲在线网银（仅 MakeOnlineOrder，> A$1.00） | ✅ 文档明确列出 |
| **信用卡** | **`CREDITCARD`** (推测) | **Visa/Master 卡支付 AUD** | **⚠️ Word修订记录提及，公开文档未列出，待实测** |

> **关于信用卡**：公开在线文档的参数表中未显式列出 `CREDITCARD`。但 Word 版文档(v2.06.1)的 2018-10-25 修订记录明确写有"添加 Visa/Master 卡支付接口"。这表明该功能可能以隐藏枚举值的形式存在于 `MakeOnlineOrder` 接口中，需商户号开通后实测验证。

### 2.4 完整 API 接口列表

| 接口 | 端点 | 支持的 platform | 我们需要 |
|------|------|----------------|---------|
| 获取汇率 | `GetExchangeRate` | — | ✅ |
| 查询订单 | `QueryOrder` | — | ✅ |
| 支付通知 | Webhook (notify_url) | — | ✅ |
| 二维码下单 | `MakeQROrder` | WECHATPAY / ALIPAY / UPI | — |
| JSAPI下单 | `MakeJSAPIOrder` | (跨平台) | — |
| 线上下单 | `MakeOnlineOrder` | ALIPAYONLINE / ALIPAYPLUS / WECHATPAY / POLI / **CREDITCARD?** | **⚠️ 卡支付待验证** |
| APP下单 | `MakeAPPOrder` | ALIPAYONLINE / WECHATPAY | — |
| 扫码下单 | `MakeScanOrder` | (微信/支付宝/云闪付付款码) | — |
| **小程序下单** | **`MakeAppletOrder`** | **WECHATPAY（仅微信）** | **✅ 核心** |
| 退款 | `Refund` | — | ✅ |
| 查询退款 | `QueryRefund` | — | ✅ |

---

## 三、问题详细分析

### 3.1 问题一：是否支持澳大利亚银行卡直接支付澳币？

**结论：⚠️ 待验证 — 有限支持的可能性很高**

#### 层面一：公开文档分析（文本层面）

所有下单接口 `platform` 参数中，**无任何接口显式列出** `CREDITCARD`：

| 接口 | 文档列出的 platform |
|------|-------------------|
| MakeQROrder | `WECHATPAY` / `ALIPAY` / `UPI` |
| MakeJSAPIOrder | (无 platform 参数) |
| MakeOnlineOrder | `ALIPAYONLINE` / `ALIPAYPLUS` / `WECHATPAY` / `POLI` |
| MakeAPPOrder | `ALIPAYONLINE` / `WECHATPAY` |
| MakeScanOrder | (无 platform 参数) |
| MakeAppletOrder | `WECHATPAY`（仅微信） |

#### 层面二：修订记录与业务逻辑分析

但有充分理由认为 `CREDITCARD` 是 `MakeOnlineOrder` 的一个**未公开文档化的 platform 枚举值**：

| 证据 | 内容 | 可信度 |
|------|------|--------|
| Word v2.06.1 修订记录 | 2018-10-25 明确写有"添加 Visa/Master 卡支付接口" | ✅ 一手文档 |
| OmiPay 营销页面 | 展示 Visa/Mastercard 品牌标识 | ⚠️ 营销材料 |
| 接口逻辑推理 | `MakeOnlineOrder` 是通用"跳转类"网关，返回 `pay_url`。信用卡输入天然需要跳转到托管页面，契合此接口模式 | ✅ 合理推断 |
| `POLI` 先例 | `POLI` 也是后来新增的 platform 值，且只在请求示例中出现（不在参数表描述里），说明 OmiPay 文档有"参数表滞后于实际支持"的历史 | ✅ 文档规律 |

#### 结论与行动方案

```
如果 MakeOnlineOrder + platform=CREDITCARD 返回 pay_url  →  ✅ 有限支持
    ├── 仅限 MakeOnlineOrder 接口（非 MakeAppletOrder）
    ├── 小程序内需通过 <web-view> 跳转完成
    ├── currency 必须为 AUD（卡支付不走跨境汇率）
    └── 用户在 OmiPay 托管页面输入卡号

如果返回错误（如 PARAMETER_INVALID） →  ❌ 不支持
    └── 备选方案：另接 Stripe Australia / Square
```

**关键区分**：
- **`MakeAppletOrder`（小程序原生）**：100% 不支持银行卡，只能微信支付
- **`MakeOnlineOrder` + `<web-view>`**：可能支持，需实测

#### 验证脚本

获取商户号后，用以下脚本一键验证：

```javascript
const crypto = require('crypto');
const https = require('https');

const M_NUMBER = 'YOUR_M_NUMBER';
const SECRET_KEY = 'YOUR_SECRET_KEY';

const timestamp = Date.now();
const nonce_str = crypto.randomBytes(16).toString('hex');
const raw = `${M_NUMBER}&${timestamp}&${nonce_str}&${SECRET_KEY}`;
const sign = crypto.createHash('md5').update(raw).digest('hex').toUpperCase();

const params = new URLSearchParams({
  m_number: M_NUMBER,
  timestamp: String(timestamp),
  nonce_str,
  sign,
  order_name: 'CreditCard_Test',
  currency: 'AUD',
  amount: '100',                              // A$1.00
  out_order_no: `CCTEST_${Date.now()}`,
  notify_url: 'https://your-domain.com/api/payment/webhook',
  return_url: 'https://your-domain.com/payment/success',
  type: 'wap',
  platform: 'CREDITCARD',                     // The hidden value to test
});

const url = `https://www.omipay.com.au/omipay/api/v2/MakeOnlineOrder?${params}`;

https.get(url, (res) => {
  let data = '';
  res.on('data', (chunk) => (data += chunk));
  res.on('end', () => {
    const result = JSON.parse(data);
    console.log('=== CREDITCARD Platform Test ===');
    console.log(JSON.stringify(result, null, 2));
    if (result.return_code === 'SUCCESS' && result.pay_url) {
      console.log('\n✅ CREDITCARD SUPPORTED! pay_url:', result.pay_url);
    } else {
      console.log('\n❌ CREDITCARD NOT SUPPORTED:', result.error_code, result.error_msg);
    }
  });
});
```

> **测试结果决定后续路线**：返回 `pay_url` → 实现 web-view 卡支付；返回错误 → 放弃或另接 Stripe。

**其他 AUD 支付选项**：
- **`POLI`（澳洲网银）**：已确认支持，用户通过银行网银直接转账 AUD。但仅限 `MakeOnlineOrder` + 浏览器场景，同样需 `<web-view>` 集成。金额必须 > A$1.00。

### 3.2 问题二：微信支付后转澳币进入 OmiPay？

**结论：✅ 完全支持**

通过 `MakeAppletOrder` 接口在小程序内唤起微信支付，用户以 CNY 付款，OmiPay 按实时汇率换算后以 AUD 结算到商户澳洲银行账户。

**`QueryOrder` 返回字段**（在线文档已确认）：
```json
{
  "return_code": "SUCCESS",
  "result_code": "PAID",
  "out_order_no": "FW20260314...",
  "currency": "AUD",
  "amount": 100,              // AUD 金额（分），A$1.00
  "pay_currency": "CNY",
  "pay_amount": 561,           // CNY 金额（分），¥5.61
  "platform": "WECHATPAY",
  "order_time": "20261227105530",
  "pay_time": "20261227105602",
  "exchange_rate": "650000000"  // 汇率 × 10^8
}
```

> 注意：在线文档中 CNY 字段名为 `pay_amount`（非 PDF 旧版的 `cny_amount`），支付货币为 `pay_currency`。

### 3.3 问题三：Admin CMS 如何适配？

#### 数据模型扩展 (orders 集合)
```javascript
{
  // ... 现有字段 ...

  // OmiPay 支付信息
  omipay: {
    orderNo: '',           // OmiPay 订单号 (32 chars)
    outOrderNo: '',        // 我们的订单号 → out_order_no
    paymentStatus: '',     // READY / PAYING / PAID / CLOSED / CANCELLED / FAILED
    platform: '',          // WECHATPAY
    amountAUD: 0,          // amount (分)
    amountCNY: 0,          // pay_amount (分)
    payCurrency: '',       // pay_currency
    exchangeRate: 0,       // exchange_rate (× 10^8)
    orderTime: '',         // yyyyMMddHHmmss
    payTime: '',           // yyyyMMddHHmmss
    refundNo: '',          // 退款单号
    refundStatus: '',      // 退款状态
    refundAmount: 0,       // 退款金额 AUD（分）
  }
}
```

#### 订单状态映射
| OmiPay 状态 | 我们的状态 | 说明 |
|-------------|-----------|------|
| `READY` | `pending_payment` | 已创建，等待付款 |
| `PAYING` | `pending_payment` | 用户正在支付（输入密码） |
| `PAID` | `paid` | 支付成功 → Webhook 自动更新 |
| `CLOSED` | `paid` (已结算) | OmiPay 已结算到商户账户 |
| `CANCELLED` | `cancelled` | 订单取消 |
| `FAILED` | `pending_payment` | 支付失败，可重试 |

#### Admin CMS 扩展清单
| 功能 | 改动 |
|------|------|
| 订单详情模态框 | 新增"支付信息"卡片：OmiPay 单号、AUD/CNY 金额、汇率、支付时间 |
| 打印配货单 | AUD/CNY 双币显示 |
| 确认付款 | Webhook 自动 + 管理员手动 QueryOrder |
| 退款 | 新增"退款"按钮 → Refund API |
| 退款状态 | 跟踪退款流程（Applied → Cleared） |

### 3.4 问题四：是否支持模拟/沙盒测试？

**结论：⚠️ 文档中无 Sandbox**

| 层级 | 方式 | 说明 |
|------|------|------|
| Level 1: Mock | 本地模拟 | 不调 OmiPay，模拟全流程 |
| Level 2: 小额 | amount=1 | A$0.01 真实支付测试 |
| Level 3: 客服 | 询问测试号 | 注册后联系 OmiPay |

---

## 四、MakeAppletOrder 完整接口文档（小程序支付 — 核心）

> 以下内容 100% 来自在线文档原文，无推测。

### 4.1 接口信息

| 项目 | 值 |
|------|---|
| **接口名称** | 微信小程序支付 |
| **端点** | `https://www.omipay.com.au/omipay/api/v2/MakeAppletOrder` |
| **备用域名** | `https://www.omipay.com.cn/omipay/api/v2/MakeAppletOrder` |
| **说明** | 如果商家有微信小程序，调用此 API 完成付款 |

### 4.2 请求参数

| 字段名 | 变量名 | 类型 | 必传 | 示例 | 说明 |
|--------|--------|------|------|------|------|
| 订单名称 | `order_name` | String | ✅ | 测试商品 | 商品或交易描述 |
| 货币 | `currency` | String | ✅ | AUD | 下单货币 |
| 金额 | `amount` | int | ✅ | 100 | 最小货币单位（100 = A$1.00） |
| 通知地址 | `notify_url` | String | ✅ | | 支付成功回调 URL |
| 订单编号 | `out_order_no` | String | ✅ | | 外部订单号，需唯一 |
| 支付平台 | `platform` | String | ✅ | WECHATPAY | 目前仅支持微信 |
| 门店编号 | `o_number` | String | — | 01 | 非必传 |
| **小程序AppId** | **`app_id`** | String | ✅ | wx20oq811f9q | 微信小程序 AppId |
| **微信OpenID** | **`customer_id`** | String | ✅ | o89hJw3wUb | 用户的微信 OpenID |

> **关键参数名纠正**：
> - OpenID 参数名是 **`customer_id`**（非 `openid`）
> - AppID 参数名是 **`app_id`**（非 `appid`）

### 4.3 成功返回

| 字段名 | 变量名 | 类型 | 说明 |
|--------|--------|------|------|
| 状态码 | `return_code` | String | `SUCCESS` |
| 订单编号 | `order_no` | String | 32 位 OmiPay 订单编号 |
| 时间戳 | `timeStamp` | String | → `wx.requestPayment` |
| 随机字符串 | `nonceStr` | String | → `wx.requestPayment` |
| package | `package` | String | → `wx.requestPayment` |
| 签名字段 | `signType` | String | → `wx.requestPayment` |
| 签名 | `paySign` | String | → `wx.requestPayment` |

**成功返回示例**：
```json
{
  "return_code": "SUCCESS",
  "order_no": "AL1711206265142031",
  "timeStamp": "15318550943",
  "nonceStr": "be2f13be2f13be2f13be2f13",
  "package": "000030-20171120182411-0000",
  "signType": "MD5",
  "paySign": "13C8DD13C8DD13C8DD13C8DD"
}
```

### 4.4 失败返回

| 错误码 | 说明 |
|--------|------|
| `PARAMETER_INVALID` | 参数缺失或类型不正确 |
| `SIGN_TIMEOUT` | 时间戳超时 |
| `MERCHANTNO_INVALID` | 商户编号错误 |
| `SIGN_ERROR` | 签名验证失败 |
| `SYSTEM_ERROR` | 服务器错误 |
| `PERMISSION_ERROR` | 权限错误 |

### 4.5 集成前置步骤（文档原文）

1. 在微信公众平台 (mp.weixin.qq.com) 申请小程序，所有者须与商户机构一致
2. 完成微信认证，获得小程序 AppId
3. 将 AppId 提供给 OmiPay
4. 开始技术集成

### 4.6 请求示例

```
https://www.omipay.com.au/omipay/api/v2/MakeAppletOrder?
  amount=1
  &order_name=aaaa
  &out_order_no=SEORD000012
  &nonce_str=uXWTAw0g3q5HOHjdZW4opDbfp1a7dBOI
  &m_number=000034
  &platform=WECHATPAY
  &notify_url=baidu.com
  &timestamp=1513242617000
  &sign=1266C828F67A1C5BD0DC0203405D4480
  &currency=AUD
  &app_id=wx20u82a9
  &customer_id=o98c8sq9xz0
```

---

## 五、技术集成方案

### 5.1 架构设计

```
┌──────────────────────────────────────────────────────────┐
│                       微信小程序                           │
│                                                          │
│  付款页 → 选择"微信支付"                                  │
│       │                                                  │
│       ▼                                                  │
│  云函数 paymentApi                                        │
│  (或 Express → OmiPay)                                   │
│       │                                                  │
│       ▼                                                  │
│  wx.requestPayment({                                     │
│    timeStamp: res.timeStamp,                             │
│    nonceStr:  res.nonceStr,                              │
│    package:   res.package,                               │
│    signType:  res.signType,                              │
│    paySign:   res.paySign                                │
│  })                                                      │
│                                                          │
└──────────────────────────────────────────────────────────┘
            │
            ▼
┌──────────────────────────────────────────────────────────┐
│              Express 中间层 / 云函数                       │
│                                                          │
│  1. 生成签名 (m_number & timestamp & nonce_str & secret) │
│  2. 调用 MakeAppletOrder                                 │
│     → app_id = wx3d933f10f8a45d39                        │
│     → customer_id = 用户 openid                          │
│     → amount = 订单金额(分)                               │
│     → out_order_no = 我们的订单号                          │
│     → notify_url = 公网回调地址                            │
│  3. 返回 timeStamp/nonceStr/package/signType/paySign     │
│                                                          │
│  POST /api/payment/webhook ← OmiPay 回调                 │
│     → 验证签名                                            │
│     → 更新 orders 状态                                    │
│                                                          │
└──────────────────────────────────────────────────────────┘
            │
            ▼
┌──────────────────────────────────────────────────────────┐
│              OmiPay (omipay.com.au)                       │
│                                                          │
│  MakeAppletOrder → 返回支付参数                           │
│  Webhook (notify_url) → 通知支付结果                      │
│  QueryOrder → 主动查询状态                                │
│  GetExchangeRate → 汇率                                  │
│  Refund / QueryRefund → 退款                             │
│                                                          │
│              ↓ AUD 结算                                   │
│       商户澳洲银行账户                                    │
└──────────────────────────────────────────────────────────┘
```

### 5.2 银行卡支付 Web-View 方案（待 CREDITCARD 验证通过后启用）

> 此方案仅在验证 `platform=CREDITCARD` 可用后实施。

#### 架构

```
┌──────────────────────────────────────────────────────────────┐
│                      微信小程序                                │
│                                                              │
│  付款页 → 选择"银行卡支付 (AUD)"                              │
│       │                                                      │
│       ▼                                                      │
│  wx.cloud.callFunction('paymentApi', {                       │
│    method: 'CARD',                                           │
│    orderId: '...'                                            │
│  })                                                          │
│       │                                                      │
│       ▼                                                      │
│  获得 pay_url → 保存到页面 data                               │
│       │                                                      │
│       ▼                                                      │
│  wx.navigateTo('/pages/webpay/index?url={{pay_url}}')        │
│       │                                                      │
│       ▼                                                      │
│  ┌──────────────────────────────────────────────────────┐    │
│  │  <web-view src="{{payUrl}}" bindmessage="onMsg" />  │    │
│  │                                                      │    │
│  │  OmiPay 托管收银页面                                  │    │
│  │  ┌──────────────────────────────────┐                │    │
│  │  │  Card Number: [________________]  │                │    │
│  │  │  Expiry:  [__/__]  CVV: [___]    │                │    │
│  │  │  [       Pay A$XX.XX       ]     │                │    │
│  │  └──────────────────────────────────┘                │    │
│  │                                                      │    │
│  │  支付完成 → 跳转 return_url                           │    │
│  └──────────────────────────────────────────────────────┘    │
│       │                                                      │
│       ▼                                                      │
│  return_url 检测 → 关闭 web-view → 跳转支付结果页            │
│                                                              │
└──────────────────────────────────────────────────────────────┘
         │
         ▼  (同时)
┌──────────────────────────────────────────────────────────────┐
│  OmiPay POST notify_url → 服务端验签 → 更新订单状态           │
└──────────────────────────────────────────────────────────────┘
```

#### 关键技术要点

| 项目 | 说明 |
|------|------|
| **接口** | `MakeOnlineOrder`（不是 `MakeAppletOrder`） |
| **platform** | `CREDITCARD`（待验证的隐藏值） |
| **currency** | 必须 `AUD`（卡支付直收澳币，不走 CNY 汇率转换） |
| **type** | `wap`（移动端浏览器模式） |
| **小程序端** | `<web-view>` 组件加载 `pay_url` |
| **域名白名单** | 需在小程序后台"业务域名"中添加 `omipay.com.au` |
| **return_url** | 支付完成后浏览器跳转地址，用于 web-view 内检测支付完成 |
| **notify_url** | 服务端回调，以此为准更新订单状态 |

#### 小程序 web-view 支付页面

```javascript
// pages/webpay/index.js
Page({
  data: { payUrl: '' },

  onLoad(options) {
    if (options.url) {
      this.setData({ payUrl: decodeURIComponent(options.url) });
    }
  },

  onMsg(e) {
    // web-view postMessage (if OmiPay page supports it)
    console.log('web-view message:', e.detail);
  }
});
```

```xml
<!-- pages/webpay/index.wxml -->
<web-view src="{{payUrl}}" bindmessage="onMsg" />
```

#### 支付方式路由（服务端）

```javascript
async function createPayment(order, paymentMethod) {
  const signParams = generateOmipaySign(M_NUMBER, SECRET_KEY);

  if (paymentMethod === 'WECHAT') {
    // Path A: native WeChat Pay via MakeAppletOrder
    const res = await callOmiPay('MakeAppletOrder', {
      ...signParams,
      order_name: order.orderName,
      currency: 'AUD',
      amount: order.totalAmountCents,
      out_order_no: order.orderNo,
      notify_url: NOTIFY_URL,
      platform: 'WECHATPAY',
      app_id: WECHAT_APP_ID,
      customer_id: order.buyerOpenid,    // NOT "openid"
    });
    return { type: 'wx_payment', data: res };

  } else if (paymentMethod === 'CARD') {
    // Path B: credit card via MakeOnlineOrder + web-view
    const res = await callOmiPay('MakeOnlineOrder', {
      ...signParams,
      order_name: order.orderName,
      currency: 'AUD',
      amount: order.totalAmountCents,
      out_order_no: order.orderNo,
      notify_url: NOTIFY_URL,
      return_url: `${BASE_URL}/payment/card-return?orderNo=${order.orderNo}`,
      type: 'wap',
      platform: 'CREDITCARD',
    });
    return { type: 'web_view', payUrl: res.pay_url };

  } else if (paymentMethod === 'POLI') {
    // Path C: Australian online banking
    const res = await callOmiPay('MakeOnlineOrder', {
      ...signParams,
      order_name: order.orderName,
      currency: 'AUD',
      amount: Math.max(101, order.totalAmountCents), // min A$1.01
      out_order_no: order.orderNo,
      notify_url: NOTIFY_URL,
      return_url: `${BASE_URL}/payment/poli-return?orderNo=${order.orderNo}`,
      type: 'wap',
      platform: 'POLI',
    });
    return { type: 'web_view', payUrl: res.pay_url };
  }
}
```

### 5.3 签名工具

```javascript
const crypto = require('crypto');

function generateOmipaySign(m_number, secret_key) {
  const timestamp = Date.now();
  const nonce_str = crypto.randomBytes(16).toString('hex');
  const raw = `${m_number}&${timestamp}&${nonce_str}&${secret_key}`;
  const sign = crypto.createHash('md5').update(raw).digest('hex').toUpperCase();
  return { m_number, timestamp, nonce_str, sign };
}

function verifyOmipaySign(data, m_number, secret_key) {
  const raw = `${m_number}&${data.timestamp}&${data.nonce_str}&${secret_key}`;
  const expected = crypto.createHash('md5').update(raw).digest('hex').toUpperCase();
  return expected === data.sign;
}
```

### 5.4 小程序端完整支付流程（微信原生支付）

```
步骤 1: 用户在付款页点击"微信支付"
步骤 2: 小程序调用云函数 paymentApi（或 Express 端点）
        传入: orderId, openid
步骤 3: 服务端生成签名，调用 OmiPay MakeAppletOrder
        传入: app_id, customer_id(=openid), amount, out_order_no, notify_url
步骤 4: OmiPay 返回 timeStamp/nonceStr/package/signType/paySign
步骤 5: 服务端将这 5 个参数返回给小程序
步骤 6: 小程序调用 wx.requestPayment({
          timeStamp, nonceStr, package, signType, paySign,
          success() { ... },
          fail() { ... }
        })
步骤 7: 微信支付收银台弹出，用户确认支付 (CNY)
步骤 8: 支付成功 → OmiPay POST notify_url 回调（重试最多 3 次）
步骤 9: 服务端验签，更新 orders 状态为 paid，保存汇率信息
步骤 10: 小程序 wx.requestPayment success 回调 → 跳转成功页
         (以服务端状态为准，前端回调仅用于 UI 跳转)
```

### 5.5 Webhook 回调处理

OmiPay 支付成功后 POST 到 `notify_url`，参数：

| 字段 | 类型 | 说明 |
|------|------|------|
| `nonce_str` | String | 随机串 |
| `timestamp` | Long | 时间戳 |
| `sign` | String | 签名 |
| `order_no` | String | OmiPay 订单号 |
| `out_order_no` | String | 我们的订单号 |
| `currency` | String | AUD |
| `amount` | int | AUD 金额（分） |
| `order_time` | String | 创建时间 yyyyMMddHHmmss |
| `pay_time` | String | 支付时间 yyyyMMddHHmmss |
| `exchange_rate` | int | 汇率 × 10^8 |
| `pay_currency` | String | CNY |
| `pay_amount` | int | CNY 金额（分） |

**必须返回**：`{ "return_code": "SUCCESS" }`

```javascript
app.post('/api/payment/webhook', async (req, res) => {
  const data = req.body;

  if (!verifyOmipaySign(data, OMIPAY_M_NUMBER, OMIPAY_SECRET_KEY)) {
    return res.json({ return_code: 'FAIL' });
  }

  // 根据 out_order_no 查找并更新订单
  // 防重复：已 paid 则直接返回 SUCCESS
  // 更新: status → paid, 保存 omipay 支付信息

  res.json({ return_code: 'SUCCESS' });
});
```

---

## 六、商户注册前置条件

### 6.1 注册流程
1. 访问 [OmiPay 商户注册](https://www.omipay.net/AU/register.html)
2. 填写公司信息 (ABN / ACN)
3. 提交资质审核
4. 获取 `m_number` + `secret_key`
5. **将小程序 AppId 提供给 OmiPay**（文档明确要求的步骤）
6. 配置 `notify_url` 回调地址

### 6.2 必须的信息
| 项目 | 值 |
|------|---|
| ABN/ACN | 澳洲商业注册号 |
| 银行账户 | BSB + Account Number |
| 小程序 AppID | `wx3d933f10f8a45d39` |
| 回调域名 | 公网 HTTPS |

---

## 七、开发进度 & 计划

### 已完成的功能 ✅（2026-03-29）

#### 1. 云函数 `paymentApi`（新建）

| 文件 | 说明 |
|------|------|
| `cloudfunctions/paymentApi/index.js` | 核心支付云函数 |
| `cloudfunctions/paymentApi/package.json` | 依赖配置 |

支持的 action：

| Action | 功能 | Mock 支持 |
|--------|------|-----------|
| `createPayment` | 小程序调用 → MakeAppletOrder → 返回 wx.requestPayment 参数 | ✅ 弹窗模拟 |
| `queryPaymentStatus` | 查询支付状态，同步 QueryOrder 结果 | ✅ 本地状态 |
| `getExchangeRate` | 获取 AUD→CNY 实时汇率 | ✅ 返回 4.75 |
| `webhook` | 接收 OmiPay POST 回调，验签后更新订单 | — |
| `adminQueryOmipay` | Admin 查询/Mock 确认支付 | ✅ mockConfirm |
| `adminRefund` | Admin 退款（Refund API） | ✅ 模拟退款 |
| `queryRefund` | 查询退款状态（QueryRefund API） | ✅ 返回本地状态 |

**Mock 模式**：当环境变量 `OMIPAY_M_NUMBER` 或 `OMIPAY_SECRET_KEY` 为空时自动启用，无需商户号即可全流程测试。

#### 2. Express 支付路由（新增 7 个端点）

| 路由 | 方法 | 说明 |
|------|------|------|
| `/api/payment/exchange-rate` | GET | 获取汇率 |
| `/api/payment/query` | POST | Admin 查询 OmiPay 状态 |
| `/api/payment/mock-confirm` | POST | Admin Mock 模拟支付成功 |
| `/api/payment/refund` | POST | Admin 发起退款 |
| `/api/payment/query-refund` | POST | Admin 查询退款状态 |
| `/api/payment/webhook` | POST | OmiPay 回调入口（公网部署后使用） |
| `/api/orders/auto-close-expired` | POST | 自动关闭超时未付款订单 |

文件：`admin/server/index.js`

#### 3. 小程序付款页改造

| 文件 | 改动 |
|------|------|
| `miniprogram/pages/payment/index.js` | **完全重写** — 接入 createPayment → wx.requestPayment，Mock 弹窗模拟，支付失败轮询，实时汇率 |
| `miniprogram/pages/payment/index.wxml` | **更新** — 新增汇率提示、支付方式描述、CNY 预估金额 |
| `miniprogram/pages/payment/index.wxss` | **更新** — 新增汇率卡片、方式描述等样式 |
| `miniprogram/utils/cloud-data.js` | **新增** — `createPayment()` / `queryPaymentStatus()` / `getExchangeRate()` |

#### 4. 订单数据模型扩展

| 文件 | 改动 |
|------|------|
| `cloudfunctions/orderApi/index.js` | 用户下单和管理员代客下单时增加 `omipay: null` 初始字段；新增 `autoCloseExpiredOrders` action |

#### 5. Admin CMS 支付管理

| 文件 | 改动 |
|------|------|
| `admin/src/api/index.ts` | 新增 `OmipayInfo` 接口、`fetchExchangeRate` / `queryOmipayStatus` / `mockConfirmPayment` / `refundOrder` / `queryRefundStatus` / `autoCloseExpiredOrders` 函数 |
| `admin/src/pages/Orders.tsx` | 订单详情模态框新增「支付信息 · OmiPay」面板、「模拟支付成功」按钮、「申请退款」按钮、「刷新退款状态」按钮；配货单打印增加 AUD/CNY 双币显示 |

#### 6. 小程序订单详情页支付信息（v7 新增）

| 文件 | 改动 |
|------|------|
| `miniprogram/pages/order-detail/index.js` | 新增支付信息（omipayDisplay）格式化、「去付款」跳转 |
| `miniprogram/pages/order-detail/index.wxml` | 新增支付信息卡片（AUD/CNY 金额、汇率、退款状态）、「去付款」按钮 |
| `miniprogram/pages/order-detail/index.wxss` | 新增支付信息相关样式 |

---

### 未完成 / 待办事项 📋

#### Phase 0: 商户注册 & CREDITCARD 验证（需要你操作）

- [ ] **注册 OmiPay 商户** → 获取 `m_number` + `secret_key`
  - 网址: https://www.omipay.net/AU/register.html
  - 需要: ABN/ACN + 澳洲银行账户
- [ ] **将小程序 AppId 提供给 OmiPay**（`wx3d933f10f8a45d39`）
- [ ] 运行 3.1 节中的 CREDITCARD 验证脚本
- [ ] 根据结果决定是否实施 web-view 卡支付方案

#### Phase 2: 配置环境变量 & 真实接入（需要你操作 + 我配合）

- [ ] **配置云函数环境变量**（见下方"环境变量配置"章节）
- [ ] 在微信开发者工具中右键 `cloudfunctions/paymentApi` → **"上传并部署: 云端安装依赖"**
- [ ] 同时部署 `cloudfunctions/orderApi`（包含新增的 autoCloseExpiredOrders）
- [ ] 小程序后台添加业务域名白名单: `omipay.com.au`
- [ ] 部署 Webhook — 确保 `OMIPAY_NOTIFY_URL` 指向公网可访问的 HTTPS 地址
- [ ] 配置定时触发器调用 `autoCloseExpiredOrders`（建议每 10 分钟执行一次）
- [ ] 微信支付小额测试 (amount=1, A$0.01)

#### Phase 3: 增强功能

- [x] 打印配货单中增加 AUD/CNY 双币显示 ✅
- [x] 超时自动关闭未付款订单 ✅
- [x] 退款状态跟踪（QueryRefund） ✅
- [x] 小程序订单详情页支付信息 & 「去付款」按钮 ✅
- [ ] 支付对账工具
- [ ] POLi 网银支付（如有需求）
- [ ] web-view 卡支付（如 CREDITCARD 验证通过）

---

## 七(b)、环境变量配置指南

### 云函数环境变量（paymentApi）

**配置位置**: 微信开发者工具 → 云开发控制台 → 云函数 → `paymentApi` → 编辑 → 环境变量

或者在微信云开发 Web 控制台: https://cloud.weixin.qq.com → 你的环境 → 云函数 → paymentApi → 版本管理 → 配置

| 变量名 | 值 | 说明 | 何时需要 |
|--------|---|------|---------|
| `OMIPAY_M_NUMBER` | （OmiPay 商户编号） | 如 `000123` | 上线前 |
| `OMIPAY_SECRET_KEY` | （OmiPay API 密钥） | 如 `0af61531c6c04ac4...` | 上线前 |
| `OMIPAY_APP_ID` | `wx3d933f10f8a45d39` | 你的小程序 AppId | 上线前 |
| `OMIPAY_NOTIFY_URL` | `https://你的域名/api/payment/webhook` | OmiPay 支付成功回调地址 | 上线前 |

> **重要**：这 4 个变量全部为空时，系统自动进入 **Mock 模式**，无需 OmiPay 商户号即可完整测试全流程。

### Express 服务器环境变量（admin/server）

Express 服务器**不直接**调用 OmiPay，所有支付逻辑通过云函数 `paymentApi` 中转。已有的 `.env` 变量无需修改：

| 变量名 | 用途 | 已有 |
|--------|------|------|
| `WX_APPID` | 微信 API 调用 | ✅ |
| `WX_SECRET` | 微信 API 调用 | ✅ |
| `CLOUD_ENV` | 云环境 ID | ✅ |
| `API_PORT` | Express 端口 | ✅ |

### 生产部署注意事项

```
开发阶段（现在）:
  OMIPAY_M_NUMBER = ""      ← 空 → 自动 Mock 模式
  OMIPAY_SECRET_KEY = ""    ← 空 → 自动 Mock 模式
  
上线切换:
  OMIPAY_M_NUMBER = "你的商户号"
  OMIPAY_SECRET_KEY = "你的密钥"
  OMIPAY_APP_ID = "wx3d933f10f8a45d39"
  OMIPAY_NOTIFY_URL = "https://公网域名/api/payment/webhook"
```

**Webhook 部署方案**：
- 开发阶段: 不需要（Mock 模式不依赖 Webhook）
- 上线方案 A: Express 服务器部署到云服务器（如 AWS/Aliyun），配置公网域名 + HTTPS
- 上线方案 B: 使用微信云开发的 HTTP 触发功能，直接将云函数暴露为 HTTPS 端点

---

## 八、风险与注意事项

1. **Webhook 需公网 HTTPS**：localhost 不行，开发阶段用 ngrok，上线部署云服务器。
2. **AppId 需提交给 OmiPay**：文档明确要求"将 AppId 提供给 OmiPay"，这是必要的注册步骤。
3. **无沙盒**：Mock 模式开发 + 小额真实测试。
4. **汇率每日刷新**：支付前调 `GetExchangeRate` 显示预估 CNY。
5. **5 分钟签名时效**：timestamp 与服务器时差不能超过 5 分钟。
6. **金额以分为单位**：A$129.60 = `12960`。
7. **回调以服务端为准**：`wx.requestPayment` 的 success/fail 回调不可靠，订单状态以 Webhook 通知为准。
8. **web-view 域名白名单**：卡支付/POLi 需在小程序后台"业务域名"添加 `omipay.com.au`，否则 web-view 无法加载。该域名需通过微信的域名校验（需在域名根目录放置校验文件，可能需联系 OmiPay 协助）。
9. **web-view 类目限制**：微信小程序使用 `<web-view>` 需满足对应业务类目要求，需确认"电商"类目是否允许。
10. **卡支付币种**：如使用 `CREDITCARD`，`currency` 必须为 `AUD`（直收澳币），不走 CNY→AUD 跨境汇率转换。

---

## 附录 A: 完整 API 端点

| API | URL | 验证状态 |
|-----|-----|---------|
| 获取汇率 | `.../api/v2/GetExchangeRate` | ✅ 完整文档 |
| 查询订单 | `.../api/v2/QueryOrder` | ✅ 完整文档 |
| 二维码下单 | `.../api/v2/MakeQROrder` | ✅ 完整文档 |
| JSAPI下单 | `.../api/v2/MakeJSAPIOrder` | ✅ 完整文档 |
| 线上下单 | `.../api/v2/MakeOnlineOrder` | ✅ 完整文档 |
| APP下单 | `.../api/v2/MakeAPPOrder` | ✅ 完整文档 |
| 扫码下单 | `.../api/v2/MakeScanOrder` | ✅ 完整文档 |
| **小程序下单** | **`.../api/v2/MakeAppletOrder`** | **✅ 完整文档** |
| 退款 | `.../api/v2/Refund` | ✅ 完整文档 |
| 查询退款 | `.../api/v2/QueryRefund` | ✅ 完整文档 |

> Base URL: `https://www.omipay.com.au/omipay` 或 `https://www.omipay.com.cn/omipay`

## 附录 B: v1→v7 版本记录

| 版本 | 日期 | 变更 | 原因 |
|------|------|------|------|
| v1 | 03-14 | 初版 | 基于 PDF 文档（2017年旧版） |
| v2 | 03-14 | ❌ 银行卡标为"支持" | 接受了未验证的第三方纠错建议 |
| v3 | 03-14 | 银行卡改回"不支持" | 用户提供 MakeOnlineOrder 实际文档确认 |
| v4 | 03-14 | 全面校对 | 用户提供完整在线文档。修正端点名/参数名 |
| v5 | 03-14 | 银行卡改为"待验证" | Word 修订记录 + POLI 先例。新增验证脚本 |
| v6 | 03-29 | 核心开发完成 | 完成 paymentApi 云函数、Express 路由、小程序付款页、Admin 支付面板。新增完成度追踪、环境变量配置指南 |
| **v7** | **04-05** | **增强功能开发** | 订单详情页支付信息展示 & 去付款按钮、配货单 AUD/CNY 双币打印、超时自动关闭未付款订单、退款状态查询追踪、修复合并冲突 |

## 附录 C: 信息可信度

| 信息 | 可信度 | 来源 |
|------|--------|------|
| MakeAppletOrder 完整参数 | ✅ 已确认 | 在线文档原文 |
| 参数名 `customer_id` / `app_id` | ✅ 已确认 | 在线文档原文 |
| 端点名 `MakeAppletOrder` | ✅ 已确认 | 在线文档原文 |
| 文档列出的 platform 值 | ✅ 已确认 | 在线文档所有接口汇总 |
| QueryOrder 返回 `pay_amount` | ✅ 已确认 | 在线文档原文 |
| Webhook 通知字段 | ✅ 已确认 | PDF 文档（与在线版一致） |
| 无 Sandbox | ✅ 已确认 | 完整文档无任何测试环境描述 |
| **`CREDITCARD` platform 值** | **⚠️ 待验证** | Word 修订记录提及，公开文档未列出。需商户号实测 |
| **`POLI` 作为隐藏值先例** | **✅ 间接证据** | `POLI` 仅在请求示例中出现（`platform=POLI`），参数表未显式列出，但实际可用 |


商户编号2066284619734
