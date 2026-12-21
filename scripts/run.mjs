import { readFileSync } from "node:fs";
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
      body: "暂未生成收录 PR。请检查站名、HTTPS 首页、同域商品链接及分类，使用「提交网站」表单重新提交。请勿填写私人信息。",
    });
    process.exit(0);
  }
  const result = await submit(api, repo, event.issue);
  console.log(result);
  if (result === "域名已收录")
    await api("POST", "/issues/" + event.issue.number + "/comments", {
      body: "这个域名已经在目录中。若需纠错，请在本 Issue 说明变动，由维护者处理。",
    });
} else throw Error("不支持的事件");
