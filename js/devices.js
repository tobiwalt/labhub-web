// Devices: status, the device sheet, the machine schedule and the leaderboards.
import * as C from "./core.js";
import { h, icon, section, row, sheet, glass, ask, toast, put, empty, segmented, chips, searchBar, field, button, tint, push } from "./ui.js";
import { who, whoLine, personCard, jobsSheet, photo } from "./people.js";
import { openMap, planRow } from "./map.js";
import { LIVE, api, withLogin, goLive, inLab, liveButton } from "./live.js";

const { D } = C;
export const BOOKED = "http://192.168.0.6/booked/Web/";
export const STATUS = { operational: { name: "Operational", tint: "green", icon: "okay" }, issue: { name: "Issue", tint: "orange", icon: "warn" }, down: { name: "Down", tint: "red", icon: "stop" }, maintenance: { name: "Maintenance", tint: "blue", icon: "tools" } };
const CATS = { chromatography: ["Chromatography", "chart"], massSpec: ["Mass Spec", "pulse"], spectroscopy: ["Spectroscopy", "rainbow"], coldStorage: ["Cold Storage", "snow"], cellCulture: ["Cell Culture", "cells"], molecularBiology: ["Molecular Biology", "layers"], synthesis: ["Synthesis", "flask"], samplePrep: ["Sample Prep", "wind"], general: ["General", "gears"] };
const ui = { q: "", filter: "" };

const list = h("div");
export const devicesPage = {
  title: "Devices",
  head: () => searchBar("Search devices", ui.q, (v) => { ui.q = v; drawList(); }),
  right: () => glass({ icon: "refresh", label: "Refresh", spin: C.state.loading, onclick: C.refresh }),
  body: () => { drawList(); return list; },
};
function drawList() {
  const all = D.devices(), q = C.fold(ui.q.trim()), b = C.bookings();
  const shownDevices = all.filter((d) => (!ui.filter || d.status === ui.filter) && (!q || [d.name, d.room, (CATS[d.category] || CATS.general)[0], ...C.responsibleFor(d), ...C.responsibleFor(d).map(C.shown)].some((x) => C.fold(x).includes(q))));
  const groups = Object.keys(CATS).map((c) => [c, shownDevices.filter((d) => (d.category in CATS ? d.category : "general") === c).sort((x, y) => x.name.localeCompare(y.name, "de", { numeric: true }))]).filter(([, l]) => l.length);
  put(list, C.state.error ? h("p", { class: "statusline" }, icon("warn"), C.state.error) : null,
    h("div", { class: "stats" }, Object.entries(STATUS).map(([id, s]) => { const n = all.filter((d) => d.status === id).length; return h("button", { class: "stat" + (ui.filter === id ? " on" : ""), style: { "--c": tint(s.tint) }, "aria-pressed": String(ui.filter === id), onclick: () => { ui.filter = ui.filter === id ? "" : id; drawList(); } }, icon(s.icon, "", s.tint), h("b", {}, n), s.name); })),
    q || ui.filter ? null : section("", [row({ icon: "schedule", tint: "indigo", title: "Machine Schedule", sub: "Who booked what, and what's free", onclick: () => push(schedulePage()), chev: true }),
      row({ icon: "calendar", tint: "blue", title: "Book a Machine", sub: LIVE ? "Pick a machine and a time" : "Opens in the lab", onclick: inLab("Booking", () => bookSheet()), chev: true }),
      row({ icon: "people", tint: "purple", title: "Group Jobs", sub: D.jobsByJob().length ? `${D.jobsByJob().length} jobs` : "Who looks after what", onclick: jobsSheet, chev: true }),
      row({ icon: "map", tint: "cyan", title: "Floor Plan", sub: "Labs, offices and who sits where", onclick: () => openMap(), chev: true }),
      row({ icon: "trophy", tint: "gold", title: "Leaderboards", sub: "Who's on the machines most", onclick: () => push(leaderboardPage()), chev: true })]),
    q || ui.filter ? null : requests(all),
    groups.map(([c, devices]) => section(CATS[c][0], devices.map((d) => { const s = STATUS[d.status] || STATUS.operational, r = C.responsibleFor(d).map(C.shortName);
      return h("button", { class: "row iconed", onclick: () => deviceSheet(d) }, icon(s.icon, "lead", s.tint), h("span", { class: "main" }, h("span", { class: "t" }, d.name),
        h("span", { class: "subline" }, d.room ? h("span", { style: planRow(d.room) ? { color: "var(--blue)" } : null }, icon("pin"), d.room) : null, r.length ? h("span", {}, icon("person"), r.slice(0, 2).join(", ") + (r.length > 2 ? ` +${r.length - 2}` : "")) : null, nowBooked(d, b)),
        d.status !== "operational" ? h("span", { class: "s", style: { color: tint(s.tint) } }, d.statusNote || s.name) : null), icon("right", "chev")); }), "", CATS[c][1])),
    groups.length ? null : empty("tools", "No devices", "No devices match this filter."));
}
function nowBooked(d, b) {
  const m = b && C.machineFor(d), now = Date.now(), x = m && b.list.find((y) => y.machine === m && y.start <= now && y.end > now);
  return x ? h("span", { style: { color: "var(--indigo)" } }, icon("schedule"), `${label(x)} until ${C.timeOf(new Date(x.end))}`) : null;
}
const label = (x) => (x.who ? (x.who === C.state.me ? "You" : C.shortName(x.who)) : x.label);
const stamp = (b) => LIVE ? (C.state.lab ? `Live from Booked${b.asOf ? `, read at ${C.timeOf(b.asOf)}` : ""}.` : "The lab's Mac can't reach Booked right now; this is what it read last.") : (b.asOf ? `Bookings as of ${C.relDay(b.asOf).toLowerCase()}, ${C.timeOf(b.asOf)}. Booked has the latest.` : "Booked has the latest bookings.");

