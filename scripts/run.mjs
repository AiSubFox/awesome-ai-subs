import { appendFileSync, readFileSync } from "node:fs";
import { client, submit, fromIssue } from "./directory.mjs";
const repo = process.env.GITHUB_REPOSITORY;
const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, "utf8"));
if (
  event.repository?.full_name !== repo ||
  event.repository?.default_branch !== "main"
)
  throw Error("请确认仓库及 main 默认分支");
const api = client(repo, process.env.GITHUB_TOKEN);
const mode = process.argv[2];
if (
  mode === "submit" &&
  event.action === "opened" &&
  event.issue &&
  !event.issue.pull_request
) {
  try {
    fromIssue(event.issue);
  } catch {
    await api("POST", "/issues/" + event.issue.number + "/comments", {
      body: "暂未生成审核请求。请对照[填写示例](https://github.com/AiSubFox/awesome-ai-subs#提交网站与纠错)检查站名、HTTPS 首页、同域公开商品页和主营服务，在本 Issue 补充正确的四项信息即可。由维护者人工复核，无需重复提交。不要提供账号、密码或密钥。",
    });
    process.exit(0);
  }
  const result = await submit(api, repo, event.issue);
  console.log(result);
  if (process.env.GITHUB_STEP_SUMMARY)
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, result + "\n");
  if (result.includes("GitHub 返回 403"))
    console.warn("::warning::申请已保留，请在本次运行摘要中手动创建审核 PR。");
  if (result === "域名已收录" || result === "店铺已收录")
    await api("POST", "/issues/" + event.issue.number + "/comments", {
      body: result === "店铺已收录" ? "这个平台店铺 ID 已在目录中。不同独立店铺可单独申请。若需纠错，请在本 Issue 补充。" : "这个网站已经在目录中。若需纠错，请在本 Issue 说明变动，由维护者处理。",
    });
} else throw Error("不支持的事件");
