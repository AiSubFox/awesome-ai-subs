import { compile } from "./directory.mjs";
const feed = compile(
  "sites",
  process.env.GITHUB_REPOSITORY || "AiSubFox/awesome-ai-subs",
  process.env.GITHUB_SHA || "0".repeat(40),
);
console.log("目录校验通过，共 " + feed.sites.length + " 家。");
