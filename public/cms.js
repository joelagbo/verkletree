const DEFAULTS = {
  owner: "joelagbo",
  repo: "verkletree",
  branch: "main",
  postsPath: "src/data/posts.json",
};

const CATEGORY_NAMES = { roots: "Roots", branches: "Branches", proofs: "Proofs", witness: "Witness" };

// Slugs that would clash with /blog/page/N/ pagination or other generated routes.
const reserved = new Set(["page", "blog", "contact", "category", "admin", "cms", "rss.xml"]);

// Body markup the visual (Quill) editor cannot keep: tables, figures, inline SVG diagrams, divs.
const RICH_MARKUP = /<(table|figure|svg|div|iframe|video|pre)\b/i;

const $ = (id) => document.getElementById(id);

const state = {
  token: sessionStorage.getItem("cms_token") || "",
  posts: [],
  postsSha: "",
  postsTrailingNewline: true,
  editingSlug: null,
  original: null,
  quill: null,
  mode: "visual",
  visualHtml: "",
  faq: [],
};

function settings() {
  return {
    owner: localStorage.getItem("cms_owner") || DEFAULTS.owner,
    repo: localStorage.getItem("cms_repo") || DEFAULTS.repo,
    branch: localStorage.getItem("cms_branch") || DEFAULTS.branch,
  };
}

