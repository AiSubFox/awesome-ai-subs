// Shared data contract. Only public metadata. No network or dynamic code.
const types = [
  "ChatGPT",
  "Claude",
  "Gemini",
  "Grok",
  "Cursor",
  "App Store",
  "API 中转",
  "多品牌订阅",
  "其他订阅",
];
function ensure(ok, message) {
  if (!ok) throw new Error(message);
}
// Only the application accepts multiple choices. The catalog stays on schema 1.
export function parseServices(value) {
  const services = value.split(/[,，、\n]/u).map((part) => part.trim());
  ensure(
    services.length <= types.length &&
      services.every((service) => types.includes(service)) &&
      new Set(services).size === services.length,
    "请选择有效且不重复的主营服务",
  );
  return services;
}
export function repoOK(value) {
  return (
    typeof value === "string" &&
    /^[a-z0-9][a-z0-9-]{0,38}\/[a-z0-9][a-z0-9_.-]{0,99}$/i.test(value)
  );
}
function web(value, home) {
  ensure(
    typeof value === "string" &&
      value.length <= 420 &&
      /^https:\/\/[a-z0-9.-]+(?:\/[^\s?#\\<>"]*)?$/i.test(value) &&
      !/[\p{Cc}\p{Cf}]/u.test(value),
    "需使用不带参数的 HTTPS 链接",
  );
  const u = new URL(value),
    host = u.hostname;
  ensure(
    host.length <= 253 &&
      host
        .split(".")
        .every((l) => /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/.test(l)) &&
      /\.[a-z]{2,63}$/.test(host) &&
      !/(^|\.)(localhost|local|home|internal|lan|test|invalid|example|onion|arpa)$/.test(
        host,
      ) &&
      !host.split(".").some((l) => l.startsWith("xn--")) &&
      !u.pathname.startsWith("//") &&
      !/%(?:00|0a|0d|5c)/i.test(u.pathname) &&
      u.href.length <= 420,
    "请核实域名和链接格式",
  );
  if (home)
    ensure(
      u.pathname === "/" && !/\/.+/.test(value.slice(8)),
      "请使用网站首页",
    );
  return u;
}
export function canonical(raw) {
  ensure(
    raw &&
      typeof raw === "object" &&
      !Array.isArray(raw) &&
      Object.keys(raw).sort().join(",") === "category,home,issue,name,product",
    "字段不符",
  );
  const { name, issue, category } = raw;
  ensure(
    typeof name === "string" &&
      name === name.trim() &&
      /^[\p{L}\p{N}][\p{L}\p{N} .·&()（）_+-]{1,39}$/u.test(name),
    "站点名称无效",
  );
  ensure(
    Number.isSafeInteger(issue) && issue > 0 && types.includes(category),
    "编号或类别无效",
  );
  const home = web(raw.home, true),
    product = web(raw.product, false);
  const domain = home.hostname.replace(/^www\./, "");
  ensure(
    domain.includes(".") &&
      (product.hostname === domain || product.hostname.endsWith("." + domain)),
    "请使用同域商品页",
  );
  return { name, home: home.href, product: product.href, category, issue };
}
export const domainOf = (s) => new URL(s.home).hostname.replace(/^www\./, "");
export function validateFeed(feed, repo) {
  ensure(
    repoOK(repo) &&
      feed?.schema === 1 &&
      feed.repository === repo &&
      typeof feed.revision === "string" &&
      /^[a-f0-9]{40}$/.test(feed.revision) &&
      Array.isArray(feed.sites) &&
      feed.sites.length <= 1000,
    "目录格式或来源错误",
  );
  const seen = new Set(),
    issues = new Set();
  const sites = feed.sites.map((raw) => {
    const row = canonical(raw),
      domain = domainOf(row);
    ensure(!seen.has(domain) && !issues.has(row.issue), "重复网站或申请");
    seen.add(domain);
    issues.add(row.issue);
    return row;
  });
  const clean = { schema: 1, repository: repo, revision: feed.revision, sites };
  ensure(
    new TextEncoder().encode(JSON.stringify(clean)).length <= 480000,
    "目录过大，请先分片",
  );
  return clean;
}
