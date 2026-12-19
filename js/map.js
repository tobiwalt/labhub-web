// The floor plan, drawn the way the app draws it: pinch, drag, double-tap, tap a room or a desk.
import * as C from "./core.js";
import { h, icon, sheet, empty, put, menu, button } from "./ui.js";
import { photo, who, personCard } from "./people.js";

const W = 13, H = 27, MAX = 8;
const KIND = { chemistryLab: ["0,136,255", .11], biologyLab: ["52,199,89", .13], instruments: ["203,48,224", .1], storage: ["0,195,208", .15], office: ["255,141,40", .11], common: ["255,204,0", .15], facility: ["142,142,147", .12], service: ["142,142,147", .24], stairs: ["142,142,147", .12] };
const plan = () => C.state.data.plan;
const roomTitle = (r) => r.name || r.number || "";
const dark = () => matchMedia("(prefers-color-scheme: dark)").matches;
const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

/// What was asked for → rooms and desks in red, a pin, and the part to show.
function target(f) {
  const p = plan(), t = { rooms: [], seats: [], pin: null, label: "" };
  if (f.room) t.rooms = C.roomIDs(f.room).length ? C.roomIDs(f.room) : [f.room];
  if (f.person) { t.seats = Object.entries(C.D.seats()).filter(([, o]) => o.memberName === f.person).map(([id]) => id); if (!t.seats.length) t.rooms = (C.person(f.person) || { rooms: [] }).rooms; }
  if (f.location) { if (f.location.room) t.rooms = [f.location.room]; if (f.location.pin) { t.pin = f.location.pin; t.label = f.location.prefix; } }
  const rects = [...t.rooms.flatMap((id) => (p.rooms.find((r) => r.id === id) || { rects: [] }).rects), ...t.seats.map((id) => (p.seats.find((s) => s.id === id) || {}).rect).filter(Boolean)];
  if (t.pin) rects.push([t.pin[0] - 1.5, t.pin[1] - 1.5, 3, 3]);
  if (rects.length) { const x = Math.min(...rects.map((r) => r[0])), y = Math.min(...rects.map((r) => r[1])); t.frame = [x, y, Math.max(...rects.map((r) => r[0] + r[2])) - x, Math.max(...rects.map((r) => r[1] + r[3])) - y]; }
  return t;
}

