# OmiPay 支付集成可行性研究报告

> FairwayBest 微信小程序 × OmiPay (澳大利亚认证支付平台)
> 研究日期: 2026-03-14
> 基于: [OmiPay Web API v2.0 文档](https://www.omipay.net/AU/Help/API_new.html)

---

## 一、研究结论摘要

| 问题 | 结论 | 说明 |
|------|------|------|
| 1. 是否支持澳币银行卡直接支付 | ❌ 不支持 | OmiPay 的 Web API 仅支持 WeChat Pay / Alipay 钱包支付，不支持 Visa/Mastercard 银行卡 |
| 2. 微信支付后转澳币进入 OmiPay | ✅ 完全支持 | 这是 OmiPay 的核心业务：用户用微信钱包付 CNY → OmiPay 按实时汇率换算 → 以 AUD 结算到商户澳洲银行账户 |
| 3. Admin CMS 适配 | ✅ 可行 | 需增加 OmiPay 订单号、汇率、CNY/AUD 双金额、支付状态同步等字段 |
| 4. 是否支持沙盒/模拟测试 | ⚠️ 官方未提供沙盒 | 文档中无 Sandbox 环境。但我们可以实现本地 Mock 模式，模拟全流程不产生真实交易 |

---

## 二、OmiPay 平台概述

### 2.1 公司背景
- **公司**: OmiPay Pty Ltd，总部位于悉尼 (Suite 5, Level 11, Pitt St, Sydney NSW 2000)
- **资质**: 持有澳大利亚金融服务牌照 (AFSL)，受 AUSTRAC 和 ASIC 监管
- **联系**: +61 2 9261 0979 / info@omipay.com.au
- **结算周期**: T+0（最快当天下午5点悉尼时间到账）/ T+1 / T+2 / T+3

### 2.2 API 规格
| 项目 | 规格 |
|------|------|
| 传输协议 | HTTPS |
| 数据格式 | JSON / UTF-8 |
| 签名算法 | MD5 |
| 币种 | 仅 AUD（最小单位为分，100 = A$1.00） |
| 时区 | EST（澳洲东部标准时间） |
| 超时 | 5 分钟 |

### 2.3 可用 API 接口

| 接口 | 端点 | 用途 |
|------|------|------|
| 获取汇率 | `GetExchangeRate` | 获取 AUD→CNY 实时汇率 |
| QR码下单 | `MakeQROrder` | 网页端生成二维码支付 |
| JSAPI下单 | `MakeJSAPIOrder` | H5/公众号支付 |
| **小程序下单** | **`MakeMiniProgramOrder`** | **微信小程序内支付（我们需要的）** |
| 扫码下单 | `MakeScanOrder` | POS 扫码支付 |
| 查询订单 | `QueryOrder` | 查询支付状态 |
| 支付通知 | Webhook 回调 | OmiPay→商户服务器通知支付结果 |
| 退款 | `Refund` | 发起退款 |
| 查询退款 | `QueryRefund` | 查询退款状态 |

---

## 三、问题详细分析

### 3.1 问题一：是否支持澳大利亚银行卡直接支付澳币？

**结论：❌ 不支持**

OmiPay Web API v2.0 明确限定：
- **支付平台** (`platform`) 参数仅支持 `WECHATPAY` 和 `ALIPAY`
- 没有银行卡 (Visa/Mastercard/EFTPOS) 的支付接口
- 币种仅支持 `AUD`，但支付方式只有微信钱包和支付宝钱包

> 如果需要澳币银行卡支付，需要另外集成 Stripe Australia / PayPal / Square 等支付网关，这是独立于 OmiPay 的另一套集成。

### 3.2 问题二：微信支付后转澳币进入 OmiPay？

**结论：✅ 完全支持 — 这是 OmiPay 的核心功能**

**支付流程**：
```
用户（中国微信钱包）
    │ 支付 ¥650 CNY
    ▼
OmiPay 跨境支付网关
    │ 汇率换算 (e.g. 1 AUD = 5.0154 CNY)
    ▼
商户澳洲银行账户
    └── 入账 A$129.60 AUD
```

**`QueryOrder` 返回的关键字段**：
```json
{
  "return_code": "SUCCESS",
  "result_code": "PAID",
  "currency": "AUD",
  "amount": 12960,          // AUD 金额（分），即 A$129.60
  "exchange_rate": 501540000, // 汇率 × 10^8，即 5.0154
  "pay_currency": "CNY",
  "cny_amount": 65000         // CNY 金额（分），即 ¥650.00
}
```

### 3.3 问题三：Admin CMS 如何适配？

**需要修改的模块**：

#### 数据模型扩展 (orders 集合)
```javascript
// 现有字段保留，新增以下支付相关字段：
{
  // ... 现有字段 ...

  // OmiPay 支付信息
  omipay: {
    orderNo: '',           // OmiPay 订单号 (32 chars)
    outOrderNo: '',        // 我们的订单号 (映射到 orderNo)
    paymentStatus: '',     // OmiPay 支付状态: READY/PAYING/PAID/CLOSED/CANCELLED/FAILED
    amountAUD: 0,          // AUD 金额（分）
    amountCNY: 0,          // CNY 金额（分）
    exchangeRate: 0,       // 汇率 × 10^8
    payTime: '',           // 支付时间
    refundNo: '',          // 退款单号
    refundStatus: '',      // 退款状态
    refundAmount: 0,       // 退款金额 AUD（分）
  }
}
```

#### Admin CMS 订单详情扩展
| 现有功能 | 新增显示 |
|---------|---------|
| 订单状态 | OmiPay 支付状态（同步映射） |
| 金额 | AUD 金额 + CNY 金额 + 实时汇率 |
| 订单详情模态框 | 新增"支付信息"卡片：OmiPay 订单号、支付时间、汇率 |
| 打印配货单 | 新增 AUD/CNY 双币显示 |
| 确认付款 | 替换为 OmiPay Webhook 自动确认（或管理员手动查询 QueryOrder） |
| 退款操作 | 新增"退款"按钮 → 调用 OmiPay Refund API |

#### 订单状态映射
| OmiPay 状态 | 我们的状态 | 说明 |
|-------------|-----------|------|
| `READY` | `pending_payment` | 订单已创建，等待付款 |
| `PAYING` | `pending_payment` | 用户正在输入密码 |
| `PAID` | `paid` | 支付成功 → 自动更新状态 |
| `CLOSED` | `paid` (已结算) | OmiPay 已结算到商户账户 |
| `CANCELLED` | `cancelled` | 订单取消 |
| `FAILED` | `pending_payment` | 支付失败，可重试 |

### 3.4 问题四：是否支持模拟/沙盒测试？

**结论：⚠️ OmiPay 官方文档未提供 Sandbox 环境**

**应对方案 — 三层测试策略**：

| 层级 | 方式 | 说明 |
|------|------|------|
| Level 1: Mock 模式 | 本地模拟 | 不调用 OmiPay，前后端完整走通订单流程 |
| Level 2: 小额真实支付 | 1 分钱测试 | 用 `amount=1` (A$0.01) 进行真实支付测试 |
| Level 3: 联系 OmiPay | 询问测试账号 | 注册商户后联系客服获取测试商户号 |

**Mock 模式实现方案**：
```javascript
// admin/server 中添加环境变量
OMIPAY_MODE=mock  // mock | live

// Mock 模式下：
// - MakeMiniProgramOrder → 立即返回模拟 prepay_id
// - QueryOrder → 返回 PAID 状态
// - 不产生真实交易
// - 前端流程完全一致
```

---

## 四、技术集成方案

### 4.1 架构设计

```
┌─────────────────────────────────────────────────────┐
│                    微信小程序                         │
│  ┌─────────────┐    ┌──────────────────────────┐    │
│  │ 付款页面     │───▶│ wx.requestPayment()      │    │
│  │ /payment    │    │ (使用 OmiPay 返回的参数)   │    │
│  └──────┬──────┘    └──────────────────────────┘    │
│         │                                           │
└─────────┼───────────────────────────────────────────┘
          │ 1. 请求创建支付订单
          ▼
┌─────────────────────────────────────────────────────┐
│              Express 中间层 (admin/server)            │
│  ┌──────────────────────────────────────────────┐   │
│  │ POST /api/payment/create-omipay-order        │   │
│  │ GET  /api/payment/query-order                │   │
│  │ POST /api/payment/webhook  (notify_url)      │   │
│  │ POST /api/payment/refund                     │   │
│  │ GET  /api/payment/exchange-rate              │   │
│  └──────────┬───────────────────────────────────┘   │
│             │                                       │
└─────────────┼───────────────────────────────────────┘
              │ 2. 调用 OmiPay API
              ▼
┌─────────────────────────────────────────────────────┐
│          OmiPay 服务器 (omipay.com.au)               │
│  ┌──────────────────────────────────────────────┐   │
│  │ MakeMiniProgramOrder                         │   │
│  │ QueryOrder                                   │   │
│  │ GetExchangeRate                              │   │
│  │ Refund / QueryRefund                         │   │
│  └──────────────────────────────────────────────┘   │
│                      │                              │
│        3. 支付回调    │  4. AUD 结算                  │
│                      ▼                              │
│              商户澳洲银行账户                         │
└─────────────────────────────────────────────────────┘
```

### 4.2 签名工具 (Express Server)

```javascript
const crypto = require('crypto');

function generateOmipaySign(m_number, secret_key) {
  const timestamp = Date.now();
  const nonce_str = crypto.randomBytes(16).toString('hex');
  const raw = `${m_number}&${timestamp}&${nonce_str}&${secret_key}`;
  const sign = crypto.createHash('md5').update(raw).digest('hex').toUpperCase();
  return { m_number, timestamp, nonce_str, sign };
}
```

### 4.3 小程序端支付流程

```
步骤 1: 用户在付款页选择"微信支付"
步骤 2: 小程序调用云函数/Express → 创建 OmiPay 小程序订单
步骤 3: 服务端调用 OmiPay MakeMiniProgramOrder API
步骤 4: OmiPay 返回 prepay_id 等支付参数
步骤 5: 小程序调用 wx.requestPayment(支付参数)
步骤 6: 用户完成微信支付（CNY）
步骤 7: OmiPay Webhook 通知我们的服务端支付成功
步骤 8: 服务端更新 orders 集合状态为 paid
步骤 9: 用户看到支付成功页面
```

### 4.4 MakeMiniProgramOrder 推测参数

> 注：PDF文档为旧版，未含此接口。在线API v2.0导航中列出了 MiniProgram，
> 参数结构参考 JSAPI 接口 + openid 字段。需注册商户后获取完整文档确认。

```
POST https://www.omipay.com.au/omipay/api/v2/MakeMiniProgramOrder

Query Parameters (签名):
  m_number, timestamp, nonce_str, sign

Body/Params:
  order_name    String   "FairwayBest订单"     订单描述
  currency      String   "AUD"                  币种(固定AUD)
  amount        int      12960                   金额(分), A$129.60
  notify_url    String   "https://xxx/webhook"   支付回调URL
  out_order_no  String   "FW202603141234"        我们的订单号
  openid        String   "oGM1C3b8u..."          用户的微信OpenID
  platform      String   "WECHATPAY"             支付平台
  appid         String   "wx3d933f10f8a45d39"    小程序AppID

Expected Response:
{
  "return_code": "SUCCESS",
  "order_no": "abc123...",      // OmiPay 订单号
  "appId": "wx...",
  "timeStamp": "1234567890",
  "nonceStr": "xxx",
  "package": "prepay_id=xxx",
  "signType": "MD5",
  "paySign": "XXX"              // 用于 wx.requestPayment
}
```

### 4.5 Webhook 通知处理

```javascript
// POST /api/payment/webhook
// OmiPay 在支付成功后发送 POST 请求到 notify_url
// 最多重试 3 次，直到收到 { return_code: "SUCCESS" }

app.post('/api/payment/webhook', async (req, res) => {
  const data = req.body;

  // 1. 验证签名 (防止伪造)
  const isValid = verifyOmipaySign(data);
  if (!isValid) return res.json({ return_code: 'FAIL' });

  // 2. 根据 out_order_no 找到我们的订单
  // 3. 更新订单状态: pending_payment → paid
  // 4. 保存 OmiPay 支付信息 (汇率、CNY金额等)
  // 5. 返回 SUCCESS

  res.json({ return_code: 'SUCCESS' });
});
```

---

## 五、商户注册前置条件

### 5.1 注册流程
1. 访问 [OmiPay 商户注册](https://www.omipay.net/AU/register.html)
2. 填写公司信息 (ABN / ACN)
3. 提交资质审核
4. 获取 `m_number` (商户号) + `secret_key` (API密钥)
5. 配置 `notify_url` 回调地址

### 5.2 必须的信息
| 项目 | 说明 |
|------|------|
| ABN/ACN | 澳洲商业注册号 |
| 银行账户 | 澳洲银行 BSB + Account Number |
| 小程序 AppID | wx3d933f10f8a45d39 |
| 回调域名 | 需公网可访问的 HTTPS 域名 |
| 联系方式 | 业务联系人信息 |

---

## 六、开发计划

### Phase 1: Mock 模式 (无需 OmiPay 商户号)
- [ ] Express 添加 OmiPay 支付路由 (mock 模式)
- [ ] 小程序付款页对接 mock 支付流程
- [ ] Admin CMS 订单详情扩展支付信息
- [ ] 测试全流程（下单→模拟支付→状态更新→打印）

### Phase 2: OmiPay 真实接入 (需商户号)
- [ ] 注册 OmiPay 商户，获取凭据
- [ ] 替换 mock 为真实 API 调用
- [ ] 部署 Webhook 回调服务（需公网 HTTPS 服务器）
- [ ] 小额真实支付测试 (A$0.01)
- [ ] 退款功能集成

### Phase 3: 增强功能
- [ ] 实时汇率展示 (GetExchangeRate)
- [ ] 退款管理 (Admin CMS)
- [ ] 支付对账报表
- [ ] 超时未付自动关闭

---

## 七、风险与注意事项

1. **Webhook 回调需公网域名**: `notify_url` 必须是公网可访问的 HTTPS 地址，localhost 不行。上线前需部署到云服务器。

2. **MiniProgram 接口文档缺失**: PDF 文档未包含 MiniProgram 下单接口的详细参数，在线文档为 SPA 无法完整抓取。**建议注册商户后直接联系 OmiPay 技术支持获取最新完整文档**。

3. **无官方沙盒**: 没有免费测试环境，但可以用 mock 模式开发 + 1 分钱真实测试验证。

4. **汇率波动**: OmiPay 的汇率由微信提供，每日刷新。建议在用户支付前调用 `GetExchangeRate` 显示预估 CNY 金额。

5. **签名时间窗口**: 所有请求必须在 5 分钟内完成，否则 `SIGN_TIMEOUT`。

6. **金额精度**: 所有金额以**分**为单位的整数。A$129.60 = `12960`。

---

## 附录 A: 关键 API 端点

| API | URL |
|-----|-----|
| 获取汇率 | `https://www.omipay.com.au/omipay/api/v2/GetExchangeRate` |
| 小程序下单 | `https://www.omipay.com.au/omipay/api/v2/MakeMiniProgramOrder` |
| 查询订单 | `https://www.omipay.com.au/omipay/api/v2/QueryOrder` |
| 退款 | `https://www.omipay.com.au/omipay/api/v2/Refund` |
| 查询退款 | `https://www.omipay.com.au/omipay/api/v2/QueryRefund` |

## 附录 B: 订单状态流转（含 OmiPay）

```
用户下单 (cart → checkout)
    │
    ▼
[pending_payment] ←──── 创建订单
    │
    ├── 用户选择"微信支付" ──▶ 调用 OmiPay MakeMiniProgramOrder
    │                              │
    │                              ▼
    │                     wx.requestPayment()
    │                              │
    │                     ┌────────┴────────┐
    │                     │                 │
    │                  支付成功           支付失败/取消
    │                     │                 │
    │           OmiPay Webhook          保持 pending
    │                     │
    │                     ▼
    ├──────────▶ [paid] (已付款)
    │                     │
    │              管理员发货
    │                     │
    │                     ▼
    │            [shipped] (待收货)
    │                     │
    │              用户确认收货
    │                     │
    │                     ▼
    │            [received] (已收货)
    │                     │
    │                     ▼
    │            [reviewed] (已评价)
    │
    ├── 用户选择"澳币结算" ──▶ 联系客服/线下处理
    │
    └── 用户取消 ──▶ [cancelled] (已取消)
```
