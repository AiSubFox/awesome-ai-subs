# 维护公开目录

## 首次启用

- 仓库为 AiSubFox/awesome-ai-subs，默认分支为 main。仓库根应包含 .github/、scripts/、sites/.keep、README.md 和本文件。只在准备公开后再提交这些文件。
- 启用 Issues 和 GitHub Actions。在 Settings → Actions → General → Workflow permissions 允许 GitHub Actions 创建拉取请求。工作流使用仓库内置令牌，不需要网站密钥。若组织策略禁止自动创建 PR，可手工提交同样的 JSON。
- 建议只给维护者写权限，保护 main 分支，要求 PR 合并并禁止强推。允许 Actions 写 submit/* 分支。单人维护时留意审批人数限制。

## 主营服务

申请人可同时选择多项服务。审核时逐项核对原 Issue 和审核 PR 中的服务清单。若需手动创建 PR，可从提交说明中复制清单。

`sites/` 目录各记录的 `categories` 数组保存审核通过的全部服务，网站按数组逐项筛选。保留 `category` 字符串供旧程序读取。调整服务时请同时核对这两个字段，勿按汇总值补齐未申报的品牌。参见[多分类同步与验收](./docs/catalog-sync.md)。

## 日常处理

1. 新建 Issue 时，工作流解析表单，校验字段与链接并去除域名的 www 别名。已存在的普通网站域名或同平台同店铺 ID 会收到提示；不同店铺 ID 不按域名拒绝。每个有效的新申请先生成独立的 submit/issue-编号 分支，再尝试创建 PR。
2. 在 Files changed 核实只添加一份对应商家键的 JSON 文件，人工核实是否是独立真实店铺、同商家跨入口是否已收录，注意网站是否仿冒、强制交出凭证、异常跳转或包含私人信息。可以要求提供公开的归属证明。不要将脚本和工作流变更当作普通申请合并。
3. 人工合并到 main。网站仅同步 main 已合并的数据，不从未审核的 Issue 或 PR 取数据。关闭 Issue 不等于批准。修订或撤销时，单独修改或删除对应 JSON 并审核合并。
4. 每次审核先看 [未关闭的申请](https://github.com/AiSubFox/awesome-ai-subs/issues?q=is%3Aissue%20is%3Aopen)，不要只看 PR 列表。若创建 PR 返回 403，打开 Actions → 网站申请转 PR → 对应运行摘要，点击「手动创建审核 PR」。核对分支、改动及正文中的 `Closes #编号`，再创建 PR 并审核。链接不自动合并，也不改变仓库权限。
5. 原 Issue 的编辑和评论不会触发新建流程。提交人补充资料后，人工核对最新公开链接，按下方格式在审核分支上补建或更新 JSON。访客看不到商品时，保留申请，等补充可核验链接。已关闭的申请仍可在原帖提出纠错或下架。
6. 本地可在仓库根使用 Node.js 24 运行下方检查。若由内置令牌创建的 PR 没有自动触发后续检查，请人工核验差异；main 上还会检查，私有同步端也会独立校验。

```sh
node --test scripts/test.mjs
node scripts/check.mjs
```

每家一条记录。普通站仍使用小写域名（去除 www.）加 .json；已确认的平台 wzyp.cn、16688.com.cn 店铺以同域 /shop/店铺ID 的小写 ID 区分，使用 `域名--shop--店铺ID.json`，原有域名命名历史文件保持可读。同一家跨平台、跨自建站或不同入口由人工验证后保留一条，不可仅因不同 ID 就自动确认独立主体。商品 URL、参数、片段、其他任意路径不作店铺键。字段包括 name、home、product、category、categories、issue。不要向目录添加网站源码、服务器脚本、报价、库存或密钥。目录当前上限为 1,000 家和 480,000 字节。
