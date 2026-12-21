# 维护公开目录

## 首次启用

- 仓库为 AiSubFox/awesome-ai-subs，默认分支为 main。仓库根应包含 .github/、scripts/、sites/.keep、README.md 和本文件。只在准备公开后再提交这些文件。
- 启用 Issues 和 GitHub Actions。在 Settings → Actions → General → Workflow permissions 允许 GitHub Actions 创建拉取请求。工作流使用仓库内置令牌，不需要网站密钥。若组织策略禁止自动创建 PR，可手工提交同样的 JSON。
- 建议只给维护者写权限，保护 main 分支，要求 PR 合并并禁止强推。允许 Actions 写 submit/* 分支。单人维护时留意审批人数限制。

## 日常处理

1. 新建 Issue 时，工作流解析表单，校验字段与链接并去除域名的 www 别名。已存在的域名会收到提示。每个有效的新申请创建一个独立的 submit/issue-编号 分支及 PR。
2. 在 Files changed 核实只添加一份 sites/域名.json，注意网站是否仿冒、强制交出凭证、异常跳转或包含私人信息。可以要求提供公开的归属证明。不要将脚本和工作流变更当作普通申请合并。
3. 人工合并到 main。网站仅同步 main 已合并的数据，不从未审核的 Issue 或 PR 取数据。关闭 Issue 不等于批准。修订或撤销时，单独修改或删除对应 JSON 并审核合并。
4. 本地可在仓库根使用 Node.js 24 运行下方检查。若由内置令牌创建的 PR 没有自动触发后续检查，请人工核验差异；main 上还会检查，私有同步端也会独立校验。

```sh
node --test scripts/test.mjs
node scripts/check.mjs
```

每家一条记录。文件名使用小写域名，去除前缀 www. 并加 .json。字段包括 name、home、product、category、issue。不要向目录添加网站源码、服务器脚本、报价、库存或密钥。目录当前上限为 1,000 家和 480,000 字节。
