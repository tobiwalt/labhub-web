// Ordering: by CAS number across the suppliers, or again what's in stock. All
// through ChemDB with your own login; nothing is placed before you confirm.
import * as C from "./core.js";
import { h, icon, section, row, sheet, ask, toast, put, empty, segmented, searchBar, button, field, push, tint } from "./ui.js";
import { LIVE, api, withLogin } from "./live.js";

const euro = (v) => (v == null ? "Price on request" : v.toLocaleString("de-DE", { style: "currency", currency: "EUR" }));
const input = (f, k, label, o = {}) => field(label, h("input", { value: f[k] || "", "aria-label": label, autocomplete: "off", ...o, oninput: (e) => { f[k] = e.target.value; } }));
const working = (text) => h("p", { class: "working", role: "status" }, icon("refresh", "spin"), text);
const list = (l) => l.map((x) => "• " + x).join("\n");
export const validCAS = (s) => {
  const m = (s || "").trim().match(/^(\d{2,7})-(\d\d)-(\d)$/);
  return !!m && [...(m[1] + m[2])].reverse().reduce((n, d, i) => n + (i + 1) * d, 0) % 10 === Number(m[3]);
};
const problem = (e) => toast(e.message || "That didn't work.", true);

/// Sends a filled-in form; ChemDB's own warnings are shown and can be accepted.
async function place(path, body, done) {
  let anyway = false;
  for (;;) {
    const r = await withLogin("chemdb", path, { ...body, anyway });
    if (!r) return false;
    if (r.result === "saved") { done(r); return true; }
    if (r.result === "failed") { await ask("Not ordered", list(r.messages)); return false; }
    if (!await ask(r.compound ? "ChemDB has a note on the compound" : "ChemDB has a note", list(r.messages), "Continue Anyway")) return false;
    anyway = true;
  }
}

// ---- again what's in stock -------------------------------------------------------------------
export async function reorderSheet(e) {
  let f = null, error = "", busy = false, sent = false;
  const s = sheet({ title: "Reorder", still: true, left: { label: "Cancel" }, right: () => ({ label: "Order", strong: true, off: !f || busy, onclick: send }), closed: () => { if (f && !sent) api("chem/cancel", {}).catch(() => {}); },
    body: () => [h("div", { class: "hero" }, h("b", {}, e.name), h("span", { class: "s mono" }, e.id)), error ? empty("warn", "Couldn't open the form", error, button("Try Again", load, { cls: "fit" })) : !f ? working("Opening ChemDB's form…") : busy ? working("Ordering in ChemDB…")
      : section("", [input(f, "amount", "Amount"), input(f, "purity", "Purity"), input(f, "price", "Price"), input(f, "supplier", "Supplier"), input(f, "orderNumber", "Order number")], "As ChemDB has it from last time. Check the price before you order.")] });
  async function load() { error = ""; s.draw(); try { f = await withLogin("chemdb", "chem/reorder", { id: e.id }); if (!f) return s.close(); } catch (x) { error = x.message; } s.draw(); s.bar(); }
  async function send() {
    if (!f.amount || !f.supplier) return toast("Amount and supplier are needed.", true);
    if (!await ask(`Order ${e.name}?`, `${f.amount} from ${f.supplier}${f.price ? ", " + f.price : ""}. This places the order in ChemDB under your name.`, "Order")) return;
    busy = true; s.draw();
    try { sent = await place("chem/place", f, () => toast("Reordered in ChemDB")); } catch (x) { problem(x); }
    busy = false; if (sent) { s.close(); C.refresh(); } else s.draw();
  }
  load();
}

// ---- by CAS number -----------------------------------------------------------------------------
const o = { cas: "", data: null, error: "", sort: "price", timer: 0 };
const page = h("div");
export function openOrder(cas = "") {
  if (cas && cas !== o.cas) { o.cas = cas; o.data = null; o.error = ""; }
  push({ title: "Order", head: () => searchBar("CAS number", o.cas, (v) => { o.cas = v.trim(); if (validCAS(o.cas)) look(); else { o.data = null; clearTimeout(o.timer); draw(); } }), body: () => { draw(); return page; } });
  if (validCAS(o.cas) && !o.data) look();
}
async function look() {
  const cas = o.cas;
  clearTimeout(o.timer); o.error = ""; o.data = { cas, searching: true, suppliers: [], offers: [], have: [] }; draw();
  try { await api("order/search", { cas }); poll(cas); } catch (e) { o.error = e.message; o.data = null; draw(); }
}
async function poll(cas) {
  try { const d = await api("order"); if (o.cas !== cas || d.cas !== cas) return; o.data = d; draw(); if (d.searching && page.isConnected) o.timer = setTimeout(() => poll(cas), 1200); }
  catch (e) { o.error = e.message; draw(); }
}
function draw() {
  const d = o.data;
  if (o.error) return put(page, empty("warn", "The search didn't work", o.error, button("Try Again", look, { cls: "fit" })));
  if (!d) return put(page, empty("cart", o.cas.length > 4 && !validCAS(o.cas) ? "That isn't a valid CAS number" : "Order a chemical", "Enter a CAS number. LabHub looks it up at the lab's suppliers, suggests where it goes and fills in ChemDB's form."));
  const by = { price: (x) => x.price ?? Infinity, unit: (x) => x.perUnit ?? Infinity }[o.sort], offers = [...d.offers].sort((a, b) => by(a) - by(b));
  put(page, d.have.length ? section("Already in stock", d.have.map((x) => row({ icon: "box", title: x.name, sub: [x.id, x.amount, x.purity].filter(Boolean).join(" · ") }))) : null,
    offers.length ? [segmented([{ id: "price", name: "Price" }, { id: "unit", name: "Price per Amount" }], o.sort, (v) => { o.sort = v; draw(); }),
      section(`${offers.length} pack${offers.length === 1 ? "" : "s"}`, offers.map((x) => h("button", { class: "row", onclick: () => orderSheet(x, d) }, h("span", { class: "main" }, h("span", { class: "t", style: { fontWeight: 600 } }, `${x.size} · ${x.supplier}`), h("span", { class: "s" }, [x.purity, x.number, x.availability].filter(Boolean).join(" · ")), x.note ? h("span", { class: "s" }, x.note) : null),
        h("span", { class: "end", style: { textAlign: "right" } }, h("b", { style: { color: "var(--ink)", fontWeight: 600 } }, euro(x.price)), x.perUnit ? h("small", { style: { display: "block" } }, `${euro(x.perUnit)}/${x.unit}`) : null), icon("right", "chev"))), "Tap a pack to order it. List prices; ChemDB's order goes out with the price you confirm.")]
      : d.searching ? null : empty("search", "No packs found", "None of the suppliers LabHub can read lists this number. Open the others below."),
    section("Suppliers", d.suppliers.map((x) => row({ title: x.name, href: x.state === "searching" ? null : x.url, end: x.state === "searching" ? icon("refresh", "spin") : h("span", { style: x.state === "found" ? { color: tint("green") } : null }, x.note), chev: x.state !== "searching" }))));
}

