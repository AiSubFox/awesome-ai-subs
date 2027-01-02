import { readFileSync, readdirSync, lstatSync } from "node:fs";
import { join } from "node:path";
import { canonical, domainOf, merchantKey, parseServices, validateFeed, repoOK } from "./schema.mjs";

export function fromIssue(issue) {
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
  return canonical({ name, home, product, category, categories: services, issue: issue.number });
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
      const key = merchantKey(row), domain = domainOf(row);
      // Existing domain-named marketplace records remain readable; never overwrite them.
      if (file !== key + ".json" && file !== domain + ".json")
        throw Error("文件名必须与商家键或兼容旧域名匹配");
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
  const row = fromIssue(issue),
    domain = domainOf(row), key = merchantKey(row);
  const file = "/contents/sites/" + key + ".json",
    head = "submit/issue-" + row.issue;
  const main = await api("GET", "/git/ref/heads/main");
  const base = main.object.sha;
  if (await api("GET", file + "?ref=" + base, undefined, true))
    return key === domain ? "域名已收录" : "店铺已收录";
  if (key !== domain) {
    // A v1 marketplace row may still use the unqualified domain filename.
    const legacy = await api("GET", "/contents/sites/" + domain + ".json?ref=" + base, undefined, true);
    if (legacy) {
      if (legacy.encoding !== "base64" || typeof legacy.content !== "string")
        throw Error("旧店铺记录不可核对，需人工检查");
      const existing = canonical(JSON.parse(Buffer.from(legacy.content, "base64").toString("utf8")));
      if (domainOf(existing) !== domain) throw Error("旧店铺记录域名不匹配");
      if (merchantKey(existing) === key) return "店铺已收录";
    }
  }
  const pulls = await api(
    "GET",
    "/pulls?state=all&head=" +
      encodeURIComponent(repo.split("/")[0] + ":" + head),
  );
  if (pulls.length) return "已生成过 PR";
  const content = encode(JSON.stringify(row, null, 2) + "\n");
  const summary = "\n\n主营服务（" + row.categories.join("、") + "）";
  let ref = await api("GET", "/git/ref/heads/" + head, undefined, true);
  if (!ref)
    ref = await api("POST", "/git/refs", {
      ref: "refs/heads/" + head,
      sha: base,
    });
  if (ref.object.sha === base) {
    await api("PUT", file, {
      message: "申请收录 " + key + " (#" + row.issue + ")" + summary,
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
  const title = "申请收录 " + key;
  const body =
    "Closes #" + row.issue + summary +
    "\n\n请核对独立商家身份、店铺 ID（平台店铺）、公开商品页、利益关系和 categories 中的每项服务；同一家跨平台或自建站重复入口勿重复收录。确认 Files changed 仅含该商家键的一个 JSON 文件，再手动合并。本站不自动采信价格、库存或用户评分。";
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
