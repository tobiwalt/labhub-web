// ChemDB: the group's stock, searchable on the phone, as a LabHub app last read it.
import * as C from "./core.js";
import { h, icon, section, row, sheet, glass, ask, toast, put, empty, segmented, chips, searchBar, button, tint, copy, lazyList } from "./ui.js";
import { thumbnail, openMap } from "./map.js";
import { LIVE, withLogin, inLab, liveButton } from "./live.js";
import { openOrder, reorderSheet, validCAS } from "./order.js";

export const CHEMDB = "http://192.168.0.6:8080/chemdb/faces/login.jsp";
const LOOK = { chemical: ["var(--accent)", "flask"], biological: ["var(--green)", "cells"], consumable: ["var(--orange)", "box"] };
const KIND_ICON = [[/solvent/i, "drop", "cyan"], [/acid/i, "warn", "red"], [/salt|inorganic/i, "cube", "indigo"], [/oxid/i, "bolt", "orange"], [/metal/i, "hex", "brown"], [/nucleo|oligo/i, "atom", "purple"], [/dye/i, "rainbow", "pink"], [/buffer/i, "tube", "teal"], [/resin/i, "layers", "gray"]];
const ui = { tab: "c", q: "", kind: "all", area: "", areaQ: "" };
const reaction = { ids: C.LS.get("reaction", []) };