const COMPOUND = [["name", "Name"], ["synonyms", "Other names"], ["formula", "Formula"], ["mw", "Molar mass"], ["pictograms", "GHS pictograms"], ["h", "H phrases"], ["p", "P phrases"]];
function orderSheet(offer, d) {
  let f = null, error = "", busy = false, sent = false;
  const s = sheet({ title: "New Order", still: true, left: { label: "Cancel" }, right: () => ({ label: "Order", strong: true, off: !f || busy, onclick: send }), closed: () => { if (f && !sent) api("chem/cancel", {}).catch(() => {}); }, body: () => {
    const head = h("div", { class: "hero" }, h("b", {}, f ? f.name : offer.name || d.cas), h("span", { class: "s" }, `${d.cas} · ${offer.size} from ${offer.supplier} · ${euro(offer.price)}`));
    if (error) return [head, empty("warn", "Couldn't open the form", error, button("Try Again", load, { cls: "fit" }))];
    if (!f || busy) return [head, working(busy ? "Ordering in ChemDB…" : "Opening ChemDB's form…")];
    return [head, f.rules.length ? section("Before you order", f.rules.map((x) => h("div", { class: "row small" }, icon("info", "lead", "orange"), h("span", { class: "main" }, x)))) : null,
      section("Storage place", [field("Place", h("select", { "aria-label": "Storage place", onchange: (e) => { f.store = e.target.value; } }, f.stores.map((x) => h("option", { value: x.id, selected: x.id === f.store }, x.label)))), input(f, "number", "Number there", { placeholder: "Next free", inputmode: "numeric" })], `Suggested: ${f.place.prefix}${f.place.name ? `, ${f.place.name}` : ""} (${f.place.temperature}). ${f.place.reason}`),
      section("Order", [input(f, "amount", "Amount"), input(f, "purity", "Purity"), input(f, "price", "Price"), input(f, "supplier", "Supplier"), input(f, "orderNumber", "Order number")]),
      f.stocks.length ? section("In ChemDB already", f.stocks.map((x) => row({ title: x.id, sub: [x.amount, x.supplier, x.status].filter(Boolean).join(" · ") }))) : null,
      f.compound ? section("New compound", [...COMPOUND.map(([k, l]) => input(f.compound, k, l)), field("Signal word", h("select", { "aria-label": "Signal word", onchange: (e) => { f.compound.signal = e.target.value; } }, ["", "Achtung", "Gefahr"].map((x) => h("option", { value: x, selected: x === f.compound.signal }, x || "None"))))],
        `ChemDB doesn't have it yet, so it's created first. ${f.compound.source ? `From ${f.compound.source}. ` : ""}${f.compound.hazards ? "Check the hazards against the safety data sheet." : "No hazard data was found; add it from the safety data sheet."}`) : null];
  } });
  async function load() { error = ""; s.draw(); try { f = await withLogin("chemdb", "order/open", { offer: offer.id }); if (!f) return s.close(); } catch (e) { error = e.message; } s.draw(); }
  async function send() {
    if (!f.amount || !f.supplier || !f.orderNumber || !f.store) return toast("Amount, supplier, order number and place are needed.", true);
    if (!await ask(`Order ${f.name}?`, `${f.amount} from ${f.supplier}${f.price ? ", " + f.price : ""}, into ${f.store}.${f.compound ? " The compound is created in ChemDB first." : ""} This places the order under your name.`, "Order")) return;
    busy = true; s.draw();
    const { cas, amount, purity, price, supplier, orderNumber, store, number, compound } = f;
    try { sent = await place("order/place", { cas, amount, purity, price, supplier, orderNumber, store, number, compound }, (r) => { toast(r.id ? `Ordered as ${r.id}` : "Ordered in ChemDB"); if (r.note) setTimeout(() => toast(r.note), 2700); }); } catch (e) { problem(e); }
    busy = false; if (sent) { s.close(); C.refresh(); } else s.draw();
  }
  load();
}
export { LIVE };
