// Export the same validated snapshot used by CI. Progress/errors stay off stdout.
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { compile } from "./directory.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const git = (...args) =>
  execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
const revision = git("rev-parse", "HEAD");
function verifySnapshot() {
  if (git("rev-parse", "HEAD") !== revision || git("rev-parse", "refs/remotes/origin/main") !== revision)
    throw Error("请同步到 origin/main 的同一提交后再导出");
  if (git("status", "--porcelain", "--untracked-files=all", "--ignored", "--", "sites/"))
    throw Error("目录有未提交的修改，请先核对 sites/");
}
verifySnapshot();
const feed = compile(
  fileURLToPath(new URL("../sites/", import.meta.url)),
  "AiSubFox/awesome-ai-subs",
  revision,
);
verifySnapshot();
console.log(JSON.stringify(feed));
