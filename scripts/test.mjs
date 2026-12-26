import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { compile, submit, fromIssue } from "./directory.mjs";
import { canonical, validateFeed } from "./schema.mjs";

const repo = "AiSubFox/awesome-ai-subs",
  rev = "a".repeat(40);
const issue = {
  number: 7,
  body: "### 站点名称\n\n示例小店\n\n### 网站首页\n\nhttps://www.example.com/\n\n### 公开商品页\n\nhttps://shop.example.com/product/plus\n\n### 主营服务\n\nChatGPT",
};
const row = fromIssue(issue);
test("Issue → 独立分支 → PR，仅合并后的文件生成目录", async () => {
  const calls = [];
  let content = null,
    feed = null;
  async function mock(method, path, data) {
    calls.push([method, path]);
    if (path === "/git/ref/heads/main") return { object: { sha: rev } };
    if (method === "GET" && path.startsWith("/pulls?")) return [];
    if (method === "GET") return null;
    if (path === "/git/refs") return { object: { sha: data.sha } };
    if (path === "/contents/sites/example.com.json") {
      assert.equal(data.branch, "submit/issue-7");
      content = Buffer.from(data.content, "base64").toString();
      return {};
    }
    if (path === "/pulls") {
      assert.equal(data.base, "main");
      assert.match(data.body, /Closes #7/);
      return { number: 8 };
    }
    assert.fail(path);
  }
  assert.equal(await submit(mock, repo, issue), "已创建 PR #8");
  assert.equal(feed, null);
  assert.deepEqual(JSON.parse(content), row);
  const folder = mkdtempSync(join(tmpdir(), "directory-"));
  try {
    assert.deepEqual(compile(folder, repo, rev).sites, []);
    writeFileSync(join(folder, "example.com.json"), content);
    feed = compile(folder, repo, rev);
    assert.deepEqual(feed.sites, [row]);
    writeFileSync(join(folder, "bad-name.json"), content);
    assert.throws(() => compile(folder, repo, rev));
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
test("无效网址、额外字段、重复域名和变造表单不写入", () => {
  for (const home of [
    "http://example.com",
    "https://127.0.0.1",
    "https://10.1.2.3",
    "https://localhost",
    "https://a.internal",
    "https://bad@example.com",
    "https://example.com/?ref=1",
    "https://example.com:22",
    "javascript:alert(1)",
  ])
    assert.throws(() => canonical({ ...row, home }));
  for (const product of [
    "https://notexample.com/p",
    "https://example.com.other.com/",
    "https://example.com/p?ref=7",
    "https://example.com/#fragment",
  ])
    assert.throws(() => canonical({ ...row, product }));
  assert.throws(() => canonical({ ...row, price: 1 }));
  assert.throws(() =>
    fromIssue({ ...issue, body: issue.body + "\n### 站点名称\nfoo" }),
  );
  assert.throws(() =>
    fromIssue({
      ...issue,
      body: issue.body.replace("示例小店", "<img src=foo>"),
    }),
  );
  assert.throws(() =>
    validateFeed(
      {
        schema: 1,
        repository: repo,
        revision: rev,
        sites: [row, { ...row, home: "https://example.com/", issue: 8 }],
      },
      repo,
    ),
  );
});
test("已收录域名不建 PR", async () => {
  const result = await submit(
    async (method, path) => {
      assert.equal(method, "GET");
      return path.includes("git/ref") ? { object: { sha: rev } } : { sha: rev };
    },
    repo,
    issue,
  );
  assert.equal(result, "域名已收录");
});
test("所有下拉分类与数据协议一致", () => {
  for (const category of [
    "ChatGPT",
    "Claude",
    "Gemini",
    "Grok",
    "Cursor",
    "App Store",
    "API 中转",
    "多品牌订阅",
    "其他订阅",
  ]) {
    assert.equal(
      fromIssue({ ...issue, body: issue.body.replace("ChatGPT", category) })
        .category,
      category,
    );
  }
});

test("只有创建 PR 被拒绝时才提供人工审核链接，不向 main 写入", async () => {
  const denied = Object.assign(new Error("Forbidden"), { status: 403 });
  const writes = [];
  const mock = async (method, path, data) => {
    if (method === "GET") {
      if (path === "/git/ref/heads/main") return { object: { sha: rev } };
      if (path.startsWith("/pulls?")) return [];
      return null;
    }
    writes.push([method, path, data.branch || data.ref]);
    if (path === "/git/refs") return { object: { sha: rev } };
    if (path === "/pulls") throw denied;
    return {};
  };
  const result = await submit(mock, repo, issue);
  assert.match(result, /GitHub 返回 403/);
  const link = new URL(result.match(/\]\((https:[^)]*)\)/)[1]);
  assert.equal(link.origin, "https://github.com");
  assert.equal(link.pathname, "/" + repo + "/compare/main...submit/issue-7");
  assert.equal(link.searchParams.get("title"), "申请收录 example.com");
  assert.match(link.searchParams.get("body"), /^Closes #7\n/);
  assert.deepEqual(writes, [
    ["POST", "/git/refs", "refs/heads/submit/issue-7"],
    ["PUT", "/contents/sites/example.com.json", "submit/issue-7"],
    ["POST", "/pulls", undefined],
  ]);
  await assert.rejects(submit(async () => { throw denied; }, repo, issue), /Forbidden/);
  await assert.rejects(submit(async (method, path, data) => {
    if (path === "/pulls") throw Object.assign(new Error("Unavailable"), { status: 503 });
    return mock(method, path, data);
  }, repo, issue), /Unavailable/);
});
