// 扩展包体检：web/ 是 Chrome 扩展的根目录，有些命名规则会让**整包**加载失败。
//
// 真实事故（2026-11-29，队友拉完代码报「Chrome 加载不了扩展」）：
//   web/_real-debate.json  —— 截图页的数据文件，我图省事用了下划线开头。
//   Chrome 规定「扩展包内以 _ 开头的文件/目录是系统保留的」，于是整包被拒，
//   而报告里只说扩展无法加载，看不出是哪个文件。
// 所以这里把它固化成测试：以后任何人往 web/ 里塞 _xxx 都会被拦下。

import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const WEB_DIR = path.join(path.dirname(path.dirname(path.dirname(fileURLToPath(import.meta.url)))), "web");

// 递归列出 web/ 下所有条目（相对路径，用 / 分隔，便于报错时直接复制）
function listEntries(dir, prefix = "") {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    const rel = prefix ? `${prefix}/${name}` : name;
    out.push(rel);
    if (statSync(full).isDirectory()) out.push(...listEntries(full, rel));
  }
  return out;
}

test("扩展包：web/ 下不允许出现下划线开头的文件/目录（Chrome 保留名，会让整包加载失败）", () => {
  const bad = listEntries(WEB_DIR).filter((rel) => rel.split("/").some((part) => part.startsWith("_")));
  assert.deepEqual(bad, [], `这些名字会让扩展整包被拒，请改名：${bad.join("、")}`);
});

test("扩展包：manifest.json 能解析，且 MV3 字段齐全", () => {
  const raw = readFileSync(path.join(WEB_DIR, "manifest.json"), "utf8");
  const manifest = JSON.parse(raw);
  assert.equal(manifest.manifest_version, 3, "扩展要用 MV3");
  assert.ok(manifest.name && manifest.version, "name / version 不能缺");
});

test("扩展包：manifest 里引用的本地文件都真实存在", () => {
  const manifest = JSON.parse(readFileSync(path.join(WEB_DIR, "manifest.json"), "utf8"));
  const referenced = new Set();
  const collect = (value) => {
    if (typeof value === "string") {
      // 只查本地相对路径（排除 http(s)、chrome-extension:// 这类）
      if (/\.(js|css|html|png|svg|json)$/u.test(value) && !/^[a-z]+:/iu.test(value)) referenced.add(value.replace(/^\.\//u, ""));
      return;
    }
    if (Array.isArray(value)) value.forEach(collect);
    else if (value && typeof value === "object") Object.values(value).forEach(collect);
  };
  collect(manifest);
  const missing = [...referenced].filter((rel) => {
    try {
      statSync(path.join(WEB_DIR, rel));
      return false;
    } catch {
      return true;
    }
  });
  assert.deepEqual(missing, [], `manifest 引用了不存在的文件：${missing.join("、")}`);
});
