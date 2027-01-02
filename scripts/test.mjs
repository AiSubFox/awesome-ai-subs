import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { compile, submit, fromIssue } from "./directory.mjs";
import { canonical, domainOf, merchantKey, validateFeed, byService, types } from "./schema.mjs";

const repo = "AiSubFox/awesome-ai-subs",
  rev = "a".repeat(40);
const issue = {
  number: 7,
  body: "### 站点名称\n\n示例小店\n\n### 网站首页\n\nhttps://www.example.com/\n\n### 公开商品页\n\nhttps://shop.example.com/product/plus\n\n### 主营服务\n\nChatGPT",
};
const row = fromIssue(issue);
const withServices = (services) => ({
  ...issue,
  body: issue.body.replace("ChatGPT", services),
});

test("单选和多选均保留全部服务，兼容旧的汇总分类", () => {
  assert.equal(row.category, "ChatGPT");
  assert.deepEqual(row.categories, ["ChatGPT"]);
  for (const choices of [
    "ChatGPT, Claude, Gemini",
    "Claude,Gemini",
    "ChatGPT、Claude",
    "Claude，Grok",
    "App Store\r\nCursor",
  ]) {
    assert.deepEqual(fromIssue(withServices(choices)), {
      ...row,
      category: "多品牌订阅",
      categories: choices.split(/[,，、\n]/u).map((value) => value.trim()),
    });
  }
  for (const choices of ["ChatGPT, API 中转", "API 中转, ChatGPT, Claude"]) {
    assert.deepEqual(fromIssue(withServices(choices)), {
      ...row,
      category: "API 中转",
      categories: choices.split(", "),
    });
  }
  assert.throws(() => canonical({ ...row, category: ["ChatGPT", "Claude"] }));
  assert.throws(() => canonical({ ...row, category: "ChatGPT, Claude" }));
});

test("兼容旧数据，拒绝无效服务列表或额外字段", () => {
  const { categories, ...legacy } = row;
  assert.deepEqual(canonical(legacy), row);
  for (const invalid of [[], null, {}, "Claude", ["ChatGPT", "ChatGPT"], ["假分类"], [1], [["Claude"]]]) {
    assert.throws(() => canonical({ ...row, categories: invalid }));
  }
  assert.throws(() => canonical({ ...row, injected: 1 }));
  assert.throws(() => canonical({ ...row, categories: ["Claude"] }));
});

test("替换分类会移除旧归属，不把汇总分类加回筛选", () => {
  const before = fromIssue(withServices("ChatGPT, Claude"));
  const after = fromIssue(withServices("ChatGPT, Gemini"));
  assert.equal(byService([before], "Claude").length, 1);
  assert.equal(byService([after], "Claude").length, 0);
  assert.equal(byService([after], "Gemini").length, 1);
  assert.equal(byService([after], "多品牌订阅").length, 0);
});

test("每个非空选择组合经过同步后，只在选中的分类里出现一次", () => {
  for (let mask = 1; mask < 2 ** types.length; mask++) {
    const chosen = types.filter((_, n) => mask & (1 << n));
    const selected = fromIssue(withServices(chosen.join(", ")));
    const raw = JSON.parse(JSON.stringify(selected));
    const { sites } = validateFeed({ schema: 1, repository: repo, revision: rev, sites: [raw] }, repo);
    assert.deepEqual(sites[0].categories, chosen);
    assert.equal(byService(sites).length, 1);
    for (const service of types) {
      assert.equal(byService(sites, service).length, chosen.includes(service) ? 1 : 0);
    }
  }
});

