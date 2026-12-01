// 页面资产版本一致性体检
//
// 真实事故（2026-11-30）：`web/selftest.html` 是 index.html 的一份副本，用来驱动真实入口做自检。
// 它把 `debate-stage.js?v=24`、`app.js?v=20261129m`、`debate-stage.css?v=21` 写死在自己里面，
// 而 index.html 早就升到 v29 / v-q / v25。于是「用 selftest 验收」看到的是**上一代的舞台**：
// 旧四框布局、CROSS 08/08、原帖切片病句——四个症状全中，查了半天以为线上有 bug。
// 另外 web/ 下还有 5 个 mock 旧数据的预览页，引用资产时不带 ?v=，缓存里永远是旧的。
//
// 这个测试把「以 index.html 为准」钉死：任何页面引用同名资产，版本号必须和 index.html 一致。

import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const WEB_DIR = path.join(path.dirname(path.dirname(path.dirname(fileURLToPath(import.meta.url)))), "web");
const PAGES = readdirSync(WEB_DIR).filter((name) => name.endsWith(".html"));

function pinsOf(html) {
  const pins = new Map();
  for (const match of html.matchAll(/\.\/([\w.-]+\.(?:css|js))\?v=([\w.-]+)/g)) {
    pins.set(match[1], match[2]);
  }
  return pins;
}

const indexPins = pinsOf(readFileSync(path.join(WEB_DIR, "index.html"), "utf8"));

test("页面资产版本：所有 html 里同名资产的 ?v= 必须和 index.html 一致", () => {
  const drift = [];
  for (const page of PAGES) {
    if (page === "index.html") continue;
    const pins = pinsOf(readFileSync(path.join(WEB_DIR, page), "utf8"));
    for (const [file, version] of pins) {
      const expected = indexPins.get(file);
      if (!expected) continue; // 只对 index.html 也引用的资产做约束
      if (expected !== version) drift.push(`${page}: ${file}?v=${version}（index.html 是 v=${expected}）`);
    }
  }
  assert.deepEqual(drift, [], `这些页面的资产版本落后了，会跑出「旧版舞台」：\n${drift.join("\n")}`);
});

test("页面资产：引用的本地 css/js 都必须带 ?v=（不带版本号会被浏览器缓存成旧文件）", () => {
  const missing = [];
  for (const page of PAGES) {
    const html = readFileSync(path.join(WEB_DIR, page), "utf8");
    for (const match of html.matchAll(/(?:src|href)="\.\/([\w.-]+\.(?:css|js))"/g)) {
      missing.push(`${page}: ${match[1]} 没有 ?v=`);
    }
  }
  assert.deepEqual(missing, [], `这些引用没有版本号：\n${missing.join("\n")}`);
});

test("页面资产：web/ 下不存在过期的 mock 预览页（旧四框假数据）", () => {
  const dead = ["debate-stage-preview.html", "pixel-fx-preview.html", "theme-preview.html", "theme-check-warm.html", "wait-preview.html"]
    .filter((name) => PAGES.includes(name));
  assert.deepEqual(dead, [], `这些旧预览页会让人以为线上还是旧版界面，已删除，别再加回来：${dead.join("、")}`);
});

test("版本号：manifest.json 的 version 必须和 app.js 里的 PET_BUILD 一致", () => {
  const manifest = JSON.parse(readFileSync(path.join(WEB_DIR, "manifest.json"), "utf8"));
  const app = readFileSync(path.join(WEB_DIR, "app.js"), "utf8");
  const match = app.match(/const PET_BUILD = "([\w.-]+)";/);
  assert.ok(match, "app.js 里找不到 PET_BUILD 常量");
  assert.equal(
    match[1],
    manifest.version,
    "改版本号时 manifest.json 和 PET_BUILD 必须一起改：右键菜单底部显示的是 PET_BUILD，"
      + "两边不一致的话排查「是不是还在跑旧代码」会被误导",
  );
});