// ---- one device ---------------------------------------------------------------------------------------
export function deviceSheet(d0) {
  const find = () => D.devices().find((x) => x.id === d0.id) || d0;
  let status = d0.status || "operational", note = d0.statusNote || "", busy = false;
  const edited = () => status !== (find().status || "operational") || note.trim() !== (find().statusNote || "");
  const save = async () => {
    if (!edited()) return s.close();
    const d = find();
    if (!await ask(`Change ${d.name}?`, `Everyone sees “${STATUS[status].name}”${note.trim() ? ` with your note` : ""} in LabHub.`, "Save")) return;
    busy = true; s.bar();
    const err = await C.update("devices", (l) => { const x = l.find((y) => y.id === d.id); if (!x) return "This device was removed."; x.status = status; x.statusNote = note.trim(); x.updatedBy = C.state.me ? C.shown(C.state.me) : ""; x.lastUpdated = C.swiftNow(); }, `lab_devices.json: ${d.name} → ${status}`);
    busy = false;
    if (err) { s.bar(); toast(err, true); } else { s.close(); toast(`${d.name}: ${STATUS[status].name}`); }
  };
  const s = sheet({ title: "Device", left: { label: "Cancel" }, still: true, right: () => ({ label: "Save", strong: true, off: busy || !edited(), onclick: save }), body: () => {
    const d = find(), cat = CATS[d.category] || CATS.general, people = C.responsibleFor(d), b = C.bookings(), m = C.machineFor(d), statusBox = h("div");
    const drawStatus = () => put(statusBox, section("Status", Object.entries(STATUS).map(([id, x]) => row({ icon: x.icon, tint: x.tint, title: x.name, onclick: () => { status = id; drawStatus(); s.bar(); }, end: id === status ? icon("check", "", "accent") : "" }))));
    drawStatus();
    return [section("", h(planRow(d.room) ? "button" : "div", { class: "row", onclick: planRow(d.room) ? () => openMap({ room: d.room }) : null }, icon(cat[1], "lead", "accent"), h("span", { class: "main" }, h("span", { class: "t", style: { fontWeight: 600 } }, d.name), h("span", { class: "s" }, cat[0]), d.room ? h("span", { class: "s" + (planRow(d.room) ? " link" : "") }, d.room + (planRow(d.room) ? " · Show on plan" : "")) : null))),
      people.length ? section("Responsible", people.map((n) => row({ icon: "personc", title: C.person(n) ? C.shown(C.person(n).name) : n, onclick: C.person(n) ? () => personCard(n) : null, chev: !!C.person(n) })), "From the Groupjobs page on the wiki — the people to ask when something's wrong.") : null,
      b && m ? deviceBookings(b, m) : null, b && m ? deviceUsage(b, m) : null, guide(d, people, () => s.draw()), training(d, b, m, people, () => s.draw()),
      statusBox, section("Details", h("div", { class: "row text" }, h("textarea", { placeholder: "What's wrong / note", "aria-label": "What's wrong or a note", value: note, oninput: (e) => { note = e.target.value; s.bar(); } })),
        d.lastUpdated ? `Last updated ${C.ago(C.fromSwift(d.lastUpdated))}${d.updatedBy ? ` by ${d.updatedBy}` : ""}` : "")];
  } });
}
function deviceBookings(b, m) {
  const now = Date.now(), list = b.list.filter((x) => x.machine === m && x.end > now).sort((x, y) => x.start - y.start), cur = list.find((x) => x.start <= now), next = list.find((x) => x.start > now);
  const day = C.startOfDay(), line = cur ? `${label(cur)} until ${C.timeOf(new Date(cur.end))}` : next && next.start < C.addDays(day, 1) ? `Free until ${C.timeOf(new Date(next.start))}` : "Free today";
  return section("Bookings", [h("div", { class: "row" }, h("span", { class: "main" }, h("span", { class: "t", style: { color: cur ? "var(--orange)" : "var(--green)", fontWeight: 500, marginBottom: "8px" } }, line), track(b, m, day))),
    ...list.slice(0, 4).map((x) => row({ title: label(x), sub: span(x), onclick: () => bookingSheet(x), chev: true })),
    b.refs[m] ? row({ icon: "calendar", title: "Book…", link: true, onclick: inLab("Booking", () => bookSheet(m, nextHour())) }) : null, row({ icon: "schedule", title: "All Machines", onclick: () => sheet({ title: "Machine Schedule", still: true, body: () => scheduleBody() }), chev: true })], stamp(b));
}
function deviceUsage(b, m) {
  const since = Date.now() - 365 * 864e5, l = b.list.filter((x) => x.machine === m && x.start >= since && x.start <= Date.now());
  if (!l.length) return null;
  const by = new Map(); l.forEach((x) => { const k = x.who || x.label; by.set(k, (by.get(k) || 0) + x.end - x.start); });
  const top = [...by].sort((x, y) => y[1] - x[1]).slice(0, 5), hrs = (ms) => Math.round(ms / 36e5).toLocaleString("de-DE") + " h";
  return section("Past year", [row({ title: "In total", end: `${hrs(l.reduce((n, x) => n + x.end - x.start, 0))} · ${l.length.toLocaleString("de-DE")} bookings` }), ...top.map(([n, t]) => h("div", { class: "row small" }, h("span", { class: "main" }, who(n)), h("span", { class: "end" }, hrs(t))))]);
}
function guide(d, people, redrawn) {
  const g = C.guideFor(d), may = people.some(C.isMe), has = g && (g.manualURL || g.notes || (g.steps || []).some(Boolean)), url = has && g.manualURL ? (/^https?:\/\//i.test(g.manualURL) ? g.manualURL : "https://" + g.manualURL.replace(/^[a-z]+:/i, "")) : "";
  return section("Manual & Troubleshooting", [url ? row({ icon: "book", title: "Open Manual", link: true, href: url }) : null, ...(has ? (g.steps || []).filter(Boolean).map((x, i) => h("div", { class: "row small" }, h("b", { class: "link", style: { width: "20px" } }, i + 1 + "."), h("span", { class: "main" }, x))) : []),
    has && g.notes ? h("div", { class: "row small" }, h("span", { class: "main", style: { whiteSpace: "pre-wrap" } }, g.notes)) : null, has ? null : row({ title: "Nothing written down yet.", color: "ink2" }), may ? row({ icon: "pencil", title: has ? "Edit…" : "Add a Guide…", link: true, onclick: () => guideEditor(d, g || {}, redrawn) }) : null],
    has && g.updatedBy ? `Written by ${g.updatedBy}${g.updatedAt ? ", " + C.ago(C.fromSwift(g.updatedAt)) : ""}.` : may ? "" : "The people responsible can add a manual and tips.");
}
function guideEditor(d, g, redrawn) {
  const v = { url: g.manualURL || "", steps: (g.steps || []).join("\n"), notes: g.notes || "" }, area = (k, p) => h("div", { class: "row text" }, h("textarea", { placeholder: p, "aria-label": p, value: v[k], rows: 5, oninput: (e) => { v[k] = e.target.value; } }));
  const s = sheet({ title: "Guide", still: true, left: { label: "Cancel" }, right: { label: "Save", strong: true, onclick: async () => {
    const key = C.deviceKey(d), err = await C.update("guides", (l) => { let x = l.find((y) => y.deviceKey === key); if (!x) l.push(x = { deviceKey: key }); Object.assign(x, { manualURL: v.url.trim(), steps: v.steps.split("\n").map((t) => t.trim()).filter(Boolean), notes: v.notes.trim(), updatedBy: C.state.me, updatedAt: C.swiftNow() }); }, "device_guides.json: " + d.name);
    if (err) toast(err, true); else { s.close(); redrawn(); toast("Saved for everyone"); }
  } }, body: () => [section("Manual", h("div", { class: "row text" }, h("input", { type: "url", placeholder: "Link to a PDF or page", "aria-label": "Link to the manual", value: v.url, oninput: (e) => { v.url = e.target.value; } }))), section("Troubleshooting", area("steps", "One tip per line"), "Problem → fix, in the order to try them."), section("Notes", area("notes", "Where the consumables are, who to call…"))] });
}
function training(d, b, m, people, redrawn) {
  const key = C.deviceKey(d), recs = D.access().filter((a) => a.deviceKey === key), me = C.state.me, mine = recs.filter((a) => a.memberName === me).at(-1);
  const trained = [...new Set([...recs.filter((a) => a.status === "approved").map((a) => a.memberName), ...((b && m && b.trained[m]) || [])])].filter((n) => C.person(n) && !recs.some((a) => a.memberName === n && a.status === "revoked")).sort((x, y) => x.localeCompare(y, "de"));
  const amIn = me && (trained.includes(me) || people.some(C.isMe)), asked = mine && mine.status === "requested", may = people.some(C.isMe);
  const change = async (fn, msg, done) => { const err = await C.update("access", fn, `device_access.json: ${msg} ${d.name}`); toast(err || done, !!err); if (!err) redrawn(); };
  return section("Training", [...(may ? C.trainingAsked(d).map((a) => requestRow(d, a, redrawn)) : []), me ? row({ icon: amIn ? "okay" : asked ? "clock" : "cap", tint: amIn ? "green" : asked ? "orange" : "gray", title: amIn ? "You're trained on this device" : asked ? "Training requested" : "You're not marked as trained yet" }) : null,
    me && !amIn && !asked ? row({ title: "Request Training", link: true, onclick: () => change((l) => { if (l.some((a) => a.deviceKey === key && a.memberName === me && a.status === "requested")) return "You already asked."; l.push({ id: C.uuid(), deviceKey: key, memberName: me, status: "requested", requestedAt: C.swiftNow() }); }, "request", "The people responsible see your request") }) : null,
    asked ? row({ title: "Withdraw Request", cls: "act danger", onclick: () => change((l) => { for (let i = l.length; i--;) if (l[i].deviceKey === key && l[i].memberName === me && l[i].status === "requested") l.splice(i, 1); }, "withdraw", "Withdrawn") }) : null,
    trained.length ? row({ title: "Trained", end: trained.length, onclick: () => sheet({ title: "Trained", body: () => section("", trained.map((n) => row({ lead: photo(n, 34), title: C.shown(n), onclick: () => (may && n !== me ? revoke(d, n, redrawn) : personCard(n)) })), may ? "Tap someone to take back their training." : "") }), chev: true }) : row({ title: "Nobody is marked as trained yet.", color: "ink2" })], "Trainings are confirmed by the people responsible. Having booked the machine counts.");
}
/// The people responsible answer: kept as a new entry, the way the app does it.
async function decide(d, name, status, redrawn, done) {
  const err = await C.update("access", (l) => { const last = l.filter((a) => a.deviceKey === C.deviceKey(d) && a.memberName === name).at(-1);
    l.push({ id: C.uuid(), deviceKey: C.deviceKey(d), memberName: name, status, ...(last && last.requestedAt ? { requestedAt: last.requestedAt } : {}), decidedAt: C.swiftNow(), decidedBy: C.state.me }); }, `device_access.json: ${status} ${d.name}`);
  toast(err || done, !!err); if (!err && redrawn) redrawn();
}
const requestRow = (d, a, redrawn) => h("div", { class: "row" }, photo(a.memberName, 38), h("span", { class: "main" }, h("span", { class: "t" }, C.shown(a.memberName)), h("span", { class: "s" }, `wants to be trained${a.requestedAt ? ", asked " + C.ago(C.fromSwift(a.requestedAt)) : ""}`),
  h("span", { class: "pair" }, button("Approve", async () => { if (await ask(`Is ${C.shown(a.memberName)} trained on ${d.name}?`, "Everyone sees it.", "Approve")) decide(d, a.memberName, "approved", redrawn, "Approved"); }, { cls: "fit", color: "green" }), button("Decline", async () => { if (await ask("Decline the request?", "", "Decline", true)) decide(d, a.memberName, "declined", redrawn, "Declined"); }, { cls: "fit soft", color: "red" }))));
async function revoke(d, name, redrawn) { if (await ask(`Take back ${C.shown(name)}'s training?`, `They're no longer shown as trained on ${d.name}.`, "Take Back", true)) decide(d, name, "revoked", redrawn, "Taken back"); }
/// Open requests on the machines you look after, at the top of the list.
function requests(devices) {
  const l = C.state.me ? devices.filter((d) => C.responsibleFor(d).some(C.isMe)).flatMap((d) => C.trainingAsked(d).map((a) => [d, a])) : [];
  return l.length ? section("Waiting for you", l.map(([d, a]) => [row({ icon: "cap", tint: "orange", title: d.name, onclick: () => deviceSheet(d), chev: true }), requestRow(d, a)])) : null;
}

// ---- bookings ----------------------------------------------------------------------------------------------
const COLOURS = ["#5c78f2", "#ed734d", "#2ead9e", "#b86be6", "#e6a82e", "#e05c8f", "#4da8e6", "#85a83d"];
/// The same colour for a person everywhere; your own bookings take the accent.
function colour(x) {
  if (x.who && x.who === C.state.me) return "accent";
  let v = 0;
  for (const ch of C.key(x.who || x.label)) v = Number((BigInt(v) * 31n + BigInt(ch.codePointAt(0))) & 0x7fffffffn);
  return COLOURS[v % COLOURS.length];
}
const span = (x) => { const a = new Date(x.start), e = new Date(x.end); return `${C.relDay(a)}, ${C.timeOf(a)} – ${C.sameDay(a, e) ? "" : C.shortDay(e) + ", "}${C.timeOf(e)}`; };
const nextHour = (d = new Date()) => { const x = new Date(d); x.setHours(x.getHours() + 1, 0, 0, 0); return x; };
/// Reads that day from Booked again, in the lab.
const fresh = (day) => LIVE ? api("refresh", { day: C.isoDay(day) }).then(() => C.refresh(true)).catch(() => {}) : C.refresh();
export function bookSheet(machine = "", start = nextHour(), closed) {
  const b = C.bookings(), me = C.state.me, f = { machine, day: C.startOfDay(start), from: start.getHours() * 60 + start.getMinutes(), mins: 60, title: "", notes: "", long: false, endDay: C.startOfDay(start), to: 0 };
  if (!b) return toast("The machines haven't loaded yet.", true);
  if (!me) return toast("Choose who you are in Settings first.", true);
  let busy = false, sent = null;
  const clock = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`, at = (d, m) => { const x = new Date(d); x.setHours(0, m, 0, 0); return x; };
  const begin = () => at(f.day, f.from), end = () => (f.long ? at(f.endDay, f.to) : at(f.day, f.from + f.mins));
  const taken = () => C.bookings().list.find((x) => x.machine === f.machine && x.start < +end() && x.end > +begin());
  const why = () => { const t = f.machine && taken(); return !f.machine ? "Choose a machine." : end() <= begin() ? "The end is before the start." : +begin() < Date.now() - 36e5 ? "That's in the past." : t ? `Taken by ${label(t)}, ${span(t)}.` : ""; };
  const machines = b.machines.filter((m) => b.refs[m]).sort((x, y) => x.localeCompare(y, "de", { numeric: true }));
  const times = (v, set, label, from = 0) => h("select", { "aria-label": label, onchange: (e) => { set(Number(e.target.value)); s.draw(); } }, [...new Set([...Array.from({ length: 48 }, (_, i) => i * 30), v])].filter((m) => m >= from).sort((x, y) => x - y).map((m) => h("option", { value: m, selected: m === v }, clock(m))));
  const date = (v, set, label, min) => h("input", { type: "date", "aria-label": label, value: C.isoDay(v), min: C.isoDay(min), onchange: (e) => { if (!e.target.value) return; set(new Date(e.target.value + "T00:00")); fresh(f.day).then(() => s.draw()); s.draw(); } });
  const hours = [30, 60, 90, 120, 180, 240, 360, 480, 720];
  async function send() {
    busy = true; s.draw();
    try {
      const r = await withLogin("booked", "book", { resource: f.machine, start: begin().toISOString(), end: end().toISOString(), title: f.title.trim(), notes: f.notes.trim() });
      if (r) { sent = r; await C.refresh(true); }
    } catch (e) { toast(e.message, true); fresh(f.day); }
    busy = false; s.draw();
  }
  const s = sheet({ title: "Book", still: true, closed, left: () => (sent ? null : { label: "Cancel" }), right: () => (sent ? { label: "Done", strong: true } : { label: busy ? "Booking…" : "Book", strong: true, off: busy || !!why(), onclick: send }), body: () => sent
    ? h("div", { class: "hero" }, icon("okay", "big", "green"), h("b", {}, sent.needsApproval ? "Waiting for approval" : "Booked"), h("span", { class: "s" }, f.machine), h("span", { class: "s" }, span({ start: +begin(), end: +end() })))
    : [section("", [field("Machine", h("select", { "aria-label": "Machine", onchange: (e) => { f.machine = e.target.value; s.draw(); } }, f.machine ? null : h("option", { value: "" }, "Choose"), machines.map((m) => h("option", { value: m, selected: m === f.machine }, m)))),
        field("Day", date(f.day, (d) => { f.day = d; if (f.endDay < d) f.endDay = d; }, "Day", new Date())), field("From", times(f.from, (v) => { f.from = v; }, "From")),
        f.long ? [field("Ends on", date(f.endDay, (d) => { f.endDay = d; }, "Ends on", f.day)), field("At", times(f.to, (v) => { f.to = v; }, "Ends at"))]
          : h("div", { class: "row" }, h("span", { class: "main" }, "Until"), h("b", { style: { fontWeight: 500 } }, span({ start: +begin(), end: +end() }).split(" – ")[1]))]),
      chips([...hours.map((m) => ({ id: m, name: m < 60 ? m + " min" : String(m / 60).replace(".5", "½").replace(/^0/, "") + " h" })), { id: 0, name: "Until…" }], f.long ? 0 : f.mins, (m) => { const e = end(); f.long = !m; if (m) f.mins = m; else { f.endDay = C.startOfDay(e); f.to = e.getHours() * 60 + e.getMinutes(); } s.draw(); }),
      f.machine ? h("div", { style: { padding: "0 16px 18px" } }, track(C.bookings(), f.machine, f.day, true)) : null,
      why() ? h("p", { class: "err pad", role: "alert" }, why()) : null,
      section("", [h("div", { class: "row text" }, h("input", { placeholder: "Title (optional)", "aria-label": "Title", value: f.title, oninput: (e) => { f.title = e.target.value; } })), h("div", { class: "row text" }, h("textarea", { placeholder: "Notes (optional)", "aria-label": "Notes", rows: 2, value: f.notes, oninput: (e) => { f.notes = e.target.value; } }))], "It goes straight into Booked under your own login.")] });
  fresh(f.day).then(() => !busy && !sent && s.draw());
}
async function cancelBooking(x, s) {
  if (!await ask("Cancel this booking?", `${x.machine}, ${span(x)}. It's deleted in Booked.`, "Cancel Booking", true)) return;
  try { if (!await withLogin("booked", "cancel", { reference: x.ref })) return; s.close(); toast("Booking cancelled"); C.refresh(true); } catch (e) { toast(e.message, true); }
}
export function bookingSheet(x) {
  const b = C.bookings(), mins = Math.round((x.end - x.start) / 6e4), m = x.who && C.person(x.who), dev = D.devices().find((d) => C.machineFor(d) === x.machine);
  const s = sheet({ title: "Booking", body: () => [h("div", { class: "hero" }, h("span", { class: "tile", style: { width: "60px", height: "60px", borderRadius: "16px", "--c": tint(colour(x)) } }, icon("schedule")), h("b", {}, x.machine), h("span", { class: "s" }, span(x))),
    section("", [row({ icon: "personc", title: m ? C.shown(m.name) : x.label, onclick: m ? () => personCard(m.name) : null, chev: !!m }), row({ icon: "clock", title: mins >= 60 ? `${Math.floor(mins / 60)} h${mins % 60 ? ` ${mins % 60} min` : ""}` : mins + " min" }),
      dev ? row({ icon: "tools", title: dev.name, sub: dev.room, onclick: () => deviceSheet(dev), chev: true }) : null, row({ icon: "ext", title: "Open Booked", link: true, href: BOOKED })], stamp(b)),
    x.who && x.who === C.state.me && x.end > Date.now() ? section("", row({ title: "Cancel Booking", cls: "act danger", onclick: LIVE && x.ref ? () => cancelBooking(x, s) : inLab("Cancelling", () => toast("Reload and try again.", true)) })) : null] });
}
function track(b, m, day, plain) {
  const a = +day, e = +C.addDays(day, 1), pos = (t) => (Math.min(Math.max(t, a), e) - a) / (e - a) * 100, now = Date.now(), el = h("span", { class: "track", role: "img", "aria-label": "Bookings over the day" }, [25, 50, 75].map((x) => h("span", { class: "h", style: { left: x + "%" } })));
  b.list.filter((x) => x.machine === m && x.start < e && x.end > a).forEach((x) => { const w = pos(x.end) - pos(x.start); el.append(h("button", { class: "bk", "aria-label": `${label(x)}, ${span(x)}`, style: { left: pos(x.start) + "%", width: `max(3px, calc(${w}% - 1px))`, "--c": tint(colour(x)), padding: w < 8 ? 0 : null }, onclick: (ev) => { ev.stopPropagation(); if (!plain) bookingSheet(x); } }, w < 8 ? "" : label(x))); });
  if (now > a && now < e) el.append(h("span", { class: "now", style: { left: pos(now) + "%" } }));
  if (b.refs[m] && !plain) el.addEventListener("click", (ev) => { const r = el.getBoundingClientRect(), t = new Date(a + Math.floor((ev.clientX - r.left) / r.width * 24) * 36e5); if (t > now - 36e5) newBooking(b, m, t); });
  el.style.display = "block";
  return el;
}
const newBooking = (b, m, t) => inLab("Booking", () => bookSheet(m, t))();

const sch = { day: C.startOfDay(), filter: "all", q: "" };
const schedulePage = () => ({ title: () => C.relDay(sch.day), right: () => glass({ icon: "refresh", label: "Refresh", spin: C.state.loading, onclick: () => fresh(sch.day) }, { icon: "plus", label: "Book", onclick: inLab("Booking", () => bookSheet("", C.sameDay(sch.day, new Date()) ? nextHour() : new Date(+sch.day + 9 * 36e5))) }), body: () => scheduleBody() });
function scheduleBody() {
  const box = h("div"), strip = h("div", { class: "days" });
  const draw = () => {
    const b = C.bookings();
    if (!b) return put(box, empty("schedule", "No bookings here yet", "They aren't in the group's data yet. The lab's Mac has them.", LIVE ? null : liveButton()));
    const day = sch.day, a = +day, e = +C.addDays(day, 1), now = Date.now(), today = C.sameDay(day, new Date()), me = C.state.me;
    const of = (m) => b.list.filter((x) => x.machine === m && x.start < e && x.end > a).sort((x, y) => x.start - y.start);
    // At this moment today; on other days at the start of the day.
    const info = (m) => {
      const l = of(m), t = today ? now : a, cur = l.find((x) => x.start <= t && x.end > t), next = l.find((x) => x.start > t);
      if (!cur) return ["green", next ? `Free until ${C.timeOf(new Date(next.start))}` : "Free"];
      let end = cur.end; l.forEach((x) => { if (x.start <= end && x.end > end) end = x.end; });
      return ["orange", end >= e ? "Booked" : `Booked until ${C.timeOf(new Date(end))}`];
    };
    const recent = new Set(b.list.filter((x) => x.start > now - 365 * 864e5).map((x) => x.machine)), machines = b.machines.filter((m) => recent.has(m) && !/^#\d+$/.test(m)).filter((m) => sch.filter === "all" || (sch.filter === "booked") === (of(m).length > 0));
    const groups = new Map(); machines.sort((x, y) => x.localeCompare(y, "de", { numeric: true })).forEach((m) => { const c = C.category(m); groups.set(c, [...(groups.get(c) || []), m]); });
    const order = ["HPLC", "Triple-Quad", "DNA Synthesizers", "PCR Cyclers", "PuriFlash", "Äkta"], rank = (c) => (order.includes(c) ? order.indexOf(c) : 9), mine = me ? b.list.filter((x) => x.who === me && x.end > now).sort((x, y) => x.start - y.start) : [];
    const title = document.querySelector(".bar h1"); if (title && box.closest("main")) title.textContent = C.relDay(day);
    put(strip, Array.from({ length: 36 }, (_, i) => { const d = C.addDays(C.startOfDay(), i - 7), on = C.sameDay(d, day); return h("button", { class: [on ? "on" : "", i === 7 ? "today" : ""].join(" "), "aria-pressed": String(on), "aria-label": C.relDay(d), onclick: () => { sch.day = d; draw(); if (LIVE) fresh(d); } }, h("small", {}, C.fmt(d, { weekday: "short" })), d.getDate(), h("u")); }));
    const at = strip.querySelector(".on"); if (at) requestAnimationFrame(() => { strip.scrollLeft = at.offsetLeft - strip.clientWidth / 2 + 22; });
    put(box, mine.length ? [h("div", { class: "mgroup" }, "Your bookings"), h("div", { class: "cards" }, mine.slice(0, 8).map((x) => { const on = x.start <= now; return h("button", { class: "bcard" + (on ? " now" : ""), onclick: () => bookingSheet(x) }, h("span", { class: "tile", style: { "--c": "var(--accent)" } }, icon("schedule")), h("span", {}, h("b", {}, x.machine), h("small", {}, span(x)), h("small", {}, on ? `${Math.ceil((x.end - now) / 6e4)} min left` : `in ${Math.max(1, Math.round((x.start - now) / 36e5))} h`))); }))] : null,
      strip, chips([{ id: "all", name: "All" }, { id: "free", name: "Free" }, { id: "booked", name: "Booked" }], sch.filter, (f) => { sch.filter = f; draw(); }),
      h("div", { class: "axis" }, ["00", "06", "12", "18", "24"].map((t, i) => h("span", { style: { left: i * 25 + "%" } }, t))),
      [...groups].sort((x, y) => rank(x[0]) - rank(y[0]) || x[0].localeCompare(y[0], "de")).map(([c, ms]) => [h("div", { class: "mgroup" }, c), ms.map((m) => { const [col, text] = info(m), dev = D.devices().find((d) => C.machineFor(d) === m); return h("div", { class: "mach" }, h(dev ? "button" : "span", { class: "n", style: { textAlign: "left" }, onclick: dev ? () => deviceSheet(dev) : null }, h("b", {}, m), h("small", {}, h("u", { style: { "--c": tint(col) } }), text)), track(b, m, day)); })]),
      groups.size ? null : empty("schedule", "No machines", "None match this filter."), h("p", { class: "foot", style: { padding: "20px 16px" } }, `${stamp(b)} Tap a free spot to book it.`));
  };
  let x0 = 0, y0 = 0;
  box.addEventListener("touchstart", (e) => { x0 = e.target.closest(".days,.cards") ? null : e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  box.addEventListener("touchend", (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; if (Math.abs(dx) > 90 && Math.abs(dy) < 40) { sch.day = C.addDays(sch.day, dx < 0 ? 1 : -1); draw(); } }, { passive: true });
  draw();
  return box;
}

// ---- leaderboards ---------------------------------------------------------------------------------------------
const RANKED = ["HPLC", "Triple-Quad", "DNA Synthesizers", "PCR Cyclers", "PuriFlash", "Äkta"];
const lb = { by: "hours", period: "year", cat: "*" };
const leaderboardPage = () => ({ title: "Leaderboards", body: () => {
  const b = C.bookings(), box = h("div");
  if (!b) return empty("trophy", "No bookings here yet", "The boards are worked out from Booked's bookings, which aren't in the group's data yet.");
  const unranked = (C.state.data.config || {}).unranked || [];
  const draw = () => {
    const now = Date.now(), from = lb.period === "year" ? now - 365 * 864e5 : 0, per = new Map();
    b.list.forEach((x) => { if (!x.who || unranked.includes(x.who) || x.start > now || x.end <= from) return; const c = C.category(x.machine); if (lb.cat !== "*" && c !== lb.cat) return; const t = per.get(x.who) || { hours: 0, bookings: 0 }; t.hours += Math.max(0, Math.min(x.end, now) - Math.max(x.start, from)) / 36e5; if (x.start >= from) t.bookings++; per.set(x.who, t); });
    const l = [...per].map(([name, t]) => ({ name, ...t })).sort((x, y) => y[lb.by] - x[lb.by]), num = (n) => Math.round(n).toLocaleString("de-DE"), val = (e) => (lb.by === "hours" ? num(e.hours) + " h" : num(e.bookings)), at = l.findIndex((e) => e.name === C.state.me), sum = (k) => l.reduce((n, e) => n + e[k], 0);
    const step = (i, c, high) => l[i] ? h("button", { onclick: () => personCard(l[i].name), style: { "--c": c } }, i === 0 ? icon("crown", "crown") : null, photo(l[i].name, i ? 66 : 84), h("b", {}, C.shortName(l[i].name)), h("small", {}, val(l[i])), h("i", { style: { height: high + "px", lineHeight: high + "px" } }, i + 1)) : h("span");
    put(box, segmented([{ id: "hours", name: "Hours" }, { id: "bookings", name: "Bookings" }], lb.by, (v) => { lb.by = v; draw(); }), segmented([{ id: "year", name: "Past Year" }, { id: "all", name: "All Time" }], lb.period, (v) => { lb.period = v; draw(); }),
      chips([{ id: "*", name: "All Machines", icon: "trophy" }, ...RANKED.map((c) => ({ id: c, name: c }))], lb.cat, (v) => { lb.cat = v; draw(); }),
      h("div", { class: "centered" }, h("b", {}, lb.cat === "*" ? "All Machines" : lb.cat), h("small", {}, `${num(sum("hours"))} h · ${num(sum("bookings"))} bookings · ${l.length} people`)),
      l.length ? h("div", { class: "podium" }, step(1, "#a9b1bb", 58), step(0, "var(--gold)", 84), step(2, "#b9794b", 42)) : empty("trophy", "Nobody yet", "No bookings in this period."),
      at >= 0 ? h("p", { class: "centered", style: { color: "var(--accent)", fontWeight: 600, paddingBottom: "14px" } }, at < 3 ? "You're on the podium!" : `You're number ${at + 1} of ${l.length}`) : null,
      l.length > 3 ? section("", l.slice(3).map((e, i) => h("button", { class: "row", onclick: () => personCard(e.name) }, h("span", { class: "place" }, i + 4), photo(e.name, 38), h("span", { class: "main" }, h("span", { class: "t", style: C.isMe(e.name) ? { color: "var(--accent)", fontWeight: 600 } : null }, C.isMe(e.name) ? "You" : C.shown(e.name)), h("span", { class: "meter" }, h("i", { style: { width: e[lb.by] / l[0][lb.by] * 100 + "%", background: C.isMe(e.name) ? "var(--accent)" : null } }))), h("span", { class: "end" }, val(e))))) : null,
      h("p", { class: "foot", style: { padding: "0 32px" } }, `${stamp(b)} Hours count what was booked, up to now.`));
  };
  draw();
  return box;
} });
export { whoLine, goLive };