test("空值、重复项、未知项或附加内容不会发起任何 GitHub 请求", async () => {
  let calls = 0;
  for (const choices of [
    "", ",", "ChatGPT,", "ChatGPT, ,Claude", "ChatGPT, ChatGPT",
    "ChatGPT, 未知", "API 中转\n#123", "Claude, [链接](https://example.com)",
  ]) {
    await assert.rejects(submit(async () => { calls++; }, repo, withServices(choices)));
  }
  assert.equal(calls, 0);
});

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
      assert.match(data.message, /ChatGPT、Claude、API 中转/);
      content = Buffer.from(data.content, "base64").toString();
      return {};
    }
    if (path === "/pulls") {
      assert.equal(data.base, "main");
      assert.match(data.body, /Closes #7/);
      assert.match(data.body, /ChatGPT、Claude、API 中转/);
      return { number: 8 };
    }
    assert.fail(path);
  }
  const mixed = withServices("ChatGPT, Claude, API 中转");
  const expected = { ...row, category: "API 中转", categories: ["ChatGPT", "Claude", "API 中转"] };
  assert.equal(await submit(mock, repo, mixed), "已创建 PR #8");
  assert.equal(feed, null);
  assert.deepEqual(JSON.parse(content), expected);
  const folder = mkdtempSync(join(tmpdir(), "directory-"));
  try {
    assert.deepEqual(compile(folder, repo, rev).sites, []);
    writeFileSync(join(folder, "example.com.json"), content);
    feed = compile(folder, repo, rev);
    assert.deepEqual(feed.sites, [expected]);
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
  const result = await submit(mock, repo, withServices("ChatGPT, Claude"));
  assert.match(result, /GitHub 返回 403/);
  const link = new URL(result.match(/\]\((https:[^)]*)\)/)[1]);
  assert.equal(link.origin, "https://github.com");
  assert.equal(link.pathname, "/" + repo + "/compare/main...submit/issue-7");
  assert.equal(link.searchParams.get("title"), "申请收录 example.com");
  assert.match(link.searchParams.get("body"), /^Closes #7\n/);
  assert.match(link.searchParams.get("body"), /ChatGPT、Claude/);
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

const platformHome = "https://wzyp.cn/";
const fakeShop = (id, number = 51, host = "wzyp.cn") => ({
  number,
  body: issue.body
    .replace("https://www.example.com/", "https://" + host + "/")
    .replace("https://shop.example.com/product/plus", "https://" + host + "/shop/" + id),
});
const feed = (sites) => ({ schema: 1, repository: repo, revision: rev, sites });

test("同平台不同店铺允许并存，同ID大小写、www和末尾斜杠变体去重", () => {
  const a = fromIssue(fakeShop("SAMPLE1")), b = fromIssue(fakeShop("SAMPLE2", 52));
  const alias = fromIssue(fakeShop("sample1/", 53, "www.wzyp.cn"));
  assert.equal(merchantKey(a), "wzyp.cn--shop--sample1");
  assert.equal(merchantKey(alias), merchantKey(a));
  assert.equal(domainOf(a), platformHome.slice(8, -1));
  assert.equal(merchantKey(b), "wzyp.cn--shop--sample2");
  assert.equal(merchantKey(fromIssue(fakeShop("SAMPLE1", 54, "16688.com.cn"))), "16688.com.cn--shop--sample1");
  assert.equal(merchantKey(row), "example.com");
  assert.deepEqual(validateFeed(feed([a, b]), repo).sites, [a, b]);
  assert.equal(byService(validateFeed(feed([a, b]), repo).sites, "ChatGPT").length, 2);
  assert.throws(() => validateFeed(feed([a, alias]), repo));
  assert.throws(() => validateFeed(feed([a, { ...b, issue: a.issue }]), repo));
});

test("平台仅接受同域真实店铺形状，单商品、查询、路径花样不能生成店铺键", () => {
  const a = fromIssue(fakeShop("SAMPLE1"));
  for (const product of [
    "https://wzyp.cn/",
    "https://wzyp.cn/shop/",
    "https://wzyp.cn/item/SAMPLE1",
    "https://wzyp.cn/shop/SAMPLE1/item/abc",
    "https://wzyp.cn/shop/SAMPLE1?ref=123",
    "https://wzyp.cn/shop/SAMPLE1#foo",
    "https://wzyp.cn/shop/%53AMPLE1",
    "https://wzyp.cn/shop/SAMPLE1/../SAMPLE2",
    "https://wzyp.cn/extra/../shop/SAMPLE1",
    "https://wzyp.cn/shop/SAMPLE-1",
    "https://wzyp.cn/shop/" + "a".repeat(65),
    "https://sub.wzyp.cn/shop/SAMPLE1",
    "https://wzyp.cn.evil.com/shop/SAMPLE1",
  ]) {
    assert.throws(() => canonical({ ...a, product }), product);
  }
  // An unreviewed domain isn't automatically a marketplace just by using /shop/.
  const ordinary = { ...row, product: "https://www.example.com/shop/SAMPLE1" };
  assert.equal(merchantKey(canonical(ordinary)), "example.com");
  assert.throws(() => validateFeed(feed([ordinary, { ...ordinary, issue: 99, product: "https://www.example.com/shop/SAMPLE2" }]), repo));
});

test("编译器保留旧平台域名文件，新增不同店铺；拒绝重复文件和错名", () => {
  const a = fromIssue(fakeShop("SAMPLE1")), b = fromIssue(fakeShop("SAMPLE2", 52));
  const folder = mkdtempSync(join(tmpdir(), "marketplace-directory-"));
  try {
    const old = JSON.stringify(a);
    writeFileSync(join(folder, "wzyp.cn.json"), old);
    assert.deepEqual(compile(folder, repo, rev).sites, [a]);
    writeFileSync(join(folder, "wzyp.cn--shop--sample2.json"), JSON.stringify(b));
    assert.deepEqual(compile(folder, repo, rev).sites, [b, a]);
    writeFileSync(join(folder, "wzyp.cn--shop--sample1.json"), old);
    assert.throws(() => compile(folder, repo, rev));
    rmSync(join(folder, "wzyp.cn--shop--sample1.json"));
    writeFileSync(join(folder, "wzyp.cn--shop--wrong.json"), JSON.stringify(b));
    assert.throws(() => compile(folder, repo, rev));
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});

test("新平台店铺独立建PR，已有旧域名文件同ID不写；坏旧数据拒绝", async () => {
  const existing = fromIssue(fakeShop("SAMPLE1"));
  const legacy = { encoding: "base64", content: Buffer.from(JSON.stringify(existing)).toString("base64") };
  const writes = [];
  const mock = async (method, path, data) => {
    if (path === "/git/ref/heads/main") return { object: { sha: rev } };
    if (method === "GET" && path.startsWith("/contents/sites/wzyp.cn.json?")) return legacy;
    if (method === "GET" && path.startsWith("/pulls?")) return [];
    if (method === "GET") return null;
    writes.push({ method, path, data });
    if (path === "/git/refs") return { object: { sha: rev } };
    if (path === "/pulls") return { number: 87 };
    if (path === "/contents/sites/wzyp.cn--shop--sample2.json") return {};
    assert.fail(path);
  };
  assert.equal(await submit(mock, repo, fakeShop("sample1/", 52, "www.wzyp.cn")), "店铺已收录");
  assert.deepEqual(writes, []);
  assert.equal(await submit(mock, repo, fakeShop("SAMPLE2", 52)), "已创建 PR #87");
  assert.deepEqual(writes.map(({method, path}) => [method, path]), [
    ["POST", "/git/refs"], ["PUT", "/contents/sites/wzyp.cn--shop--sample2.json"], ["POST", "/pulls"],
  ]);
  assert.match(writes[2].data.title, /wzyp\.cn--shop--sample2/);
  assert.deepEqual(JSON.parse(Buffer.from(writes[1].data.content, "base64").toString()), fromIssue(fakeShop("SAMPLE2", 52)));
  let count = 0;
  const bad = async (method, path) => {
    if (method !== "GET") count++;
    if (path === "/git/ref/heads/main") return { object: { sha: rev } };
    if (path.includes("wzyp.cn.json?")) return { encoding: "none" };
    return null;
  };
  await assert.rejects(submit(bad, repo, fakeShop("SAMPLE2", 52)));
  assert.equal(count, 0);
  assert.equal(await submit(async (method, path) => {
    assert.equal(method, "GET");
    if (path === "/git/ref/heads/main") return { object: { sha: rev } };
    return { sha: rev };
  }, repo, fakeShop("SAMPLE2", 52)), "店铺已收录");
});
