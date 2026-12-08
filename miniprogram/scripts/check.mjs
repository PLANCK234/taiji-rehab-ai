#!/usr/bin/env node
/**
 * Static project check (no WeChat devtools needed):
 * - every JSON file parses;
 * - every page in app.json has .ts/.wxml/.wxss/.json;
 * - tabBar pages are registered pages;
 * - every usingComponents path resolves to a component with all four files;
 * - pages do not use wx.showModal (critical confirmations must stay in-page);
 * - every <button> in WXML declares hover-class (tap feedback).
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];
const EXTENSIONS = [".ts", ".wxml", ".wxss", ".json"];

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name.startsWith(".")) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

function readJson(file) {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    errors.push(`${relative(root, file)}: invalid JSON (${error.message})`);
    return null;
  }
}

const files = walk(root);
for (const file of files.filter((name) => name.endsWith(".json"))) readJson(file);

const app = readJson(join(root, "app.json"));
const pages = app?.pages ?? [];
if (pages.length === 0) errors.push("app.json: no pages");
for (const page of pages) {
  for (const ext of EXTENSIONS) {
    if (!existsSync(join(root, page + ext))) errors.push(`page ${page}: missing ${ext}`);
  }
}
for (const tab of app?.tabBar?.list ?? []) {
  if (!pages.includes(tab.pagePath)) errors.push(`tabBar ${tab.pagePath}: not in pages`);
}

function checkComponents(owner, using) {
  for (const [tag, path] of Object.entries(using ?? {})) {
    const base = path.startsWith("/") ? join(root, path) : resolve(dirname(owner), path);
    for (const ext of EXTENSIONS) {
      if (!existsSync(base + ext)) errors.push(`${relative(root, owner)}: component <${tag}> missing ${ext}`);
    }
    const json = existsSync(base + ".json") ? readJson(base + ".json") : null;
    if (json && json.component !== true) errors.push(`${relative(root, base)}.json: "component": true required`);
  }
}
checkComponents(join(root, "app.json"), app?.usingComponents);
for (const file of files.filter((name) => name.endsWith(".json") && /[\\/](pages|components)[\\/]/.test(name))) {
  const json = readJson(file);
  if (json) checkComponents(file, json.usingComponents);
}

for (const file of files.filter((name) => /[\\/]pages[\\/].*\.ts$/.test(name))) {
  if (/wx\.showModal\s*\(/.test(readFileSync(file, "utf8"))) {
    errors.push(`${relative(root, file)}: wx.showModal is not allowed; use an in-page two-step confirm`);
  }
}
for (const file of files.filter((name) => name.endsWith(".wxml"))) {
  const text = readFileSync(file, "utf8");
  for (const match of text.matchAll(/<button\b[^>]*>/g)) {
    if (!/hover-class=/.test(match[0])) errors.push(`${relative(root, file)}: <button> without hover-class`);
  }
}

if (errors.length) {
  console.error(`check failed (${errors.length}):\n- ${errors.join("\n- ")}`);
  process.exit(1);
}
console.log(`check ok: ${pages.length} pages, ${files.filter((n) => n.endsWith(".json")).length} JSON files`);
