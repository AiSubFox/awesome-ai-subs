# 商家目录多分类同步与验收

**目标**　一家商家只保留一条记录，按审核通过的每项业务都能找到它。下方以 GitHub 公开目录为输入，官网需在导入、查询和页面筛选三个环节读取完整列表。

## 一条记录如何归类

```json
{
  "name": "示例云",
  "home": "https://example.org/",
  "product": "https://example.org/services",
  "category": "API 中转",
  "categories": ["ChatGPT", "Claude", "API 中转"],
  "issue": 42
}
```

这条示例在「ChatGPT」「Claude」「API 中转」里各出现一次。在「全部」里共出现一次，在「Gemini」和「多品牌订阅」里均不出现。

| 字段 | 约定 |
| --- | --- |
| `categories` | 业务归属的依据。单选也用数组。按完整字符串匹配，去掉已取消的服务，勿自动添加汇总分类。 |
| `category` | 旧程序使用的单值。单选时与所选项相同，多选含 API 中转时为「API 中转」，其余多选为「多品牌订阅」。仅在旧记录根本没有 `categories` 时回退到 `[category]`。 |
| `home` / `product` | 普通站：取 `home` 小写主机名，去掉开头的 `www.`。已支持平台（wzyp.cn、16688.com.cn）：以同域 `product` 的 `/shop/店铺ID`（可有末尾斜杠；ID 转小写，不变更原显示链接）组成 `域名--shop--店铺ID` 去重键。不同 ID 可共存，同 ID 不重复。 |
| `issue` | 原申请编号，用于追溯。无需在同步时读取 Issue 正文、评论或未合并分支。 |

合法选项见[表单](../.github/ISSUE_TEMPLATE/site.yml)和[校验器](../scripts/schema.mjs)。空数组、未知值、重复值和类型错误均应拒绝。旧记录只有「多品牌订阅」时，无法据此推断具体品牌，需核对公开资料后补充。

## 官网接入

1. **更新读取端。** 如果官网只允许原来的五个字段，将 `categories` 加到字段白名单、类型定义、序列化和 API 输出中。若仍复制旧版校验器，同步更新。先让读取端兼容两种记录，再刷新目录。
2. **导入。** 读取已合并到 `main` 的 [sites](../sites/) 数据，或使用下方导出命令。按 `merchantKey(site)` 更新商家，保留其稳定 ID。普通域名键不变；已收录的旧平台记录需要由原 `home` + `product` 算出复合键，并在事务内迁移到原商家 ID（不能创建新重复商家、覆盖或丢失报价关联）。新平台店铺采用不同复合键。分类可存为数组，也可用商家和业务的关联表，以二者组合作为唯一键。一批新数据校验成功后整体替换该来源的分类关系。不要删除其他来源的商家或报价。
3. **筛选。** 分类页、商家搜索、API 中转站列表、分类数量和商家标签共用同一组业务。先按业务匹配，再按商家 ID / `merchantKey` 去重（不要按域名），最后计数和分页。多业务不产生额外报价，未核价的商家可展示已收录，不能据此推断库存或价格。
4. **更新和回退。** 业务减少时移除旧关联。商家从目录撤下时移除该来源的记录。成功后刷新商家页、分类页和搜索缓存。拉取、校验或导入失败时保留上次成功版本，避免用空列表覆盖线上数据。

## 多店铺兼容与上线顺序

- 数据字段与 `schema: 1` 不变；旧目录文件（如平台域名命名的历史记录）继续由目录编译器识别，导出本身不依赖文件名。新审核文件使用复合键。
- 先更新官网验证器（`validateFeed` / `merchantKey`）和导入、数据库唯一约束及 upsert、分类筛选/搜索/计数，再合并公开目录改动；旧版仅按域名去重的官网不能安全接收多店铺 feed。
- 核查旧记录在迁移前后的内部商家 ID、现有报价、历史记录和分类关联不变；事务失败回滚且保留上次有效目录。
- 跨平台同商家或自建站别名无法从两个独立链接可靠推断，仍由审核员核实主体并避免重复归档。只增加已确认平台的店铺路由，不把任意商品链接当店铺 ID。

## 本地验证和导出

在来自 `AiSubFox/awesome-ai-subs` 的干净 `main` 检出目录里运行。Node.js 24 即可，无需安装依赖。已有同步任务可以继续使用原有拉取方式。

```sh
set -e
git pull --ff-only origin main
node --test scripts/test.mjs
node scripts/check.mjs
node scripts/export.mjs > catalog.json.tmp
mv catalog.json.tmp catalog.json
```

[导出脚本](../scripts/export.mjs) 校验当前提交与本地 `origin/main` 一致，并检查 `sites/` 没有未提交的变化。输出包含 `schema`、`repository`、`revision` 和 `sites`。每条记录均带 `categories`。生成文件保留在本地，勿提交到仓库。导出成功后，官网仍需导入或读取该文件。

以下代码可从仓库根目录直接运行，验证同一商家在哪些分类可见。

```sh
node --input-type=module <<'JS'
import { readFileSync } from "node:fs";
import { validateFeed, byService, types } from "./scripts/schema.mjs";
const feed = JSON.parse(readFileSync("catalog.json", "utf8"));
const { sites } = validateFeed(feed, "AiSubFox/awesome-ai-subs");
for (const key of ["", ...types]) {
  const rows = byService(sites, key);
  console.log(key || "全部", rows.length, rows.map(row => row.name));
}
JS
```

## 验收清单

| 场景 | 应看到的结果 |
| --- | --- |
| 示例云勾选 ChatGPT、Claude、API 中转 | 三个分类均可按名称或域名找到同一商家，全部列表只有一条，未勾选分类无此商家 |
| 第二次同步取消 Claude，新增 Gemini | Claude 消失，Gemini 出现，其他两项不变 |
| 同一批数据导入两次 | 商家数、分类数量和商家 ID 保持稳定 |
| 同平台两个不同店铺 ID | 两条独立记录，旧记录 ID 和报价不变；两个符合业务分类的店铺各出现一次 |
| 同平台同 ID（www、大小写、尾斜杠变体） | 重复被拒，既有商家不被覆盖 |
| 已收录平台旧域名键迁移 | 转复合键并保留内部商家 ID，报价、历史和业务关联不丢失 |
| 缺少数组的旧记录只有 API 中转 | 仅命中 API 中转 |
| 业务数组为空或出现未知标签 | 拒绝异常批次并保留上次数据 |
| 商家已下架 | 搜索、分类列表及计数不再包含该来源的商家 |
