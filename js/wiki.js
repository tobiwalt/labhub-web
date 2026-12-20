// The group's wiki, read through the lab's Mac.
import * as C from "./core.js";
import { h, icon, section, row, glass, put, empty, searchBar, push, button } from "./ui.js";
import { LIVE, api, needsLab } from "./live.js";

const WIKI = "http://192.168.0.6", MAIN = "Main Page", pages = new Map();
// Only these come through, without any of their own scripts, styles or handlers.
const TAGS = new Set("A ABBR B BIG BLOCKQUOTE BR CAPTION CENTER CITE CODE DD DEL DIV DL DT EM FIGCAPTION FIGURE H1 H2 H3 H4 H5 H6 HR I IMG INS KBD LI OL P PRE S SMALL SPAN STRONG SUB SUP TABLE TBODY TD TFOOT TH THEAD TR TT U UL VAR".split(" "));
const DROP = new Set("SCRIPT STYLE LINK META IFRAME OBJECT EMBED FORM INPUT BUTTON TEXTAREA SELECT SVG MATH AUDIO VIDEO TEMPLATE NOSCRIPT BASE".split(" "));
const fileURL = (path) => "api/wiki/file?path=" + encodeURIComponent(path);

function clean(html, open) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll(".mw-editsection, .magnify").forEach((x) => x.remove());
  const walk = (from, to) => from.childNodes.forEach((n) => {
    if (n.nodeType === 3) return to.append(n.data);
    if (n.nodeType !== 1 || DROP.has(n.tagName.toUpperCase())) return;
    if (!TAGS.has(n.tagName)) return walk(n, to);
    if (n.tagName === "IMG") { const i = picture(n); if (i) to.append(i); return; }
    const el = n.tagName === "A" ? link(n, open) : document.createElement(n.tagName);
    if (/^H[1-6]$/.test(n.tagName) || n.id) { const id = n.id || (n.querySelector("[id]") || {}).id; if (id) el.dataset.at = id; }
    for (const a of ["colspan", "rowspan"]) if (/^\d{1,2}$/.test(n.getAttribute(a) || "")) el.setAttribute(a, n.getAttribute(a));
    walk(n, el);
    if (n.tagName === "TABLE") { const box = h("div", { class: "scroll" }, el); to.append(box); } else to.append(el);
  });
  const out = h("div", { class: "wiki" });
  walk(doc.body, out);
  return out;
}
const address = (u) => { try { return new URL(u, WIKI + "/mediawiki/index.php/"); } catch { return null; } };
function picture(n) {
  const u = address(n.getAttribute("src"));
  if (!u || u.host !== "192.168.0.6" || !u.pathname.startsWith("/mediawiki/images/")) return null;
  const w = Number(n.getAttribute("width")) || 0;
  return h("img", { src: fileURL(u.pathname), alt: n.getAttribute("alt") || "", loading: "lazy", style: w ? { width: w + "px" } : null });
}
function link(n, open) {
  const raw = n.getAttribute("href") || "", u = address(raw);
  if (raw.startsWith("#")) return h("a", { href: "#", onclick: (e) => { e.preventDefault(); const at = e.target.closest(".wiki").querySelector(`[data-at="${CSS.escape(decodeURIComponent(raw.slice(1)))}"]`); if (at) at.scrollIntoView({ block: "center" }); } });
  if (!u || !/^(https?|mailto|tel):$/.test(u.protocol)) return document.createElement("span");
  if (u.host === "192.168.0.6" && u.pathname.startsWith("/mediawiki/images/")) return h("a", { href: fileURL(u.pathname), target: "_blank", rel: "noopener" });
  const m = u.host === "192.168.0.6" && u.pathname.match(/^\/mediawiki\/index\.php(?:\/(.*))?$/), title = m && (u.searchParams.get("title") || (m[1] ? decodeURIComponent(m[1]) : ""));
  if (title && (!u.searchParams.get("action") || u.searchParams.get("action") === "view") && !/^(Special|Spezial|File|Datei|Image|Bild):/i.test(title)) return h("a", { href: "#", onclick: (e) => { e.preventDefault(); open(title.replace(/_/g, " ")); } });
  return h("a", { href: u.href, target: "_blank", rel: "noopener noreferrer" });
}

function reader(title, isMain) {
  const box = h("div"), go = (t) => push(wikiPage(t));
  const load = async (again) => {
    if (!again && pages.has(title)) return put(box, clean(pages.get(title), go));
    put(box, empty("book", "Loading…"));
    try { const p = await api("wiki?page=" + encodeURIComponent(title)); pages.set(title, p.html); put(box, clean(p.html, go)); }
    catch (e) { put(box, empty("warn", "Couldn't open this page", e.message, button("Try Again", () => load(true), { cls: "fit" }))); }
  };
  load();
  return { box, load, isMain };
}
const site = (title) => `${WIKI}/mediawiki/index.php/${encodeURIComponent(title.replace(/ /g, "_"))}`;
export function wikiPage(title) {
  const r = reader(title);
  return { title, quiet: title.length > 24, right: () => glass({ icon: "ext", label: "Open on the wiki", onclick: () => window.open(site(title), "_blank", "noopener") }, { icon: "refresh", label: "Reload", onclick: () => r.load(true) }), body: () => r.box };
}

let main, timer, asked = 0;
const box = h("div");
function draw(q) {
  if (!LIVE) return put(box, needsLab("book", "The wiki lives on the lab network", "Open LabHub on the lab's Mac to read it here. You need the lab Wi-Fi or VPN."));
  if (!q) { main = main || reader(MAIN, true); return put(box, main.box); }
}
async function find(q) {
  const mine = ++asked;
  if (!q.trim()) return draw("");
  try {
    const { hits } = await api("wiki/search?q=" + encodeURIComponent(q.trim()));
    if (mine === asked) put(box, hits.length ? section("", hits.map((t) => row({ icon: "book", title: t, onclick: () => push(wikiPage(t)), chev: true }))) : empty("search", "No Results", `Nothing on the wiki matches “${q}”.`));
  } catch (e) { if (mine === asked) put(box, empty("warn", "Couldn't search", e.message)); }
}
let query = "";
export const wikiTab = {
  title: "Wiki",
  right: () => (LIVE ? glass({ icon: "ext", label: "Open on the wiki", onclick: () => window.open(site(MAIN), "_blank", "noopener") }, { icon: "refresh", label: "Reload", onclick: () => main && main.load(true) }) : null),
  head: LIVE ? () => searchBar("Search the wiki", "", (v) => { query = v; clearTimeout(timer); timer = setTimeout(() => find(v), 300); }) : null,
  body: () => { if (!query) draw(""); return box; },
};
export { icon };