function draw(cv, v, t, seats) {
  const p = plan(), w = cv.clientWidth, hh = cv.clientHeight, dpr = Math.min(devicePixelRatio || 1, 3);
  if (!w || !hh) return;
  if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); } if (cv.height !== Math.round(hh * dpr)) cv.height = Math.round(hh * dpr);
  const g = cv.getContext("2d"), u = v.u, X = (x) => v.x + x * u, Y = (y) => v.y + y * u, ink = dark() ? "255,255,255" : "0,0,0", accent = css("--accent");
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, hh);
  const rect = (r, rad = 0) => { g.beginPath(); rad ? g.roundRect(X(r[0]), Y(r[1]), r[2] * u, r[3] * u, rad) : g.rect(X(r[0]), Y(r[1]), r[2] * u, r[3] * u); };
  const outline = () => rect(p.outline, p.radius * u);
  g.fillStyle = css("--card"); outline(); g.fill();
  g.save(); outline(); g.clip();
  for (const r of p.rooms) {
    const [rgb, a] = KIND[r.kind] || KIND.facility, hit = t.rooms.includes(r.id);
    for (const q of r.rects) {
      g.fillStyle = hit ? "rgba(255,56,60,.2)" : `rgba(${rgb},${dark() ? a * 1.9 : a})`; rect(q); g.fill();
      if (r.kind === "stairs") { g.strokeStyle = `rgba(${ink},.16)`; g.lineWidth = Math.max(.5, u * .02); g.beginPath(); for (let k = .25; k < Math.max(q[2], q[3]); k += .25) q[2] > q[3] ? (g.moveTo(X(q[0] + k), Y(q[1])), g.lineTo(X(q[0] + k), Y(q[1] + q[3]))) : (g.moveTo(X(q[0]), Y(q[1] + k)), g.lineTo(X(q[0] + q[2]), Y(q[1] + k))); g.stroke(); }
      g.strokeStyle = hit ? "rgb(255,56,60)" : `rgba(${ink},.28)`; g.lineWidth = hit ? 2 : Math.max(.6, u * .03); g.stroke();
    }
  }
  g.fillStyle = `rgba(${ink},.06)`; p.benches.forEach((b) => { rect(b, u * .06); g.fill(); });
  g.strokeStyle = `rgba(${ink},.28)`; g.lineWidth = Math.max(.6, u * .03); g.beginPath(); p.partitions.forEach((l) => { g.moveTo(X(l[0]), Y(l[1])); g.lineTo(X(l[2]), Y(l[3])); }); g.stroke();
  g.restore();
  g.strokeStyle = `rgba(${ink},.55)`; g.lineWidth = Math.max(1, u * .06); outline(); g.stroke();
  g.textAlign = "center"; g.textBaseline = "middle";
  const font = (s, weight = 500, mono) => { g.font = `${weight} ${s}px ${mono ? "ui-monospace, Menlo, monospace" : "-apple-system, system-ui, sans-serif"}`; };
  for (const s of p.seats) {
    const o = seats[s.id], hit = t.seats.includes(s.id), mine = o && o.memberName && o.memberName === C.state.me, r = s.rect;
    rect(r, u * .08); g.fillStyle = hit ? "rgb(255,56,60)" : mine ? accent : `rgba(${ink},${o ? .07 : 0})`; g.fill();
    g.setLineDash(o ? [] : [u * .08, u * .08]); g.strokeStyle = hit ? "rgb(255,56,60)" : `rgba(${ink},.2)`; g.lineWidth = Math.max(.5, u * .02); g.stroke(); g.setLineDash([]);
    if (!o) continue;
    const size = Math.min(u * .3, 16);
    if (size < 4) continue;
    let name = o.memberName ? C.shortName(o.memberName) : o.name;
    const turn = r[3] > r[2] * 1.3, long = (turn ? r[3] : r[2]) * u - 2;
    font(size, hit || mine ? 600 : 500);
    if (g.measureText(name).width > long) { if (g.measureText(name).width * .72 < long) font(size * .72); else { name = C.initials(o.memberName || o.name); font(size * .85); if (g.measureText(name).width > long) continue; } }
    g.save(); g.translate(X(r[0] + r[2] / 2), Y(r[1] + r[3] / 2)); if (turn) g.rotate(-Math.PI / 2); g.fillStyle = hit || mine ? "#fff" : `rgba(${ink},.85)`; g.fillText(name, 0, 0); g.restore();
  }
  for (const r of p.rooms) {
    if (!r.label || (!r.name && !r.number)) continue;
    const [x, y, lw, lh] = r.label, base = Math.min(u * .32, 18), lines = r.name ? wrap(g, font, r.name, base, lw * u - 4) : [];
    const size = lines.size || base, num = r.number ? r.number.replace("L03.", "") : "", total = lines.length * size * 1.15 + (num ? size * .95 : 0);
    if (size < 4.5 || total > lh * u + 2) { if (num && u * .3 >= 5) { font(Math.min(u * .3, 14), 500, true); g.fillStyle = `rgba(${ink},.55)`; if (g.measureText(num).width < lw * u) g.fillText(num, X(x + lw / 2), Y(y + lh / 2)); } continue; }
    let cy = Y(y + lh / 2) - total / 2 + size * .58;
    g.fillStyle = `rgba(${ink},.82)`; font(size, 600); lines.forEach((l) => { g.fillText(l, X(x + lw / 2), cy); cy += size * 1.15; });
    if (num) { font(size * .8, 500, true); g.fillStyle = `rgba(${ink},.5)`; g.fillText(num, X(x + lw / 2), cy - size * .06); }
  }
  if (t.pin) {
    const [x, y] = [X(t.pin[0]), Y(t.pin[1])], s = v.small ? 8 : 13;
    g.fillStyle = "rgba(255,56,60,.2)"; g.beginPath(); g.arc(x, y, s * 1.9, 0, 7); g.fill();
    g.fillStyle = "rgb(255,56,60)"; g.strokeStyle = "#fff"; g.lineWidth = 2; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); g.stroke();
    if (!v.small) { font(t.label.length > 3 ? 7.5 : 9, 700); g.fillStyle = "#fff"; g.fillText(t.label, x, y + .5); }
  }
}
/// As many words per line as fit; smaller before it gives up.
function wrap(g, font, text, base, max) {
  for (const f of [1, .85, .7, .58]) {
    font(base * f, 600);
    const lines = [""];
    for (const w of text.split(" ")) { const next = (lines.at(-1) + " " + w).trim(); if (g.measureText(next).width <= max || !lines.at(-1)) lines[lines.length - 1] = next; else lines.push(w); }
    if (lines.length <= 3 && lines.every((l) => g.measureText(l).width <= max)) { lines.size = base * f; return lines; }
  }
  return Object.assign([], { size: 0 });
}
const fit = (w, hh, frame, max, margin) => {
  const full = Math.min(w / W, hh / H), f = frame || [0, 0, W, H], m = frame ? margin : 0;
  const u = Math.min(Math.max(Math.min(w / (f[2] + 2 * m), hh / (f[3] + 2 * m)), full), full * max);
  return { u, x: w / 2 - (f[0] + f[2] / 2) * u, y: hh / 2 - (f[1] + f[3] / 2) * u, full };
};
const clamp = (v, w, hh) => { const c = (p, size, view) => (size <= view ? (view - size) / 2 : Math.min(0, Math.max(view - size, p))); v.x = c(v.x, W * v.u, w); v.y = c(v.y, H * v.u, hh); };

