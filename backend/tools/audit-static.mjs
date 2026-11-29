import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const problems = [];
const note = (msg) => problems.push(msg);

// ① 所有 JS 语法
const jsFiles = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".git") continue;
    const full = path.join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walk(full);
    else if (name.endsWith(".js") || name.endsWith(".mjs")) jsFiles.push(full);
  }
})(".");
for (const file of jsFiles) {
  try { execFileSync(process.execPath, ["--check", file], { stdio: "pipe" }); }
  catch (error) { note(`语法错误 ${file}`); }
}

// ② CSS 括号平衡
for (const file of readdirSync("web").filter((f) => f.endsWith(".css"))) {
  const t = readFileSync(path.join("web", file), "utf8");
  const open = (t.match(/\{/g) || []).length;
  const close = (t.match(/\}/g) || []).length;
  if (open !== close) note(`CSS 括号不平衡 ${file}: ${open}/${close}`);
  if (/\$[0-9]/.test(t)) note(`CSS 里有 $1 残留 ${file}`);
}

// ③ HTML 里引用的本地资源必须存在
for (const file of readdirSync("web").filter((f) => f.endsWith(".html"))) {
  const t = readFileSync(path.join("web", file), "utf8");
  const refs = [...t.matchAll(/(?:src|href)="\.\/([^"?#]+)/g)].map((m) => m[1]);
  for (const ref of new Set(refs)) {
    if (!existsSync(path.join("web", ref))) note(`${file} 引用了不存在的 ${ref}`);
  }
}

// ④ 类名一致性：JS 里用到的 ds- 类，是否在某个 css 里出现过（只报 JS 有、CSS 全无的）
const cssAll = readdirSync("web").filter((f) => f.endsWith(".css"))
  .map((f) => readFileSync(path.join("web", f), "utf8")).join("\n");
const jsAll = readdirSync("web").filter((f) => f.endsWith(".js"))
  .map((f) => readFileSync(path.join("web", f), "utf8")).join("\n");
// 这两个不是 CSS 类：一个是 SVG 滤镜的 id，一个是纯装饰 div（有意不写样式）。
// 白名单写在这里，免得审计脚本天天报两条假红，报到最后没人看。
const ALLOW_UNSTYLED = new Set(["ds-blinds", "ds-pet-dither"]);
const used = new Set([...jsAll.matchAll(/"(ds-[a-z0-9-]+)"/g)].map((m) => m[1]));
for (const cls of used) {
  if (ALLOW_UNSTYLED.has(cls)) continue;
  if (!cssAll.includes("." + cls)) note(`类名 ${cls} 在 JS 里用到，但没有任何 CSS 定义`);
}

// ⑤ 已经删掉的老类名不该再被引用
for (const dead of ["ds-fuse-seat", "ds-fuse-one", "ds-fuse-kicker", "dm-consensus-sign", "buildDebateConsensusStrip"]) {
  for (const [name, body] of [["JS", jsAll], ["CSS", cssAll]]) {
    if (body.includes(dead)) note(`已删除的 ${dead} 仍出现在 ${name} 里`);
  }
}

console.log(problems.length ? problems.map((p) => "❌ " + p).join("\n") : "✅ 静态检查全部通过");
console.log(`\n扫过：${jsFiles.length} 个 JS、${readdirSync("web").filter((f) => f.endsWith(".css")).length} 个 CSS、${readdirSync("web").filter((f) => f.endsWith(".html")).length} 个 HTML`);
