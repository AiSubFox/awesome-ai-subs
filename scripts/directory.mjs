import { readFileSync, readdirSync, lstatSync } from "node:fs";
import { join } from "node:path";
import { canonical, domainOf, parseServices, validateFeed, repoOK } from "./schema.mjs";

export function fromIssue(issue) {
  return parseApplication(issue).row;
}
function parseApplication(issue) {
  if (
    !Number.isSafeInteger(issue?.number) ||
    issue.number < 1 ||
    typeof issue.body !== "string" ||
    issue.body.length > 3000
  )
    throw Error("申请格式无效");
  const raw = issue.body.replaceAll("\r\n", "\n").trim();
  const parts = raw.split(/^### /m);
  const labels = ["站点名称", "网站首页", "公开商品页", "主营服务"];
  if (parts.shift() !== "" || parts.length !== 4)
    throw Error("请用收录表单重新提交");
  const [name, home, product, selection] = parts.map((s, i) => {
    const [title, ...body] = s.trim().split("\n"),
      value = body.join("\n").trim();
    if (title !== labels[i] || !value || (title !== "主营服务" && value.includes("\n")))
      throw Error("表单字段不匹配");
    return value;
  });
  const services = parseServices(selection);
  let category = services[0];
  if (services.length > 1)
    category = services.includes("API 中转") ? "API 中转" : "多品牌订阅";
  const row = canonical({ name, home, product, category, issue: issue.number });
  return { row, services };
}
export function compile(dir, repository, revision) {
  if (!lstatSync(dir).isDirectory()) throw Error("目录不存在");
  const sites = readdirSync(dir)
    .sort()
    .filter((f) => f !== ".keep")
    .map((file) => {
      const path = join(dir, file),
        stat = lstatSync(path);
      if (!stat.isFile() || stat.size > 4096 || !file.endsWith(".json"))
        throw Error("目录仅接受普通 JSON 文件");
      const row = canonical(JSON.parse(readFileSync(path, "utf8")));
      if (domainOf(row) + ".json" !== file) throw Error("文件名必须与域名匹配");
      return row;
    });
  return validateFeed({ schema: 1, repository, revision, sites }, repository);
}
export function client(repo, token) {
  if (!repoOK(repo) || !token) throw Error("缺少仓库信息");
  return async function api(method, route, data, missing = false) {
    const res = await fetch("https://api.github.com/repos/" + repo + route, {
      method,
      redirect: "error",
      signal: AbortSignal.timeout(20000),
      headers: {
        Authorization: "Bearer " + token,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
      },
      body: data === undefined ? undefined : JSON.stringify(data),
    });
    if (missing && res.status === 404) return null;
    if (!res.ok)
      throw Object.assign(
        Error(`GitHub API ${method} ${route.split("?")[0]} HTTP ${res.status}`),
        { status: res.status },
      );
    return res.json();
  };
}
const encode = (data) => Buffer.from(data).toString("base64");
export async function submit(api, repo, issue) {
  const { row, services } = parseApplication(issue),
    domain = domainOf(row);
  const file = "/contents/sites/" + domain + ".json",
    head = "submit/issue-" + row.issue;
  const main = await api("GET", "/git/ref/heads/main");
  const base = main.object.sha;
  if (await api("GET", file + "?ref=" + base, undefined, true))
    return "域名已收录";
  const pulls = await api(
    "GET",
    "/pulls?state=all&head=" +
      encodeURIComponent(repo.split("/")[0] + ":" + head),
  );
  if (pulls.length) return "已生成过 PR";
  const content = encode(JSON.stringify(row, null, 2) + "\n");
  const summary = "\n\n主营服务（" + services.join("、") + "）";
  let ref = await api("GET", "/git/ref/heads/" + head, undefined, true);
  if (!ref)
    ref = await api("POST", "/git/refs", {
      ref: "refs/heads/" + head,
      sha: base,
    });
  if (ref.object.sha === base) {
    await api("PUT", file, {
      message: "申请收录 " + domain + " (#" + row.issue + ")" + summary,
      content,
      branch: head,
    });
  } else {
    // Recover if writing the JSON succeeded but PR creation failed.
    const existing = await api(
      "GET",
      file + "?ref=" + ref.object.sha,
      undefined,
      true,
    );
    if (existing?.content?.replace(/\s/g, "") !== content)
      throw Error("提交分支已变化，需人工检查");
  }
  const title = "申请收录 " + domain;
  const body =
    "Closes #" + row.issue + summary +
    "\n\n请核对域名、商品页、服务范围及利益关系。确认 Files changed 仅含该域名的一个 JSON 文件，再手动合并。本站不自动采信价格、库存或用户评分。";
  try {
    const pr = await api("POST", "/pulls", { title, head, base: "main", body });
    return "已创建 PR #" + pr.number;
  } catch (error) {
    if (error?.status !== 403 || !repoOK(repo)) throw error;
    // Only a denied PR creation can fall back, after the data branch exists.
    const params = new URLSearchParams({ expand: "1", title, body });
    const link = "https://github.com/" + repo + "/compare/main..." + head + "?" + params;
    return "申请 #" + row.issue + " 已生成待审核分支，创建 PR 时 GitHub 返回 403。" +
      "[手动创建审核 PR](" + link + ")。审核后合并才会收录。";
  }
}