export const planRow = (text) => (plan() && C.roomIDs(text).some((r) => plan().rooms.some((x) => x.id === r)));
export function openMap(focus = {}) {
  if (!plan()) return sheet({ title: "Floor Plan", body: () => empty("map", "No floor plan yet", "The plan isn't in the group's data yet. A Mac with LabHub can add it.") });
  const cv = h("canvas", { class: "plan", role: "img", "aria-label": "Floor plan of the third floor" }), card = h("div"), seats = C.D.seats();
  let t = target(focus), v, raf = 0;
  const size = () => [cv.clientWidth, cv.clientHeight], paint = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => draw(cv, v, t, C.D.seats())); };
  const zoom = (f, cx, cy) => { const [w, hh] = size(), u = Math.min(Math.max(v.u * f, v.full), v.full * MAX); cx = cx ?? w / 2; cy = cy ?? hh / 2; v.x = cx - (cx - v.x) * u / v.u; v.y = cy - (cy - v.y) * u / v.u; v.u = u; clamp(v, w, hh); paint(); };
  const reset = (frame) => { const [w, hh] = size(); v = fit(w, hh, frame, 5, 1.2); if (!frame) clamp(v, w, hh); paint(); };
  // fingers
  const down = new Map(); let moved = 0, last = 0;
  const at = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener("pointerdown", (e) => { cv.setPointerCapture(e.pointerId); down.set(e.pointerId, at(e)); if (down.size === 1) moved = 0; });
  cv.addEventListener("pointermove", (e) => {
    const old = down.get(e.pointerId); if (!old) return;
    const p = at(e);
    if (down.size === 1) { v.x += p[0] - old[0]; v.y += p[1] - old[1]; moved += Math.hypot(p[0] - old[0], p[1] - old[1]); clamp(v, ...size()); paint(); }
    else { const o = [...down].find(([id]) => id !== e.pointerId)[1], d0 = Math.hypot(old[0] - o[0], old[1] - o[1]), d1 = Math.hypot(p[0] - o[0], p[1] - o[1]); moved = 99; if (d0 > 5) zoom(d1 / d0, (p[0] + o[0]) / 2, (p[1] + o[1]) / 2); }
    down.set(e.pointerId, p);
  });
  const up = (e) => { const p = down.get(e.pointerId); down.delete(e.pointerId); if (!p || e.type === "pointercancel" || moved > 8 || down.size) return; const now = Date.now(); if (now - last < 300) { last = 0; zoom(v.u < v.full * MAX * .5 ? 2 : .01, ...p); } else { last = now; tap((p[0] - v.x) / v.u, (p[1] - v.y) / v.u); } };
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
  cv.addEventListener("wheel", (e) => { e.preventDefault(); zoom(Math.exp(-e.deltaY / 300), ...at(e)); }, { passive: false });
  const inside = (r, x, y) => x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3];
  const close = () => { t = { rooms: [], seats: [] }; put(card); paint(); };
  function tap(x, y) {
    const seat = v.u > 12 && plan().seats.find((s) => inside(s.rect, x, y)), room = plan().rooms.find((r) => r.rects.some((q) => inside(q, x, y)) && roomTitle(r));
    if (seat && !t.seats.includes(seat.id)) { t = { rooms: [], seats: [seat.id] }; put(card, seatCard(seat)); } else if (!seat && room && !t.rooms.includes(room.id)) { t = { rooms: [room.id], seats: [] }; put(card, roomCard(room)); } else return close();
    paint();
  }
  const top = (title, sub) => h("header", {}, h("span", {}, h("b", {}, title), sub ? h("small", {}, sub) : null), h("button", { class: "closer", "aria-label": "Close", onclick: close }, icon("x")));
  const line = (ic, ...x) => h("div", { class: "ln" }, icon(ic), h("span", {}, x));
  function roomCard(r) {
    const there = plan().seats.filter((s) => s.room === r.id), seated = there.map((s) => seats[s.id]).filter(Boolean).map((o) => o.memberName || o.name);
    const people = [...new Set([...seated, ...(r.number ? C.members().filter((m) => m.rooms.includes(r.number) && !seated.includes(m.name)).map((m) => m.name) : [])])];
    const here = C.D.devices().filter((d) => C.roomIDs(d.room).includes(r.id)), store = plan().locations.filter((l) => l.room === r.id);
    return h("div", { class: "mapcard" }, top(roomTitle(r), r.name ? r.number : ""), r.phones.map((x) => h("a", { class: "ln", href: "tel:+49892180" + x }, icon("phone"), "+49 89 2180 " + x)),
      people.length ? line("people", people.map((n, i) => [i ? ", " : "", who(n, C.shortName(n))])) : null, here.length ? line("tools", here.map((d) => d.name).join(", ")) : null, store.length ? line("box", "Storage: " + store.map((l) => l.prefix).join(", ")) : null);
  }
  function seatCard(s) {
    const o = seats[s.id], m = o && o.memberName && C.person(o.memberName), r = plan().rooms.find((x) => x.id === s.room);
    return h("div", { class: "mapcard" }, top(s.label, r ? roomTitle(r) : s.room), o ? h("button", { class: "ln", style: { alignItems: "center", gap: "10px" }, onclick: () => m && personCard(m.name) }, photo(m ? m.name : o.name, 36), h("b", { class: m ? "link" : "", style: { fontWeight: 500, fontSize: "17px" } }, m ? C.shown(m.name) : o.name)) : line("chair", "Free"));
  }
  const locationList = () => sheet({ title: "Storage", still: true, body: (s) => h("div", { class: "group", style: { margin: "0 16px" } }, plan().locations.filter((l) => l.pin || l.room).map((l) => h("button", { class: "row", onclick: () => { s.close(); put(card); t = target({ location: l }); reset(t.frame); } }, h("b", { class: "mono", style: { width: "44px", color: "var(--accent)", fontSize: "14px" } }, l.prefix), h("span", { class: "main" }, h("span", { class: "t", style: { fontSize: "15px" } }, l.name), l.badge ? h("span", { class: "s" }, l.badge) : null)))) });
  sheet({ title: "Floor Plan", still: true, cls: "bare", left: { icon: "more", aria: "More", onclick: (e) => menu(e.currentTarget, [{ icon: "box", label: "Storage Places", onclick: locationList }, C.state.me ? { icon: "person", label: "My Desk", onclick: () => { put(card); t = target({ person: C.state.me }); reset(t.frame); } } : null]) },
    body: () => [cv, h("div", { class: "glass zoom" }, h("button", { "aria-label": "Zoom in", onclick: () => zoom(1.6) }, icon("plus")), h("button", { "aria-label": "Zoom out", onclick: () => zoom(1 / 1.6) }, icon("minus")), h("button", { "aria-label": "Whole floor", onclick: () => reset() }, icon("fit"))), card] });
  new ResizeObserver(() => cv.clientWidth && reset(t.frame)).observe(cv);
  if (focus.room && t.rooms.length === 1) { const r = plan().rooms.find((x) => x.id === t.rooms[0]); if (r) put(card, roomCard(r)); }
}
/// A small piece of the plan in a card; tap for the whole one.
export function thumbnail(focus) {
  if (!plan()) return null;
  const t = target(focus);
  if (!t.frame) return null;
  const cv = h("canvas", { class: "plan" });
  new ResizeObserver(() => cv.clientWidth && draw(cv, { ...fit(cv.clientWidth, cv.clientHeight, t.frame, 5, 1.2), small: true }, t, C.D.seats())).observe(cv);
  return h("button", { class: "thumb", "aria-label": "Show on the floor plan", onclick: () => openMap(focus) }, cv, h("span", { class: "badge", style: { position: "absolute", right: "10px", bottom: "10px", background: "var(--glass)", color: "var(--ink)" } }, "Full map"));
}
export { button };