function setStatus(msg, kind = "ok") {
  const el = $("cms-status");
  if (!msg) {
    el.className = "cms-status cms-hidden";
    el.textContent = "";
    return;
  }
  el.className = "cms-status " + kind;
  el.textContent = msg;
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function encode(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

function decode(b64) {
  const binary = atob(b64.replace(/\s/g, ""));
  const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function strip(html) {
  const tmp = document.createElement("div");
  tmp.innerHTML = html || "";
  return (tmp.textContent || "").replace(/\s+/g, " ").trim();
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
}

function slugify(value) {
  return value
    .toLowerCase()
    .replace(/<[^>]+>/g, "")
    .replace(/&[^;]+;/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}

function readingMinutes(html) {
  const words = strip(html).split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

/* ---------- Dates (kept as local "YYYY-MM-DDTHH:MM:SS", like the existing posts) ---------- */

function pad(n) {
  return String(n).padStart(2, "0");
}

function nowStamp() {
  const d = new Date();
  return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds());
}

function toInputDate(value) {
  const v = String(value || "");
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(v)) return v.length === 16 ? v + ":00" : v;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return nowStamp();
  return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds());
}

function fromInputDate(value) {
  if (!value) return nowStamp();
  return value.length === 16 ? value + ":00" : value;
}

/* ---------- GitHub ---------- */

async function gh(path, options = {}) {
  const { owner, repo } = settings();
  const res = await fetch("https://api.github.com/repos/" + owner + "/" + repo + "/" + path, {
    ...options,
    headers: {
      Authorization: "Bearer " + state.token,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { message: text };
  }
  if (!res.ok) throw new Error(data.message || res.status + " " + path);
  return data;
}

async function getFile(path) {
  const { branch } = settings();
  return gh("contents/" + path + "?ref=" + encodeURIComponent(branch));
}

async function readFileText(file) {
  // The contents API omits "content" for files over 1 MB; fall back to the raw media type.
  if (file.content) return decode(file.content);
  const { owner, repo, branch } = settings();
  const res = await fetch("https://api.github.com/repos/" + owner + "/" + repo + "/contents/" + file.path + "?ref=" + encodeURIComponent(branch), {
    headers: { Authorization: "Bearer " + state.token, Accept: "application/vnd.github.raw" },
  });
  if (!res.ok) throw new Error("Could not read " + file.path);
  return res.text();
}

async function putFile(path, contentB64, message, sha) {
  const { branch } = settings();
  const body = { message, content: contentB64, branch };
  if (sha) body.sha = sha;
  return gh("contents/" + path, {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

/* ---------- Views ---------- */

function show(view) {
  $("view-login").classList.toggle("cms-hidden", view !== "login");
  $("view-list").classList.toggle("cms-hidden", view !== "list");
  $("view-editor").classList.toggle("cms-hidden", view !== "editor");
  $("logout").style.visibility = view === "login" ? "hidden" : "visible";
}

function renderList(filter = "") {
  const q = filter.trim().toLowerCase();
  const rows = state.posts
    .filter((p) => !q || (p.title + " " + p.slug + " " + (p.excerpt || "") + " " + (CATEGORY_NAMES[p.category] || "")).toLowerCase().includes(q))
    .sort((a, b) => +new Date(b.date) - +new Date(a.date));
  $("post-count").textContent = rows.length + " post" + (rows.length === 1 ? "" : "s");
  $("post-rows").innerHTML = rows
    .map((p) => {
      return '<tr>' +
        '<td><strong>' + escapeHtml(strip(p.title)) + '</strong><div class="cms-help">/blog/' + escapeHtml(p.slug) + '/</div></td>' +
        '<td>' + escapeHtml(CATEGORY_NAMES[p.category] || p.category || "-") + '</td>' +
        '<td>' + escapeHtml((p.date || "").slice(0, 10)) + '</td>' +
        '<td class="cms-actions">' +
          '<button class="cms-btn secondary" data-edit="' + escapeHtml(p.slug) + '">Edit</button>' +
          '<button class="cms-btn danger" data-del="' + escapeHtml(p.slug) + '">Delete</button>' +
        '</td>' +
      '</tr>';
    })
    .join("");
}

/* ---------- Body editor ---------- */

function ensureQuill() {
  if (state.quill) return state.quill;
  state.quill = new Quill("#editor", {
    theme: "snow",
    placeholder: "Write the article...",
    modules: {
      toolbar: {
        container: [
          [{ header: [2, 3, false] }],
          ["bold", "italic", "underline", "link"],
          [{ list: "ordered" }, { list: "bullet" }],
          ["blockquote", "image"],
          ["clean"],
        ],
        handlers: {
          image: () => $("inline-image").click(),
        },
      },
    },
  });
  return state.quill;
}

function setQuillHtml(html) {
  const quill = ensureQuill();
  quill.setContents([], "silent");
  if (html) quill.clipboard.dangerouslyPasteHTML(0, html, "silent");
  state.visualHtml = quill.root.innerHTML;
}

function setMode(mode) {
  const quill = ensureQuill();
  if (mode === state.mode) return;
  if (mode === "html") {
    $("content-html").value = quill.root.innerHTML === "<p><br></p>" ? "" : quill.root.innerHTML;
  } else {
    const html = $("content-html").value;
    if (RICH_MARKUP.test(html)) {
      const ok = confirm("This body contains tables, figures, or diagrams. The visual editor can remove that markup. Switch to Visual anyway?");
      if (!ok) return;
    }
    setQuillHtml(html);
  }
  state.mode = mode;
  $("visual-wrap").hidden = mode !== "visual";
  $("content-html").hidden = mode !== "html";
  $("mode-visual").setAttribute("aria-pressed", String(mode === "visual"));
  $("mode-html").setAttribute("aria-pressed", String(mode === "html"));
  $("mode-visual").classList.toggle("active", mode === "visual");
  $("mode-html").classList.toggle("active", mode === "html");
  $("body-help").textContent = mode === "html"
    ? "Edit the raw HTML. Use this mode for posts with tables, figures, or SVG diagrams so their markup is kept exactly."
    : "The toolbar stays in view while you scroll the text. Drag the bottom-right corner of the box to make it taller.";
}

function currentBody() {
  if (state.mode === "html") return $("content-html").value.trim();
  const html = ensureQuill().root.innerHTML;
  return html === "<p><br></p>" ? "" : html;
}

/* ---------- FAQ ---------- */

function renderFaq() {
  $("faq-list").innerHTML = state.faq
    .map((item, i) =>
      '<div class="cms-faq" data-faq="' + i + '">' +
        '<div class="cms-row" style="margin-bottom:6px"><strong>Question ' + (i + 1) + '</strong>' +
        '<button class="cms-btn danger" type="button" data-remove-faq="' + i + '">Remove</button></div>' +
        '<input type="text" data-faq-q="' + i + '" placeholder="Question" value="' + escapeHtml(item.question) + '" />' +
        '<textarea rows="2" data-faq-a="' + i + '" placeholder="Answer">' + escapeHtml(item.answer) + '</textarea>' +
      '</div>')
    .join("");
}

/* ---------- Editor ---------- */

function setCaseOpen(post) {
  const hasCase = post && (post.category === "proofs" || post.client || post.clientLogo || post.serviceTag || post.period);
  $("case-details").open = Boolean(hasCase);
}

function openEditor(post) {
  ensureQuill();
  state.original = post ? post : null;
  state.editingSlug = post ? post.slug : null;
  $("editor-title").textContent = post ? "Edit post" : "New post";
  $("title").value = post ? post.title || "" : "";
  $("slug").value = post ? post.slug : "";
  delete $("slug").dataset.touched;
  $("shortTitle").value = post ? post.shortTitle || "" : "";
  $("date").value = post ? toInputDate(post.date) : nowStamp();
  $("category").value = post && CATEGORY_NAMES[post.category] ? post.category : "roots";
  $("author").value = post ? post.author || "" : "Joel Agbo";
  $("readingTime").value = post && post.readingTime ? String(post.readingTime) : "";
  $("excerpt").value = post ? post.excerpt || "" : "";
  $("cardSummary").value = post ? post.cardSummary || "" : "";
  $("seoTitle").value = post ? post.seoTitle || "" : "";
  $("client").value = post ? post.client || "" : "";
  $("serviceTag").value = post ? post.serviceTag || "" : "";
  $("period").value = post ? post.period || "" : "";
  $("clientLogo").value = post ? post.clientLogo || "" : "";
  $("clientLogoClass").value = post ? post.clientLogoClass || "" : "";
  setCaseOpen(post);
  state.faq = post && Array.isArray(post.faq) ? post.faq.map((f) => ({ question: f.question || "", answer: f.answer || "" })) : [];
  renderFaq();

  const content = post ? post.content || "" : "";
  // Existing posts open in HTML mode so saving never reformats their stored markup.
  // New posts start in the visual editor.
  state.mode = "visual";
  setQuillHtml(content);
  if (post) {
    $("content-html").value = content;
    state.mode = "html";
    $("visual-wrap").hidden = true;
    $("content-html").hidden = false;
    $("mode-visual").setAttribute("aria-pressed", "false");
    $("mode-html").setAttribute("aria-pressed", "true");
    $("mode-visual").classList.remove("active");
    $("mode-html").classList.add("active");
    $("body-help").textContent = RICH_MARKUP.test(content)
      ? "This post has tables, figures, or diagrams, so it opened in HTML mode to keep that markup exactly."
      : "Existing posts open in HTML mode so their stored markup stays exactly as written. Switch to Visual for simple edits.";
  } else {
    $("content-html").value = content;
    $("visual-wrap").hidden = false;
    $("content-html").hidden = true;
    $("mode-visual").setAttribute("aria-pressed", "true");
    $("mode-html").setAttribute("aria-pressed", "false");
    $("mode-visual").classList.add("active");
    $("mode-html").classList.remove("active");
    $("body-help").textContent = "The toolbar stays in view while you scroll the text. Drag the bottom-right corner of the box to make it taller.";
  }

  const preview = $("preview-post");
  if (post) {
    preview.href = "/blog/" + post.slug + "/";
    preview.hidden = false;
  } else {
    preview.hidden = true;
  }
  show("editor");
  setStatus("");
}

function optional(obj, key, value) {
  if (value !== "" && value !== undefined && value !== null) obj[key] = value;
}

function collectPost(existing) {
  const title = $("title").value.trim();
  const slug = slugify($("slug").value.trim() || title);
  if (!title) throw new Error("Title is required.");
  if (!slug) throw new Error("Slug is required.");
  if (reserved.has(slug)) throw new Error('"' + slug + '" is a reserved URL.');
  const clash = state.posts.find((p) => p.slug === slug && p.slug !== state.editingSlug);
  if (clash) throw new Error("That slug is already used.");
  const category = $("category").value;
  if (!CATEGORY_NAMES[category]) throw new Error("Pick a category.");

  const content = currentBody();
  if (!strip(content) && !/<img\b/i.test(content)) throw new Error("Body is required.");
  if (state.mode === "visual" && existing && RICH_MARKUP.test(existing.content || "") && !RICH_MARKUP.test(content)) {
    throw new Error("Saving from the visual editor would remove this post's tables or diagrams. Switch to HTML mode to keep them.");
  }

  const excerpt = $("excerpt").value.trim() || strip(content).slice(0, 160);
  const readingRaw = $("readingTime").value.trim();
  const readingTime = readingRaw ? Math.max(1, Math.round(Number(readingRaw))) : existing && existing.readingTime ? existing.readingTime : readingMinutes(content);
  if (!Number.isFinite(readingTime)) throw new Error("Reading time must be a number of minutes.");

  const faq = state.faq
    .map((f) => ({ question: f.question.trim(), answer: f.answer.trim() }))
    .filter((f) => f.question || f.answer);
  const halfFaq = faq.find((f) => !f.question || !f.answer);
  if (halfFaq) throw new Error("Each FAQ item needs both a question and an answer.");

  const fields = {
    slug,
    title,
    shortTitle: $("shortTitle").value.trim() || title,
    seoTitle: $("seoTitle").value.trim(),
    date: fromInputDate($("date").value),
    modified: existing ? nowStamp() : "",
    category,
    author: $("author").value.trim(),
    excerpt,
    cardSummary: $("cardSummary").value.trim() || excerpt,
    readingTime,
    content,
    faq,
    client: $("client").value.trim(),
    serviceTag: $("serviceTag").value.trim(),
    period: $("period").value.trim(),
    clientLogo: $("clientLogo").value.trim(),
    clientLogoClass: $("clientLogoClass").value,
  };
  if (!existing) fields.modified = fields.date;

  // Keep the existing key order and any extra fields, then drop optional fields left blank.
  const next = { ...(existing || {}) };
  const order = ["slug", "title", "shortTitle", "seoTitle", "date", "modified", "category", "author", "client", "serviceTag", "period", "clientLogo", "clientLogoClass", "excerpt", "cardSummary", "readingTime", "content", "faq"];
  const ordered = {};
  for (const key of order) {
    if (key === "faq") {
      if (faq.length) ordered.faq = faq;
      continue;
    }
    if (key === "seoTitle" || key === "author" || key === "client" || key === "serviceTag" || key === "period" || key === "clientLogo") {
      optional(ordered, key, fields[key]);
      continue;
    }
    if (key === "clientLogoClass") {
      if (fields.clientLogo) ordered.clientLogoClass = fields.clientLogoClass;
      continue;
    }
    ordered[key] = fields[key];
  }
  for (const key of Object.keys(next)) {
    if (!(key in ordered) && !order.includes(key)) ordered[key] = next[key];
  }
  return ordered;
}

async function savePosts(message) {
  const json = JSON.stringify(state.posts, null, 2) + (state.postsTrailingNewline ? "\n" : "");
  JSON.parse(json);
  const result = await putFile(DEFAULTS.postsPath, encode(json), message, state.postsSha);
  state.postsSha = result.content.sha;
}

async function loadFromGitHub() {
  setStatus("Loading posts from GitHub...");
  const postsFile = await getFile(DEFAULTS.postsPath);
  state.postsSha = postsFile.sha;
  const text = await readFileText(postsFile);
  state.postsTrailingNewline = text.endsWith("\n");
  const parsed = JSON.parse(text);
  if (!Array.isArray(parsed)) throw new Error("src/data/posts.json is not a list of posts.");
  state.posts = parsed;
  renderList($("search").value);
  show("list");
  setStatus("Loaded. Saves commit to GitHub and trigger a Pages rebuild.");
}

async function uploadPath(file, destPath) {
  const b64 = await fileToBase64(file);
  let sha;
  try {
    const existing = await getFile(destPath);
    sha = existing.sha;
  } catch {
    sha = undefined;
  }
  await putFile(destPath, b64, "Upload " + file.name, sha);
  return "/" + destPath.replace(/^public\//, "");
}

function uploadDest(file, folder) {
  const now = new Date();
  const month = pad(now.getMonth() + 1);
  const safe = file.name.replace(/[^\w.\-]+/g, "-").toLowerCase();
  return folder + "/" + now.getFullYear() + "/" + month + "/" + safe;
}

/* ---------- Events ---------- */

$("login-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  state.token = $("token").value.trim();
  if (!state.token) return;
  localStorage.setItem("cms_owner", $("owner").value.trim() || DEFAULTS.owner);
  localStorage.setItem("cms_repo", $("repo").value.trim() || DEFAULTS.repo);
  localStorage.setItem("cms_branch", $("branch").value.trim() || DEFAULTS.branch);
  sessionStorage.setItem("cms_token", state.token);
  try {
    await loadFromGitHub();
  } catch (err) {
    setStatus(err.message, "err");
    show("login");
  }
});

$("logout").addEventListener("click", () => {
  sessionStorage.removeItem("cms_token");
  state.token = "";
  $("token").value = "";
  show("login");
  setStatus("");
});

$("new-post").addEventListener("click", () => openEditor(null));
$("cancel-edit").addEventListener("click", () => {
  show("list");
  setStatus("");
});
$("search").addEventListener("input", () => renderList($("search").value));

$("title").addEventListener("input", () => {
  if (!state.editingSlug && !$("slug").dataset.touched) $("slug").value = slugify($("title").value);
});
$("slug").addEventListener("input", () => {
  $("slug").dataset.touched = "1";
});

$("mode-visual").addEventListener("click", () => setMode("visual"));
$("mode-html").addEventListener("click", () => setMode("html"));

$("add-faq").addEventListener("click", () => {
  state.faq.push({ question: "", answer: "" });
  renderFaq();
  const inputs = $("faq-list").querySelectorAll("[data-faq-q]");
  inputs[inputs.length - 1]?.focus();
});
$("faq-list").addEventListener("input", (event) => {
  const q = event.target.dataset.faqQ;
  const a = event.target.dataset.faqA;
  if (q !== undefined) state.faq[Number(q)].question = event.target.value;
  if (a !== undefined) state.faq[Number(a)].answer = event.target.value;
});
$("faq-list").addEventListener("click", (event) => {
  const i = event.target.closest("[data-remove-faq]")?.dataset.removeFaq;
  if (i === undefined) return;
  state.faq.splice(Number(i), 1);
  renderFaq();
});

$("logo-file").addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    setStatus("Uploading logo...");
    const safe = file.name.replace(/[^\w.\-]+/g, "-").toLowerCase();
    const url = await uploadPath(file, "public/logos/" + safe);
    $("clientLogo").value = url;
    setStatus("Logo uploaded: " + url);
  } catch (err) {
    setStatus(err.message, "err");
  }
  event.target.value = "";
});

$("inline-image").addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    setStatus("Uploading image...");
    const url = await uploadPath(file, uploadDest(file, "public/uploads"));
    if (state.mode === "html") {
      const ta = $("content-html");
      const tag = '<img src="' + url + '" alt="" />';
      ta.setRangeText(tag, ta.selectionStart, ta.selectionEnd, "end");
    } else {
      const range = state.quill.getSelection(true);
      state.quill.insertEmbed(range.index, "image", url);
    }
    setStatus("Image inserted: " + url + ". It goes live after the next Pages rebuild.");
  } catch (err) {
    setStatus(err.message, "err");
  }
  event.target.value = "";
});

$("post-rows").addEventListener("click", async (event) => {
  const edit = event.target.dataset.edit;
  const del = event.target.dataset.del;
  if (edit) {
    const post = state.posts.find((p) => p.slug === edit);
    if (post) openEditor(post);
  }
  if (del) {
    const post = state.posts.find((p) => p.slug === del);
    if (!post) return;
    if (!confirm('Delete "' + strip(post.title) + '"? This commits to GitHub.')) return;
    try {
      setStatus("Deleting...");
      state.posts = state.posts.filter((p) => p.slug !== del);
      await savePosts("Delete post: " + post.slug);
      renderList($("search").value);
      setStatus("Deleted. Cloudflare Pages will rebuild shortly.");
    } catch (err) {
      setStatus(err.message, "err");
      await loadFromGitHub().catch(() => {});
    }
  }
});

$("save-post").addEventListener("click", async () => {
  const button = $("save-post");
  try {
    const existing = state.editingSlug ? state.posts.find((p) => p.slug === state.editingSlug) : null;
    const next = collectPost(existing);
    const previous = state.posts;
    if (state.editingSlug) {
      state.posts = state.posts.map((p) => (p.slug === state.editingSlug ? next : p));
    } else {
      state.posts = [next, ...state.posts];
    }
    button.disabled = true;
    setStatus("Saving to GitHub...");
    try {
      await savePosts((existing ? "Update" : "Add") + " post: " + next.slug);
    } catch (err) {
      state.posts = previous;
      throw err;
    }
    state.editingSlug = next.slug;
    state.original = next;
    renderList($("search").value);
    show("list");
    setStatus("Saved. Cloudflare Pages will rebuild in about 1 to 2 minutes.");
  } catch (err) {
    setStatus(err.message, "err");
  } finally {
    button.disabled = false;
  }
});

$("owner").value = settings().owner;
$("repo").value = settings().repo;
$("branch").value = settings().branch;

if (state.token) {
  $("token").value = state.token;
  loadFromGitHub().catch((err) => {
    setStatus(err.message, "err");
    show("login");
  });
} else {
  show("login");
}
