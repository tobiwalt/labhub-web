// Papers: your PubMed searches and journals, read straight from PubMed and Crossref.
import * as C from "./core.js";
import { h, icon, section, row, sheet, glass, menu, toast, put, empty, segmented, searchBar, button, tint, push, copy, lazyList, field, ask } from "./ui.js";

const PUBLIC = [["Nature", "1476-4687"], ["Science", "1095-9203"], ["Nature Chemistry", "1755-4349"], ["Nature Chemical Biology", "1552-4469"], ["Nature Biotechnology", "1546-1696"], ["Nature Methods", "1548-7105"], ["Nature Communications", "2041-1723"], ["Angewandte Chemie", "1521-3773"], ["JACS", "1520-5126"], ["J. Org. Chem.", "1520-6904"], ["Nucleic Acids Research", "1362-4962"], ["Cell Chemical Biology", "2451-9456"], ["Chemical Science", "2041-6539"], ["Organic Letters", "1523-7052"], ["ACS Chemical Biology", "1554-8937"]];
const issnOf = (title) => { const k = C.key(title), alias = { angewandte: "1521-3773", angewandtechemieinternationaledition: "1521-3773", journaloftheamericanchemicalsociety: "1520-5126", jorgchem: "1520-6904", thejournaloforganicchemistry: "1520-6904", nar: "1362-4962" }; return alias[k] || (PUBLIC.find(([n]) => C.key(n) === k) || (k.startsWith("angewandte") ? [0, "1521-3773"] : []))[1]; };
const st = { articles: [], at: 0, busy: "", failed: [], read: new Set(C.LS.get("papersRead", [])), starred: C.LS.get("papersStar", []), loaded: false };
const own = () => C.LS.get("papersOwn", { feeds: [], filters: [], hidden: [] });
const saveOwn = (o) => { C.LS.set("papersOwn", o); C.changed(false); };

