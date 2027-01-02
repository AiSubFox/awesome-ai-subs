<div align="center">

# AiSubFox · AI 订阅与 API 比价

查会员月费，比较新购与续费条件，估算 API 调用成本。

**[订阅比价](https://aisubfox.com/)**　·　[各地区官方价](https://aisubfox.com/official-prices)　·　[商家对比](https://aisubfox.com/compare)　·　[API 中转站](https://aisubfox.com/api-gateways)

**[免费申请收录](https://github.com/AiSubFox/awesome-ai-subs/issues/new?template=site.yml)**　·　[填写示例](#提交网站与纠错)　·　[查看我的申请](https://github.com/AiSubFox/awesome-ai-subs/issues?q=is%3Aissue%20author%3A%40me)

</div>

## 你想查哪款会员？

点品牌看全系列，点套餐直接比较同一档的商家报价。

| 品牌 | 常用套餐 | 更高档位 |
| --- | --- | --- |
| [**ChatGPT**](https://aisubfox.com/chatgpt) | [Plus](https://aisubfox.com/plan/plus) | [Pro 100](https://aisubfox.com/plan/pro100) · [Pro 200](https://aisubfox.com/plan/pro200) · [Pro 500](https://aisubfox.com/plan/pro500) |
| [**Claude**](https://aisubfox.com/claude) | [Pro](https://aisubfox.com/plan/claude) | [Max 5x](https://aisubfox.com/plan/max5) · [Max 20x](https://aisubfox.com/plan/max20) |
| [**Gemini**](https://aisubfox.com/gemini) | [Pro](https://aisubfox.com/plan/gemini) | [Ultra 5x](https://aisubfox.com/plan/ultra5) · [Ultra 20x](https://aisubfox.com/plan/ultra20) |
| [**Grok**](https://aisubfox.com/grok) | [Plus](https://aisubfox.com/plan/grok) | [Premium](https://aisubfox.com/plan/premium) · [Ultra](https://aisubfox.com/plan/gultra) |

**准备给原账号续费？** 先确认报价适用于续费，再算手续费。例如 ¥115 加收 3% 后实付 ¥118.45，比免手续费的 ¥118 贵 ¥0.45。[比较同套餐实付价](https://aisubfox.com/compare)

**准备接入 API？** 先查[模型报价](https://aisubfox.com/api-compare)，再用相同的模型、输入量和输出量[试算中转费用](https://aisubfox.com/api-gateways)。如果请求经常复用上下文，把缓存读取也算进去。

## 同一款会员，商家报价能差多少？

[![2026 年 12 月 22 日月付报价样本。ChatGPT Plus、Claude Pro、Gemini Pro、Grok Plus 的中位数依次为 118、151、152.5、78 元。](./assets/prices-2026-12-22.svg)](./docs/prices-2026-12-22.md)

以 ChatGPT Plus 为例，2026 年 12 月 22 日采集的 11 家商家标价在 **¥107 至 ¥165** 之间，相差 **¥58**。这是历史样本。不同交付方式、购买资格和附加费都会影响最后的实付金额。

[核对 90 条历史报价](./docs/prices-2026-12-22.md) · [查看 16 款套餐的选购指南](./docs/subscription-guide.md) · [查看近期调价](https://aisubfox.com/price-updates)

## 商家与中转站目录

[官网商家目录](https://aisubfox.com/merchants)可按商家查看套餐和报价。[GitHub 社区目录](./sites/)保留通过审核的申请，便于追溯公开页面和业务范围。以下按服务举例，顺序不代表排名。

| 服务 | 社区收录记录 | 比较时先看 |
| --- | --- | --- |
| 会员订阅 | [AI账号乐园](./sites/wzyp.cn.json) | 支持新购还是原账号续费 |
| 多品牌订阅比价 | [梦泽AI 好价航线](./sites/compare.mengzeshop.com.json) · [数卡星球](./sites/shukaplanet.com.json) | 套餐规格、交付方式、报价时间 |
| API 中转 | [北洛API](./sites/beiluoxi.xyz.json) · [伍六七API](./sites/vooqi.xyz.json) · [小蓝助手 BlueDoAI](./sites/bluedoai.com.json) · [DODO Code](./sites/dodocode.top.json) | 计费单位、模型名称、缓存费率 |

## 提交网站与纠错

AI 订阅店、比价站和 API 中转站均可免费申请。请先用无痕窗口确认，访客无需登录就能看到站名和服务介绍。

1. 在[已收录目录](./sites/)查找域名。一个网站只需提交一次。
2. 登录 GitHub，打开 **[免费收录申请表](https://github.com/AiSubFox/awesome-ai-subs/issues/new?template=site.yml)**，在标题的 `[收录]` 后写站名。
3. 按下表填写四项信息，点击 **Create（创建）**。

| 填写项 | 订阅店示例 | 同时提供订阅和 API 的站点示例 |
| --- | --- | --- |
| 站点名称 | 示例订阅 | 示例云 |
| 网站首页 | `https://example.com/` | `https://example.org/` |
| 公开商品页 | `https://shop.example.com/plus` | `https://example.org/services` |
| 主营服务 | ChatGPT、Claude | Gemini、API 中转 |

**主营服务可多选。** 希望在哪些分类里被找到，就逐项勾选实际提供的服务。只选「多品牌订阅」不会自动选中所有品牌。

请用同域或子域的 HTTPS 链接，去掉 `?` 后的参数和 `#` 后的片段，勿用短链接。平台店铺可分别填平台首页和自己的店铺地址。仿冒、钓鱼或要求交出第三方登录凭据的网站不予收录。

**申请公开可见。** 请勿提交订单、私人联系方式、密码、验证码、Cookie 或 API Key。

## 常见问题

<details>
<summary><strong>怎么知道是否收录？如何补充业务或纠错？</strong></summary>

在[我的申请](https://github.com/AiSubFox/awesome-ai-subs/issues?q=is%3Aissue%20author%3A%40me)里看进度。通过人工审核后，[社区目录](./sites/)会出现 `你的域名.json`。官网需要另行同步，报价与库存也需单独核实。补充业务、自荐或代理关系说明、改链接或申请下架，请在原申请下留言。

</details>

<details>
<summary><strong>为什么最低价不一定适合我的账号？</strong></summary>

先核对是否使用原账号、服务期限、是否仅限首次购买，再比较售后和支付费用。独立账号、共享席位和原账号续费的使用条件可能不同。[查看购买与续费指南](https://github.com/AiSubFox/ai-sub-guide)

</details>

<details>
<summary><strong>收录是否代表 AiSubFox 推荐或担保？</strong></summary>

收录仅表示公开资料通过审核。商家负责订单、交付与售后。GPTPro Shop 与 AiSubFox 由同一方运营，比较报价时请留意关联标记。[查看数据来源与利益披露](https://aisubfox.com/methodology)

</details>

[维护者指南](./MAINTAINERS.md) · [多分类同步说明](./docs/catalog-sync.md)
