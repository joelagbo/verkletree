#!/usr/bin/env node
// Validates every news brief in src/data/news/ before a news PR is merged.
// Usage: node scripts/validate-news.mjs
// Exit code 0 means every file passed. Any error prints the file and exits 1.

import { readdirSync, readFileSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const newsDir = join(root, "src", "data", "news");
const postsPath = join(root, "src", "data", "posts.json");

const CATEGORIES = [
  "Protocol",
  "Layer 2",
  "ZK & Cryptography",
  "Clients & Infra",
  "DePIN & AI",
  "Security",
  "Dev Tooling",
];
const REQUIRED_STRINGS = [
  "slug",
  "title",
  "description",
  "date",
  "category",
  "project",
  "summary",
  "readTime",
  "content",
];
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const FILE_RE = /^(\d{4}-\d{2}-\d{2})-([a-z0-9]+(?:-[a-z0-9]+)*)\.json$/;
// ISO-8601 with an explicit timezone offset (or Z), e.g. 2026-12-26T09:00:00+01:00
const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/;
const DASH_RE = /[\u2013\u2014]/;
const WORD_MIN = 400;
const WORD_MAX = 500;

const errors = [];
const warnings = [];

function isValidIso(value) {
  return typeof value === "string" && ISO_RE.test(value) && !Number.isNaN(new Date(value).getTime());
}

function wordCount(html) {
  const text = String(html)
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z#0-9]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text ? text.split(" ").length : 0;
}

function findDashes(value, path, out) {
  if (typeof value === "string") {
    if (DASH_RE.test(value)) out.push(path);
  } else if (Array.isArray(value)) {
    value.forEach((v, i) => findDashes(v, path + "[" + i + "]", out));
  } else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) findDashes(v, path ? path + "." + k : k, out);
  }
}

if (!existsSync(newsDir)) {
  console.error("src/data/news/ does not exist.");
  process.exit(1);
}

const blogSlugs = new Set(JSON.parse(readFileSync(postsPath, "utf8")).map((p) => p.slug));
const files = readdirSync(newsDir)
  .filter((f) => f.endsWith(".json") && !f.startsWith("_"))
  .sort();
const seenSlugs = new Map();

for (const file of files) {
  const fail = (msg) => errors.push(file + ": " + msg);
  const warn = (msg) => warnings.push(file + ": " + msg);
  const nameMatch = FILE_RE.exec(file);
  if (!nameMatch) fail("file name must be YYYY-MM-DD-<slug>.json");

  let item;
  try {
    item = JSON.parse(readFileSync(join(newsDir, file), "utf8"));
  } catch (e) {
    fail("invalid JSON: " + e.message);
    continue;
  }
  if (!item || typeof item !== "object" || Array.isArray(item)) {
    fail("top level must be a JSON object");
    continue;
  }

  for (const key of REQUIRED_STRINGS) {
    if (typeof item[key] !== "string" || item[key].trim() === "") fail("missing or empty required field \"" + key + "\"");
  }
  if (item.seoTitle !== undefined && typeof item.seoTitle !== "string") fail("\"seoTitle\" must be a string");

  if (typeof item.slug === "string") {
    if (!SLUG_RE.test(item.slug)) fail("slug \"" + item.slug + "\" must be lowercase letters, digits, and hyphens");
    if (nameMatch && nameMatch[2] !== item.slug) fail("file name slug \"" + nameMatch[2] + "\" does not match slug \"" + item.slug + "\"");
    if (seenSlugs.has(item.slug)) fail("duplicate slug \"" + item.slug + "\" (also in " + seenSlugs.get(item.slug) + ")");
    else seenSlugs.set(item.slug, file);
  }

  if (typeof item.date === "string") {
    if (!isValidIso(item.date)) fail("\"date\" must be ISO-8601 with a timezone offset, got \"" + item.date + "\"");
    else if (nameMatch && !item.date.startsWith(nameMatch[1])) warn("file name date " + nameMatch[1] + " differs from \"date\" " + item.date);
  }
  if (item.modified !== undefined && !isValidIso(item.modified)) fail("\"modified\" must be ISO-8601 with a timezone offset");

  if (typeof item.category === "string" && !CATEGORIES.includes(item.category)) {
    fail("category \"" + item.category + "\" must be one of: " + CATEGORIES.join(", "));
  }

  if (!Array.isArray(item.tags) || item.tags.some((t) => typeof t !== "string" || !t.trim())) {
    fail("\"tags\" must be an array of non-empty strings");
  }

  if (typeof item.description === "string") {
    const len = item.description.length;
    if (len < 140 || len > 160) warn("description is " + len + " characters (target 140 to 160)");
  }

  if (!Array.isArray(item.sources) || item.sources.length === 0) {
    fail("\"sources\" must list at least one primary source");
  } else {
    item.sources.forEach((s, i) => {
      if (!s || typeof s.label !== "string" || !s.label.trim()) fail("sources[" + i + "].label is missing");
      if (!s || typeof s.url !== "string" || !/^https:\/\//.test(s.url)) fail("sources[" + i + "].url must be an https URL");
    });
  }

  if (item.relatedBlogSlugs !== undefined) {
    if (!Array.isArray(item.relatedBlogSlugs)) {
      fail("\"relatedBlogSlugs\" must be an array of blog slugs");
    } else {
      for (const slug of item.relatedBlogSlugs) {
        if (typeof slug !== "string" || !blogSlugs.has(slug)) fail("relatedBlogSlugs entry \"" + slug + "\" is not a slug in src/data/posts.json");
      }
    }
  }

  if (typeof item.content === "string") {
    const words = wordCount(item.content);
    if (words < WORD_MIN || words > WORD_MAX) warn("content is " + words + " words (target " + WORD_MIN + " to " + WORD_MAX + ")");
    const internal = item.content.match(/href="\/blog\/[^"]+"/g) || [];
    if (internal.length === 0) warn("content has no internal link to a /blog/ article");
    for (const href of internal) {
      const slug = href.slice('href="/blog/'.length, -1).replace(/\/$/, "");
      if (!blogSlugs.has(slug)) fail("internal link to /blog/" + slug + "/ does not match a post in src/data/posts.json");
    }
    const badLinks = item.content.match(/href="\/(?!blog\/|news\/|category\/|contact\/|about\/|#)[^"]*"/g) || [];
    for (const href of badLinks) warn("internal link " + href + " is outside /blog/, /news/, /category/, /about/");
    if (/<script|<iframe|\son[a-z]+=/i.test(item.content)) fail("content must not contain scripts, iframes, or inline event handlers");
  }

  const dashPaths = [];
  findDashes(item, "", dashPaths);
  for (const p of dashPaths) fail("em-dash or en-dash found in " + p);
}

for (const w of warnings) console.warn("warning: " + w);
if (errors.length) {
  for (const e of errors) console.error("error: " + e);
  console.error("\nNews validation failed: " + errors.length + " error(s) in " + files.length + " file(s).");
  process.exit(1);
}
console.log("News validation passed: " + files.length + " file(s), " + warnings.length + " warning(s).");