/// Rows become entries once; the search text is made when first needed.
export const entries = () => C.memo("chem", () => {
  const d = C.state.data.chemicals;
  if (!d) return null;
  const spots = C.state.data.plan ? [...C.state.data.plan.locations].sort((a, b) => b.prefix.length - a.prefix.length) : [], cache = new Map();
  const spot = (id) => { const k = id.slice(0, 3); if (!cache.has(k)) cache.set(k, spots.find((s) => id.startsWith(s.prefix)) || null); return cache.get(k); };
  const list = d.rows.map(([id, name, alt, cas, formula, mw, amount, purity, hz, p, ghs, comment, k]) => ({ id, name: name || cas || "Unnamed", alt, cas, formula, mw, amount, purity, hz, p, ghs, comment, sort: d.kinds[k].name, kind: d.kinds[k].kind, area: (id[0] || "?").toUpperCase(), spot: spot(id) }));
  return Object.assign(list, { byID: new Map(list.map((e) => [e.id, e])) });
});
const text = (e) => e.text || (e.text = C.fold([e.name, e.alt, e.cas, e.formula, e.id, e.comment].join(" ")));
const byName = new Intl.Collator("en", { numeric: true, ignorePunctuation: true });
const sorted = () => C.memo("chemSorted", () => [...entries()].sort((a, b) => byName.compare(a.name, b.name)));
/// Every word has to appear; names that start with it come first.
function search(list, q) {
  const w = C.fold(q).split(/\s+/).filter(Boolean);
  if (!w.length) return list;
  const hit = list.filter((e) => w.every((x) => text(e).includes(x))), rank = (e) => { const n = C.fold(e.name); return n === w.join(" ") || e.cas === q.trim() || C.fold(e.id) === w[0] ? 0 : n.startsWith(w[0]) ? 1 : n.includes(w[0]) ? 2 : 3; };
  return hit.map((e) => [rank(e), e]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
}
const inList = (e) => reaction.ids.includes(e.id);
const flip = (e) => { reaction.ids = inList(e) ? reaction.ids.filter((x) => x !== e.id) : [...reaction.ids, e.id]; C.LS.set("reaction", reaction.ids); };

const page = h("div"); let timer;
export const chemPage = {
  title: "ChemDB", plain: true,
  right: () => glass({ icon: "refresh", label: "Refresh", spin: C.state.loading, onclick: C.refresh }, { icon: "cart", label: "Order a chemical", onclick: () => order(ui.tab === "c" && validCAS(ui.q) ? ui.q.trim() : "") }, ui.tab === "l" && reaction.ids.length ? { icon: "trash", label: "Clear the list", onclick: clear } : null),
  head: () => { const seg = h("div"), find = h("div"), kinds = h("div");
    const drawHead = () => {
      put(seg, segmented([{ id: "c", name: "Compounds" }, { id: "a", name: "Locations" }, { id: "l", name: reaction.ids.length ? `List (${reaction.ids.length})` : "List" }], ui.tab, (t) => { ui.tab = t; ui.area = ""; ui.areaQ = ""; C.changed(false); drawHead(); window.scrollTo(0, 0); }));
      put(find, ui.tab === "c" ? searchBar("Name, CAS, formula…", ui.q, (v) => { ui.q = v; clearTimeout(timer); timer = setTimeout(draw, 120); }) : ui.tab === "a" && ui.area ? searchBar(`Search in area ${ui.area}…`, ui.areaQ, (v) => { ui.areaQ = v; clearTimeout(timer); timer = setTimeout(draw, 120); }) : null);
      put(kinds, ui.tab === "c" ? chips([{ id: "all", name: "All" }, { id: "chemical", name: "Chemicals" }, { id: "biological", name: "Bio" }, { id: "consumable", name: "Consumables" }], ui.kind, (k) => { ui.kind = k; drawHead(); draw(); }) : null);
    };
    chemPage.drawHead = drawHead; drawHead();
    return h("div", {}, find, seg, kinds); },
  body: () => { draw(); return page; },
};
const order = (cas) => inLab("Ordering", () => openOrder(cas))();
async function clear() { if (await ask("Clear the entire reaction list?", "", "Clear All", true)) { reaction.ids = []; C.LS.set("reaction", []); chemPage.drawHead(); C.changed(false); } }
function draw() {
  if (!entries()) return put(page, C.state.loading ? empty("flask", "Loading the stock…") : empty("flask", "No stock list yet", "The chemicals aren't in the group's data yet. The lab's Mac has them.", LIVE ? null : liveButton()));
  (ui.tab === "c" ? compounds : ui.tab === "a" ? (ui.area ? area : areas) : reactionList)();
}
const counter = (t) => h("div", { class: "counter" }, h("span", { class: "glass" }, t));
const count = (n) => n.toLocaleString("de-DE");
function compounds() {
  const all = sorted(), l = search(ui.kind === "all" ? all : all.filter((e) => e.kind === ui.kind), ui.q);
  put(page, l.length ? lazyList(l, card, { cls: "compounds" }) : empty("search", /^\d{2,7}-\d\d-\d$/.test(ui.q.trim()) ? `${ui.q.trim()} isn't in stock` : "No Results", ui.q ? `Nothing in the stock matches “${ui.q}”.` : "", ui.q ? button(validCAS(ui.q) ? `Order ${ui.q.trim()}` : "Order by CAS Number", () => order(validCAS(ui.q) ? ui.q.trim() : ""), { cls: "fit", ic: "cart" }) : null), l.length ? counter(`${count(l.length)} of ${count(all.length)}`) : null);
}
const look = (e) => { const k = LOOK[e.kind] || LOOK.chemical, s = e.kind === "chemical" && KIND_ICON.find((x) => x[0].test(e.sort)); return { border: k[0], color: s ? tint(s[2]) : k[0], icon: s ? s[1] : k[1] }; };
function addButton(e, cls, after) {
  const b = h("button", { class: cls, onclick: (ev) => { ev.stopPropagation(); flip(e); paint(); chemPage.drawHead(); if (after) after(); } }), paint = () => { b.classList.toggle("in", inList(e)); b.setAttribute("aria-label", inList(e) ? "Remove from the reaction list" : "Add to the reaction list"); put(b, icon(inList(e) ? "okay" : "plusc")); };
  paint();
  return b;
}
function card(e) {
  const k = look(e);
  return h("div", { class: "comp", role: "button", tabindex: "0", style: { "--k": k.border, "--c": k.color }, onclick: () => compoundSheet(e), onkeydown: (ev) => ev.key === "Enter" && compoundSheet(e) },
    h("div", { class: "top" }, h("span", { class: "ic" }, icon(k.icon)), h("span", {}, h("b", { class: "clamp" }, e.name), e.alt ? h("small", { class: "clamp", style: { WebkitLineClamp: 1 } }, e.alt) : null)), addButton(e, "add"),
    h("div", { class: "meta" }, e.cas ? h("span", { class: "cas" }, e.cas) : null, h("span", { class: "id" }, e.id)), e.amount || e.purity ? h("div", { class: "meta" }, e.amount ? h("span", {}, icon("weight"), e.amount) : null, e.purity ? h("span", {}, icon("seal"), e.purity) : null) : null);
}
const small = (e, after) => h("div", { class: "row", role: "button", tabindex: "0", onclick: () => compoundSheet(e) }, h("span", { class: "main" }, h("span", { class: "t clamp", style: { fontSize: "15px", fontWeight: 500 } }, e.name), h("span", { class: "s" }, h("span", { class: "mono" }, e.id), [e.cas, e.amount].filter(Boolean).map((x) => " · " + x))), addButton(e, "add" + (inList(e) ? " in" : ""), after));
function areas() {
  const by = new Map(); entries().forEach((e) => by.set(e.area, [...(by.get(e.area) || []), e]));
  put(page, section(`${by.size} storage areas · ${count(entries().length)} compounds`, [...by].sort().map(([a, l]) => { const names = [...new Set(l.map((e) => e.spot).filter(Boolean))].sort((x, y) => x.prefix.localeCompare(y.prefix)).map((s) => `${s.prefix} ${s.name}`);
    return row({ lead: h("span", { class: "area" }, a), title: h("b", { style: { fontWeight: 600 } }, "Area " + a), sub: h("span", { class: "clamp", style: { WebkitLineClamp: 1 } }, names.length ? names.slice(0, 2).join(" · ") + (names.length > 2 ? ` +${names.length - 2} more` : "") : count(l.length) + " compounds"), end: h("b", { class: "link", style: { fontWeight: 600 } }, count(l.length)), chev: true, onclick: () => { ui.area = a; ui.areaQ = ""; chemPage.drawHead(); draw(); window.scrollTo(0, 0); } }); })));
}
function area() {
  const l = search(entries().filter((e) => e.area === ui.area), ui.areaQ), by = new Map();
  l.forEach((e) => { const k = e.spot ? e.spot.prefix : ui.area; by.set(k, [...(by.get(k) || []), e]); });
  put(page, h("div", { style: { padding: "0 16px 10px" } }, h("button", { class: "link", style: { display: "flex", alignItems: "center", gap: "4px" }, onclick: () => { ui.area = ""; chemPage.drawHead(); draw(); } }, icon("left"), "All Areas")),
    l.length ? [...by].sort((a, b) => a[0].localeCompare(b[0])).map(([p, x]) => { const s = x[0].spot; return h("section", { class: "sec" }, h("h3", {}, icon(s && /therm|snow/.test(s.icon) ? "snow" : "box"), h("span", {}, s ? s.name : p, h("small", { class: "mono", style: { display: "block", fontSize: "11px", fontWeight: 400 } }, p, s && s.badge ? " · " + s.badge : "")), s && s.pin ? h("button", { class: "end link", onclick: () => openMap({ location: s }) }, "Plan") : null), lazyList(x.sort((a, b) => byName.compare(a.id, b.id)), (e) => small(e), { cls: "group lined" })); }) : empty("search", "No Results", `Nothing in area ${ui.area} matches.`));
}
function reactionList() {
  const l = reaction.ids.map((id) => entries().byID.get(id)).filter(Boolean), by = new Map(); l.forEach((e) => by.set(e.area, [...(by.get(e.area) || []), e]));
  if (!l.length) return put(page, empty("list", "No compounds added yet", "Tap ＋ on any compound to add it to your reaction list."));
  put(page, section("", h("div", { class: "row", style: { justifyContent: "space-around", textAlign: "center" } }, [[l.length, "Compounds"], [by.size, "Locations"]].map(([n, t]) => h("span", {}, h("b", { class: "link", style: { fontSize: "28px", display: "block" } }, n), h("small", { class: "dim" }, t))))),
    [...by].sort().map(([a, x]) => section(`Storage Area ${a}`, x.map((e) => small(e, () => C.changed(false))), "", "pin")));
}

/// Borrow, mark empty, request deletion: ChemDB's own buttons.
const ACTIONS = [["borrow", "Borrow", "person", "ChemDB shows you as the one who has it."], ["markEmpty", "Mark Empty", "drop", "ChemDB marks this stock as used up."], ["requestDeletion", "Delete", "trash", "ChemDB asks for this stock to be deleted.", true]];
let acting = false;
async function act(e, action, title, text, red) {
  if (acting || !await ask(`${title}: ${e.id}?`, `${e.name}. ${text}`, title, !!red)) return;
  acting = true; const wait = setTimeout(() => toast("Working in ChemDB…"), 800);
  try { if (await withLogin("chemdb", "chem/action", { id: e.id, action })) { toast(`${title}: done in ChemDB`); C.refresh(true); } } catch (x) { toast(x.message, true); }
  clearTimeout(wait); acting = false;
}

// ---- one compound -----------------------------------------------------------------------------------------
const PICTO = { 1: ["bolt", "Explosive"], 2: ["bolt", "Flammable"], 3: ["bolt", "Oxidising"], 4: ["tube", "Gas"], 5: ["tube", "Corrosive"], 6: ["x", "Toxic"], 7: ["warn", "Irritant"], 8: ["person", "Health hazard"], 9: ["drop", "Environment"] };
const formula = (f) => (f || "").split(/(\d+)/).map((x, i) => (i % 2 ? h("sub", {}, x) : x));
export function compoundSheet(e) {
  const phrases = C.state.data.chemicals.phrases, look0 = look(e), codes = (t) => (t || "").split(/[,;]\s*|\s{2,}/).map((x) => x.trim()).filter(Boolean), chosen = h("p", { class: "foot" });
  const meaning = (c) => phrases[c] || c.split("+").map((x) => phrases[x.trim()]).filter(Boolean).join(" ") || "No text for this code.";
  const code = (c) => h("button", { onclick: () => put(chosen, h("b", {}, c), " — ", meaning(c)) }, c);
  const hz = codes(e.hz), pr = codes(e.p), ghs = [...new Set((e.ghs || "").match(/[1-9]/g) || [])], cas = /^\d{2,7}-\d\d-\d$/.test(e.cas);
  const img = cas && e.kind === "chemical" ? h("img", { class: "struct", alt: "Structure of " + e.name, referrerpolicy: "no-referrer", src: `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/${e.cas}/PNG?image_size=400x400`, onerror: () => img.replaceWith(tile()) }) : null;
  const tile = () => h("span", { class: "tile", style: { width: "76px", height: "76px", borderRadius: "20px", "--c": look0.color } }, icon(look0.icon));
  const s = sheet({ title: "", body: () => [
    h("div", { class: "hero" }, img || tile(), h("b", { style: { overflowWrap: "anywhere" } }, e.name), e.alt ? h("span", { class: "s" }, e.alt) : null, e.formula ? h("span", { class: "s" }, formula(e.formula)) : null, e.cas ? h("button", { class: "badge", style: { fontSize: "14px", padding: "5px 12px" }, onclick: () => copy(e.cas, "CAS number copied") }, "CAS " + e.cas, icon("copy")) : null),
    section("", [row({ icon: inList(e) ? "minusc" : "plusc", title: inList(e) ? "Remove from Reaction List" : "Add to Reaction List", tint: inList(e) ? "red" : "accent", color: inList(e) ? "red" : "accent", onclick: () => { flip(e); chemPage.drawHead(); C.changed(false); s.draw(); } }),
      row({ icon: "cart", title: "Reorder…", link: true, onclick: inLab("Reordering", () => reorderSheet(e)) }),
      cas ? row({ icon: "search", title: "Compare Suppliers", link: true, onclick: inLab("Ordering", () => { s.close(); openOrder(e.cas); }) }) : null]),
    section("In ChemDB", ACTIONS.map(([id, title, ic, text, red]) => row({ icon: ic, tint: red ? "red" : "accent", title, color: red ? "red" : "accent", onclick: inLab(title, () => act(e, id, title, text, red)) })), "These go into ChemDB right away, under your own login."),
    section("Storage", [row({ title: "Inventory ID", end: h("button", { class: "mono", onclick: () => copy(e.id, "Inventory ID copied") }, e.id) }), e.spot ? row({ title: "Place", end: e.spot.name }) : row({ title: "Area", end: e.area }), e.spot && e.spot.badge ? row({ title: "Conditions", end: e.spot.badge }) : null, e.amount ? row({ title: "Amount", end: e.amount }) : null], "", "box"),
    e.spot && (e.spot.pin || e.spot.room) ? h("section", { class: "sec" }, h("h3", {}, icon("map"), `Floor Plan${e.spot.room ? " – " + e.spot.room : ""}`), h("div", { class: "group" }, thumbnail({ location: e.spot }))) : null,
    section("Properties", [row({ title: "Kind", end: e.sort }), e.formula ? row({ title: "Formula", end: h("span", {}, formula(e.formula)) }) : null, e.mw ? row({ title: "Molar mass", end: /[a-z]/i.test(e.mw) ? e.mw : e.mw + " g/mol" }) : null, e.purity ? row({ title: "Purity", end: e.purity }) : null], "", "atom"),
    e.kind === "chemical" || hz.length ? h("section", { class: "sec" }, h("h3", {}, icon("shield"), "Safety"), h("div", { class: "group" }, ghs.length ? h("div", { class: "ghs" }, ghs.map((g) => h("span", {}, h("i", {}, icon(PICTO[g][0])), PICTO[g][1]))) : null, hz.length ? h("div", { class: "codes" }, h("h4", {}, "Hazards"), hz.map(code)) : null, pr.length ? h("div", { class: "codes" }, h("h4", {}, "Precautions"), pr.map(code)) : null,
      hz.length || ghs.length ? null : row({ title: "No hazard data on file.", sub: "Check the safety data sheet.", color: "ink2" }), cas ? row({ icon: "ext", title: "Safety on PubChem", link: true, href: "https://pubchem.ncbi.nlm.nih.gov/#query=" + e.cas }) : null), chosen.textContent ? chosen : (put(chosen, hz.length ? "Tap a code to read what it means." : ""), chosen)) : null,
    e.comment ? section("Notes", h("div", { class: "row small" }, h("span", { class: "main", style: { whiteSpace: "pre-wrap" } }, e.comment)), "", "note") : null] });
}
export { toast };
