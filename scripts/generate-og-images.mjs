#!/usr/bin/env node
// Builds 1200x630 branded PNG cards for news briefs and blog posts.
// Runs automatically before `astro build` and `astro dev`. A new JSON file in
// src/data/news/ or a new post in src/data/posts.json gets an image with no
// extra fields and no manual upload.

import { mkdirSync, readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import satori from "satori";
import { Resvg } from "@resvg/resvg-js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const fontsDir = join(root, "src", "assets", "fonts");
const outRoot = join(root, "public", "images", "og");
const WIDTH = 1200;
const HEIGHT = 630;

const CATEGORY_NAMES = {
  roots: "Roots",
  branches: "Branches",
  proofs: "Proofs",
  witness: "Witness",
};

function loadFont(name) {
  return readFileSync(join(fontsDir, name));
}

const fonts = [
  { name: "Inter", data: loadFont("Inter-Regular.ttf"), weight: 400, style: "normal" },
  { name: "Inter", data: loadFont("Inter-SemiBold.ttf"), weight: 600, style: "normal" },
  { name: "Inter", data: loadFont("Inter-Bold.ttf"), weight: 700, style: "normal" },
];

function wrapTitle(title) {
  const text = String(title || "").trim();
  if (text.length <= 52) return { text, size: 58 };
  if (text.length <= 78) return { text, size: 50 };
  if (text.length <= 110) return { text, size: 44 };
  return { text, size: 38 };
}

function card({ kicker, title, footer }) {
  const wrapped = wrapTitle(title);
  return {
    type: "div",
    props: {
      style: {
        width: WIDTH,
        height: HEIGHT,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        boxSizing: "border-box",
        padding: "56px 64px",
        background: "linear-gradient(145deg, #083E33 0%, #0E5A4A 48%, #1B7A65 100%)",
        color: "#F7F7F2",
        fontFamily: "Inter",
        overflow: "hidden",
      },
      children: [
        {
          type: "div",
          props: {
            style: {
              display: "flex",
              width: "100%",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 24,
            },
            children: [
              {
                type: "div",
                props: {
                  style: { display: "flex", flexDirection: "column", gap: 8, flexShrink: 0 },
                  children: [
                    {
                      type: "div",
                      props: {
                        style: {
                          fontSize: 22,
                          fontWeight: 700,
                          letterSpacing: 4,
                          textTransform: "uppercase",
                        },
                        children: "VerkleTree",
                      },
                    },
                    {
                      type: "div",
                      props: {
                        style: { fontSize: 18, color: "#D5E6DF", fontWeight: 400 },
                        children: "Provable Web3 Marketing",
                      },
                    },
                  ],
                },
              },
              {
                type: "div",
                props: {
                  style: {
                    display: "flex",
                    padding: "8px 16px",
                    borderRadius: 999,
                    background: "rgba(247,247,242,0.12)",
                    fontSize: 18,
                    fontWeight: 600,
                    maxWidth: 420,
                  },
                  children: kicker,
                },
              },
            ],
          },
        },
        {
          type: "div",
          props: {
            style: {
              display: "flex",
              width: "100%",
              fontSize: wrapped.size,
              fontWeight: 700,
              lineHeight: 1.18,
              letterSpacing: -1,
            },
            children: wrapped.text,
          },
        },
        {
          type: "div",
          props: {
            style: {
              display: "flex",
              width: "100%",
              justifyContent: "space-between",
              alignItems: "center",
              fontSize: 20,
              color: "#D5E6DF",
            },
            children: [
              { type: "div", props: { children: footer } },
              { type: "div", props: { children: "verkletree.com" } },
            ],
          },
        },
      ],
    },
  };
}

async function renderPng(element, dest) {
  const svg = await satori(element, { width: WIDTH, height: HEIGHT, fonts });
  const png = new Resvg(svg, { fitTo: { mode: "width", value: WIDTH } }).render().asPng();
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, png);
}

function loadNews() {
  const dir = join(root, "src", "data", "news");
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((file) => file.endsWith(".json") && !file.startsWith("_"))
    .map((file) => JSON.parse(readFileSync(join(dir, file), "utf8")));
}

export async function generateOgImages() {
  mkdirSync(join(outRoot, "news"), { recursive: true });
  mkdirSync(join(outRoot, "blog"), { recursive: true });

  await renderPng(
    card({
      kicker: "Education",
      title: "Crypto and Web3 guides, explainers, and protocol news",
      footer: "VerkleTree",
    }),
    join(outRoot, "default.png"),
  );

  const posts = JSON.parse(readFileSync(join(root, "src", "data", "posts.json"), "utf8"));
  for (const post of posts) {
    await renderPng(
      card({
        kicker: CATEGORY_NAMES[post.category] || "Blog",
        title: post.shortTitle || post.title,
        footer: "VerkleTree Blog",
      }),
      join(outRoot, "blog", `${post.slug}.png`),
    );
  }

  const news = loadNews();
  for (const item of news) {
    await renderPng(
      card({
        kicker: item.project || item.category || "News",
        title: item.title,
        footer: "VerkleTree News",
      }),
      join(outRoot, "news", `${item.slug}.png`),
    );
  }

  console.log(`Generated OG images: 1 default, ${posts.length} blog, ${news.length} news.`);
}

const isDirectRun = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  generateOgImages().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