/// Feeds the phone can read itself: PubMed allows it, other RSS feeds don't, so journals go through Crossref.
function feeds() {
  const given = C.state.data.papers ? C.state.data.papers.feeds : PUBLIC.map(([title, source]) => ({ title, kind: "issn", source, group: "watch" }));
  const usable = given.map((f) => (f.kind !== "rss" || /^https:\/\/pubmed\.ncbi\.nlm\.nih\.gov\/rss\//.test(f.source) ? f : issnOf(f.title) ? { ...f, kind: "issn", source: issnOf(f.title) } : null)).filter(Boolean);
  const o = own();
  return [...usable, ...o.feeds].filter((f) => !o.hidden.includes(f.source)).map((f) => ({ ...f, id: f.source }));
}
const filters = () => [...(C.state.data.papers ? C.state.data.papers.filters : [{ name: "Nucleic Acid Chemistry", keywords: ["oligonucleotide", "nucleoside", "nucleobase", "DNA", "RNA"] }]).map((f) => ({ ...f, given: true })), ...own().filters].filter((f) => !own().hidden.includes("filter:" + f.name));

// ---- reading -------------------------------------------------------------------------------------
const clean = (s) => { const d = new DOMParser().parseFromString((s || "").replace(/<(\/?)(jats:)?(p|title|sec)[^>]*>/gi, "\n"), "text/html"); return d.body.textContent.replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").trim(); };
async function get(url, tries = 4) {
  for (let i = 0; ; i++) {
    let r = null;
    try { r = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer" }); } catch (e) { if (i + 1 >= tries || !navigator.onLine) throw e; }
    if (r && r.ok) return r;
    if (r && r.status !== 429 && r.status < 500) throw new Error("HTTP " + r.status);
    if (i + 1 >= tries) throw new Error("HTTP " + (r ? r.status : 0));
    await new Promise((ok) => setTimeout(ok, 900 * 2 ** i));
  }
}
async function read(f) {
  if (f.kind === "rss") {
    const doc = new DOMParser().parseFromString(await (await get(f.source)).text(), "text/xml");
    const DC = "http://purl.org/dc/elements/1.1/", CONTENT = "http://purl.org/rss/1.0/modules/content/", t = (i, n) => { const e = i.getElementsByTagName(n)[0]; return e ? e.textContent : ""; }, ns = (i, u, n) => [...i.getElementsByTagNameNS(u, n)].map((e) => e.textContent);
    return [...doc.getElementsByTagName("item")].map((i) => {
      const doi = (ns(i, DC, "identifier").find((x) => x.startsWith("doi:")) || "").slice(4), body = clean(ns(i, CONTENT, "encoded")[0] || t(i, "description")), at = body.search(/ABSTRACT\b/), end = body.search(/\n(PMID:|DOI:)/);
      return { id: doi.toLowerCase() || t(i, "link"), feed: f.source, title: clean(t(i, "title")), journal: ns(i, DC, "source")[0] || f.title, authors: ns(i, DC, "creator").join(", "), date: Date.parse(t(i, "pubDate")) || Date.parse(ns(i, DC, "date")[0]) || 0, doi, url: doi ? "https://doi.org/" + doi : t(i, "link"), text: at >= 0 ? body.slice(at + 8, end > at ? end : undefined).replace(/^[:\s]+/, "").trim() : "" };
    }).filter((a) => a.title);
  }
  const base = f.kind === "prefix" ? `https://api.crossref.org/prefixes/${f.source}/works?sort=created&order=desc&rows=100&filter=type:posted-content` : `https://api.crossref.org/journals/${f.source}/works?sort=created&order=desc&rows=60`;
  const items = (await (await get(base + "&select=DOI,title,author,abstract,created,type,container-title")).json()).message.items;
  return items.filter((x) => x.title && x.title[0] && !["journal-issue", "component"].includes(x.type)).map((x) => ({ id: x.DOI.toLowerCase(), feed: f.source, title: clean(x.title[0]).replace(/\n/g, " "), journal: f.title, authors: (x.author || []).map((a) => [a.given, a.family || a.name].filter(Boolean).join(" ")).join(", "), date: x.created.timestamp, doi: x.DOI, url: "https://doi.org/" + x.DOI, text: clean(x.abstract).replace(/^abstract:?\s*/i, "") }));
}
export async function loadPapers(force) {
  if (st.busy) return;
  if (!st.loaded) { const kept = await C.DB.get("papers"); st.loaded = true; if (kept) { st.articles = kept.articles; st.at = kept.at; C.changed(false); } }
  if (!force && Date.now() - st.at < 36e5) return;
  const list = feeds(), found = new Map(st.articles.map((a) => [a.feed + "|" + a.id, a])); let n = 0, drawn = 0;
  const live = new Set(list.map((f) => f.source)), old = Date.now() - 120 * 864e5;
  // The newest 100 of each feed, four months back; a quiet feed keeps its last 15.
  const sort = () => { const count = {}; st.articles = [...found.values()].filter((a) => live.has(a.feed)).sort((a, b) => b.date - a.date).filter((a) => { count[a.feed] = (count[a.feed] || 0) + 1; return count[a.feed] <= 100 && (a.date > old || count[a.feed] <= 15); }); };
  st.failed = [];
  const step = async (f) => { try { (await read(f)).forEach((a) => found.set(f.source + "|" + a.id, a)); } catch { st.failed.push(f.title); } n++; st.busy = `Reading ${n} of ${list.length}…`; show(); if (Date.now() - drawn > 3500) { drawn = Date.now(); sort(); C.changed(false); } };
  st.busy = "Reading…"; C.changed(false);
  const show = () => { const el = document.querySelector("[data-papers]"); if (el) el.textContent = st.busy; };
  // Crossref wants one question at a time; PubMed takes three.
  const pub = list.filter((f) => f.kind === "rss"), rest = list.filter((f) => f.kind !== "rss"), line = async (q) => { for (let f; (f = q.shift());) await step(f); };
  await Promise.all([line(rest), line(pub), line(pub)]);
  sort();
  st.at = Date.now(); st.busy = "";
  await C.DB.set("papers", { articles: st.articles, at: st.at });
  C.changed(false);
}

// ---- keywords ------------------------------------------------------------------------------------------
const matchers = new Map();
function matcher(k) {
  if (!matchers.has(k)) {
    const exact = /\d/.test(k) || (k.match(/\p{Lu}/gu) || []).length >= 2, body = k.split("").map((c) => (/[-–]/.test(c) ? "[-–\\s]?" : c === " " ? "[\\s-]+" : c.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&"))).join("").replace(/(\[\\s-\]\+)+/g, "[\\s-]+");
    matchers.set(k, new RegExp(`(?:^|[^\\p{L}\\p{N}])${body}${exact ? "(?![\\p{L}\\p{N}])" : ""}`, exact ? "u" : "iu"));
  }
  return matchers.get(k);
}
const hits = (a, keys) => keys.filter((k) => k.trim() && matcher(k.trim()).test(a.title + "\n" + a.text));
const uniq = (l) => { const s = new Set(); return l.filter((a) => !s.has(a.id) && s.add(a.id)); };
const inGroup = (g) => { const s = new Set(feeds().filter((f) => f.group === g).map((f) => f.source)); return st.articles.filter((a) => s.has(a.feed)); };
const filtered = (f) => uniq(inGroup("watch").filter((a) => hits(a, f.keywords).length));
const unread = (l) => l.filter((a) => !st.read.has(a.id)).length;
const starred = (a) => st.starred.some((x) => x.id === a.id);
const keepRead = () => C.LS.set("papersRead", [...st.read].slice(-4000));

// ---- screens --------------------------------------------------------------------------------------------
const tile = (ic, color, title, sub, l, open) => h("button", { class: "row iconed", onclick: open }, h("span", { class: "tile", style: { "--c": tint(color) } }, icon(ic)), h("span", { class: "main" }, h("span", { class: "t" }, title), sub ? h("span", { class: "s clamp", style: { WebkitLineClamp: 1 } }, sub) : null), h("span", { class: "end count" }, unread(l) ? h("b", { style: { color: "var(--accent)", fontWeight: 600 } }, unread(l)) : l.length || ""), icon("right", "chev"));
export const papersPage = {
  title: "Papers", large: true,
  right: () => glass({ icon: "refresh", label: "Refresh", spin: !!st.busy, onclick: () => loadPapers(true) }, { icon: "more", label: "More", onclick: (e) => menu(e.currentTarget, [{ icon: "list", label: "Feeds…", onclick: feedsSheet }, { icon: "plus", label: "New Filter…", onclick: () => filterEditor() }]) }),
  body: () => {
    const all = feeds(), mine = uniq(st.articles.filter((a) => all.some((f) => f.source === a.feed && f.group !== "watch"))), group = (g) => all.filter((f) => f.group === g), feedRow = (ic, color) => (f) => { const l = st.articles.filter((a) => a.feed === f.source); return tile(ic, color, f.title, "", l, () => push(listPage(f.title, () => st.articles.filter((a) => a.feed === f.source)))); };
    return [h("p", { class: "foot", style: { padding: "0 32px 12px" }, "data-papers": true }, st.busy || (st.at ? `Updated ${C.ago(st.at)}` + (st.failed.length ? ` · not reached: ${st.failed.slice(0, 3).join(", ")}${st.failed.length > 3 ? ` +${st.failed.length - 3}` : ""}` : "") : "")),
      section("", [mine.length || group("pubmed").length ? tile("tray", "blue", "Your Feeds", "PubMed searches and journals", mine, () => push(listPage("Your Feeds", () => uniq(st.articles.filter((a) => all.some((f) => f.source === a.feed && f.group !== "watch")))))) : null, tile("star", "orange", "Starred", "", st.starred, () => push(listPage("Starred", () => st.starred, null, true)))]),
      section("Journal Watch", [...filters().map((f) => tile(f.icon && /circle|hex/.test(f.icon) ? "hex" : "filter", "purple", f.name, f.keywords.slice(0, 6).join(", "), filtered(f), () => push(listPage(f.name, () => filtered(f), f)))), row({ icon: "plus", title: "New Filter", link: true, onclick: () => filterEditor() })], `Filters run over ${group("watch").length} major journals and pick out papers that mention your keywords.`),
      group("pubmed").length ? section("PubMed Searches", group("pubmed").map(feedRow("search", "blue"))) : null, group("journals").length ? section("Journals & Topics", group("journals").map(feedRow("book", "teal"))) : null];
  },
};
function listPage(title, get, filter, keepAll) {
  const ui = { q: "", unread: !keepAll && get().some((a) => !st.read.has(a.id)) }, box = h("div"), still = new Set();
  const draw = () => {
    const q = C.fold(ui.q), l = get().filter((a) => (!ui.unread || !st.read.has(a.id) || still.has(a.id)) && (!q || C.fold(`${a.title} ${a.authors} ${a.journal} ${a.text}`).includes(q)));
    put(box, l.length ? h("div", { class: "sec" }, lazyList(l, (a) => articleRow(a, filter, () => { still.add(a.id); draw(); }), { cls: "group lined" })) : empty("news", ui.unread ? "All read" : "No papers", st.busy ? "Still reading the journals…" : ui.unread ? "You're up to date here." : ""));
  };
  const seg = h("div"), drawSeg = () => put(seg, segmented([{ id: "u", name: "Unread" }, { id: "a", name: "All" }], ui.unread ? "u" : "a", (v) => { ui.unread = v === "u"; still.clear(); drawSeg(); draw(); }));
  drawSeg();
  return { title, head: () => [searchBar("Search papers", "", (v) => { ui.q = v; draw(); }), keepAll ? null : seg], body: () => { draw(); return box; },
    right: () => (keepAll ? null : glass({ icon: "more", label: "More", onclick: (e) => menu(e.currentTarget, [{ icon: "okay", label: "Mark All Read", onclick: () => { get().forEach((a) => st.read.add(a.id)); keepRead(); still.clear(); draw(); } }, filter && !filter.given ? { icon: "pencil", label: "Edit Filter…", onclick: () => filterEditor(filter) } : null]) })) };
}
const when = (a) => (a.date ? C.fmt(new Date(a.date), { day: "numeric", month: "short", ...(new Date(a.date).getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }) }) : "");
const authors = (a) => { const l = a.authors.split(", "); return l.length > 4 ? `${l.slice(0, 3).join(", ")} … ${l.at(-1)}` : a.authors; };
const articleRow = (a, filter, after) => h("button", { class: "row paper" + (st.read.has(a.id) ? " read" : ""), onclick: () => { st.read.add(a.id); keepRead(); if (after) after(); article(a, filter); } }, h("i", { class: "unread" }), h("span", { class: "main" }, h("span", { class: "j" }, a.journal, " · ", when(a), starred(a) ? icon("star") : null), h("span", { class: "t" }, a.title), a.authors ? h("span", { class: "s clamp", style: { WebkitLineClamp: 1 } }, authors(a)) : null,
  a.text ? h("span", { class: "s clamp" }, a.text) : null, filter ? h("span", { class: "tags" }, hits(a, filter.keywords).slice(0, 5).map((k) => h("span", { class: "badge", style: { "--c": "var(--purple)" } }, k))) : null));
function article(a, filter) {
  const s = sheet({ title: "", body: () => h("article", { class: "article" }, h("span", { class: "dim", style: { fontSize: "15px" } }, a.journal, " · ", a.date ? C.fmt(new Date(a.date), { day: "numeric", month: "long", year: "numeric" }) : ""), h("h2", {}, a.title), a.authors ? h("p", { class: "dim", style: { fontSize: "15px" } }, a.authors) : null,
    filter ? h("div", { class: "tags" }, hits(a, filter.keywords).map((k) => h("span", { class: "badge", style: { "--c": "var(--purple)" } }, k))) : null,
    h("div", { class: "acts" }, h("a", { class: "btn", href: a.url, target: "_blank", rel: "noopener noreferrer" }, icon("globe"), "Open Article"), h("button", { class: "btn soft", "aria-label": "Share", onclick: () => (navigator.share ? navigator.share({ title: a.title, url: a.url }).catch(() => {}) : copy(a.url, "Link copied")) }, icon("share")),
      h("button", { class: "btn soft", "aria-label": starred(a) ? "Remove the star" : "Star", style: { "--b": "var(--orange)" }, onclick: () => { st.starred = starred(a) ? st.starred.filter((x) => x.id !== a.id) : [a, ...st.starred]; C.LS.set("papersStar", st.starred); s.draw(); } }, icon(starred(a) ? "star" : "staro"))),
    a.text ? [h("b", {}, "Abstract"), h("p", { class: "abs" }, a.text)] : h("p", { class: "dim" }, "No abstract in the feed — open the article to read it."), a.doi ? h("button", { class: "link", style: { textAlign: "left", fontSize: "13px" }, onclick: () => copy(a.doi, "DOI copied") }, "doi:" + a.doi) : null) });
}
function filterEditor(f) {
  const v = { name: f ? f.name : "", keys: f ? f.keywords.join(", ") : "" }, pre = h("div"), keys = () => v.keys.split(/[,\n]/).map((k) => k.trim()).filter(Boolean);
  const draw = () => { s.bar(); const l = keys().length ? filtered({ keywords: keys() }) : []; put(pre, section("Matches Now", l.length ? [...l.slice(0, 5).map((a) => row({ title: a.title, sub: a.journal, cls: "small" })), l.length > 5 ? row({ title: `and ${l.length - 5} more`, color: "ink2" }) : null] : row({ title: "No current papers match.", color: "ink2" }))); };
  const s = sheet({ title: f ? "Edit Filter" : "New Filter", still: true, left: { label: "Cancel" }, right: () => ({ label: "Save", strong: true, off: !v.name.trim() || !keys().length, onclick: () => { const o = own(); o.filters = [...o.filters.filter((x) => !f || x.name !== f.name), { name: v.name.trim(), keywords: keys() }]; s.close(); saveOwn(o); } }), body: () => [
    section("", h("div", { class: "row text" }, h("input", { placeholder: "Name", "aria-label": "Name", value: v.name, oninput: (e) => { v.name = e.target.value; s.bar(); } }))),
    section("Keywords", h("div", { class: "row text" }, h("textarea", { placeholder: "5fC, TET, olefination", "aria-label": "Keywords", value: v.keys, oninput: (e) => { v.keys = e.target.value; draw(); } })), "A paper shows up when its title or abstract mentions any of these. Abbreviations like 5fC or TET match only as a whole word with that exact case; other words match the start of a word. Separate several with commas."), pre,
    f ? section("", row({ title: "Delete Filter", cls: "act danger", onclick: async () => { if (!await ask(`Delete “${f.name}”?`, "", "Delete", true)) return; const o = own(); o.filters = o.filters.filter((x) => x.name !== f.name); s.close(); saveOwn(o); } })) : null] });
  draw();
}
function feedsSheet() {
  let link = "", name = "";
  const s = sheet({ title: "Feeds", still: true, body: () => { const o = own(), all = feeds();
    return [section("Add a Feed", [h("div", { class: "row text" }, h("input", { placeholder: "Name", "aria-label": "Name", value: name, oninput: (e) => { name = e.target.value; } })), h("div", { class: "row text" }, h("input", { type: "url", placeholder: "PubMed RSS link or a journal's ISSN", "aria-label": "PubMed link or ISSN", value: link, autocapitalize: "none", oninput: (e) => { link = e.target.value; } })),
      row({ title: "Add", cls: "act", onclick: () => { const t = link.trim(), issn = t.match(/^\d{4}-\d{3}[\dXx]$/), rss = /^https:\/\/pubmed\.ncbi\.nlm\.nih\.gov\/rss\/search\//.test(t); if (!issn && !rss) return toast("That's neither a PubMed RSS link nor an ISSN.", true); o.feeds.push({ title: name.trim() || (issn ? t : "PubMed search"), kind: issn ? "issn" : "rss", source: t, group: issn ? "journals" : "pubmed" }); link = name = ""; saveOwn(o); s.draw(); loadPapers(true); } })],
      "For a PubMed search: run it on pubmed.ncbi.nlm.nih.gov, choose “Create RSS” and paste the link here. For a journal, its ISSN, like 1520-5126. Your feeds stay on this phone."),
      [["pubmed", "PubMed Searches"], ["journals", "Journals & Topics"], ["watch", "Journal Watch"]].map(([g, t]) => { const l = all.filter((f) => f.group === g); return l.length ? section(t, l.map((f) => h("div", { class: "row small" }, h("span", { class: "main" }, f.title), h("button", { "aria-label": `Hide ${f.title}`, style: { color: "var(--red)" }, onclick: () => { if (o.feeds.some((x) => x.source === f.source)) o.feeds = o.feeds.filter((x) => x.source !== f.source); else o.hidden.push(f.source); saveOwn(o); s.draw(); } }, icon("minusc"))))) : null; }),
      o.hidden.length ? section("", row({ title: `Show the ${o.hidden.length} Hidden Feed${o.hidden.length > 1 ? "s" : ""} Again`, cls: "act", onclick: () => { o.hidden = []; saveOwn(o); s.draw(); } })) : null]; } });
}
export { field, button };
