// Shared data contract. Only public metadata. No network or dynamic code.
export const types = Object.freeze([
  "ChatGPT",
  "Claude",
  "Gemini",
  "Grok",
  "Cursor",
  "App Store",
  "API 中转",
  "多品牌订阅",
  "其他订阅",
]);
function ensure(ok, message) {
  if (!ok) throw new Error(message);
}
function checkedServices(services) {
  ensure(
    Array.isArray(services) && services.length > 0 && services.length <= types.length &&
      Array.from(services).every((service) => types.includes(service)) &&
      new Set(services).size === services.length,
    "请选择有效且不重复的主营服务",
  );
  return [...services];
}
export function parseServices(value) {
  return checkedServices(value.split(/[,，、\n]/u).map((part) => part.trim()));
}
// A legacy category can be a summary. Only the explicit list drives filtering.
export function servicesOf(site) {
  return checkedServices(Object.hasOwn(site, "categories") ? site.categories : [site.category]);
}
export function byService(sites, selection = "") {
  return selection ? sites.filter((row) => servicesOf(row).includes(selection)) : sites;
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
      ["category", "home", "issue", "name", "product"].every((key) => Object.hasOwn(raw, key)) &&
      Object.keys(raw).length === (Object.hasOwn(raw, "categories") ? 6 : 5),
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
  const categories = servicesOf(raw);
  ensure(
    categories.includes(category) ||
      (category === "多品牌订阅" && categories.length > 1),
    "汇总分类与主营服务不一致",
  );
  // Check raw URL before URL normalization can erase dot segments.
  merchantKey({ home: raw.home, product: raw.product });
  return { name, home: home.href, product: product.href, category, categories, issue };
}
export const domainOf = (s) => new URL(s.home).hostname.replace(/^www\./, "");
// Only reviewed marketplace routes can create more than one identity per host.
// A product URL, arbitrary path or unrelated subdomain cannot create a shop ID.
const marketplaces = new Set(["wzyp.cn", "16688.com.cn"]);
export function merchantKey(site) {
  const domain = domainOf(site);
  if (!marketplaces.has(domain)) return domain;
  const product = web(site.product, false);
  const match = /^\/shop\/([a-z0-9]{1,64})\/?$/i.exec(product.pathname);
  ensure(
    product.hostname.replace(/^www\./, "") === domain &&
      /^\/shop\//.test(product.pathname) && match &&
      /^https:\/\/[a-z0-9.-]+\/shop\/[a-z0-9]+\/?$/i.test(site.product),
    "平台申请请使用本店 /shop/店铺ID 公开页，不要使用商品页",
  );
  return domain + "--shop--" + match[1].toLowerCase();
}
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
      key = merchantKey(row);
    ensure(!seen.has(key) && !issues.has(row.issue), "重复网站、店铺或申请");
    seen.add(key);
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
