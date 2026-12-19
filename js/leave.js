// The leave request: the department's form, filled in on the phone.
import * as C from "./core.js";
import { h, icon, section, row, sheet, field, toggle, toast, put, copy, empty } from "./ui.js";

const KINDS = {
  vacation: { title: "Vacation (Erholungsurlaub)", german: "Urlaubsantrag", what: "mein Urlaubsantrag", box: "Erholungsurlaub" },
  overtime: { title: "Time off in lieu (Überstundenausgleich)", german: "Antrag auf Überstundenausgleich", what: "mein Antrag auf Überstundenausgleich", box: "Überstundenausgleich" },
  homeOffice: { title: "Home office", german: "Antrag auf Home-Office", what: "mein Antrag auf Home-Office", box: "HomeOffice" },
};
const FIXED = { "1-1": "Neujahr", "1-6": "Heilige Drei Könige", "5-1": "Tag der Arbeit", "8-15": "Mariä Himmelfahrt", "10-3": "Tag der Deutschen Einheit", "11-1": "Allerheiligen",
  "12-24": "Heiligabend (TV-L)", "12-25": "1. Weihnachtstag", "12-26": "2. Weihnachtstag", "12-31": "Silvester (TV-L)" };
const MOVING = { "-2": "Karfreitag", 1: "Ostermontag", 39: "Christi Himmelfahrt", 50: "Pfingstmontag", 60: "Fronleichnam" };
function easter(y) {
  const q = Math.floor, a = y % 19, b = q(y / 100), c = y % 100, d = q(b / 4), e = b % 4, f = q((b + 8) / 25), g = q((b - f + 1) / 3), m0 = (19 * a + b - d - g + 15) % 30,
    i = q(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - m0 - k) % 7, m = q((a + 11 * m0 + 22 * l) / 451), s = m0 + l - 7 * m + 114;
  return new Date(y, q(s / 31) - 1, (s % 31) + 1);
}
export const holiday = (d) => FIXED[`${d.getMonth() + 1}-${d.getDate()}`] || MOVING[Math.round((C.startOfDay(d) - easter(d.getFullYear())) / 864e5)] || "";
const weekend = (d) => d.getDay() === 0 || d.getDay() === 6;
function walk(a, b, f) { for (let d = C.startOfDay(a), n = 0; d <= b && n < 800; d = C.addDays(d, 1), n++) f(d); }
export function workingDays(a, b) { let n = 0; walk(a, b, (d) => { if (!weekend(d) && !holiday(d)) n++; }); return n; }
const skipped = (a, b) => { const out = []; walk(a, b, (d) => { if (!weekend(d) && holiday(d) && out.length < 8) out.push(holiday(d)); }); return out.length ? `Not counted: ${out.join(", ")}.` : ""; };
const german = (d) => `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}`;

// ---- the PDF -----------------------------------------------------------------------------
// The blank form plus one more page layer with the entries: a normal
// incremental update, so the original stays exactly as the department made it.
export function fillForm(form, texts, ticks, strokes, title) {
  const raw = atob(form.pdf), WIN = { "–": 0x96, "—": 0x97, "‘": 0x91, "’": 0x92, "“": 0x93, "”": 0x94, "„": 0x84, "€": 0x80, "Š": 0x8a, "š": 0x9a, "Ž": 0x8e, "ž": 0x9e };
  const enc = (t) => [...t].map((c) => { const n = WIN[c] || c.charCodeAt(0); if (n < 256) return n; const p = c.normalize("NFD")[0].charCodeAt(0); return p < 256 ? p : 63; })
    .map((n) => (n === 40 || n === 41 || n === 92 ? "\\" : "") + String.fromCharCode(n)).join("");
  const wide = (t, s) => { const c = fillForm.ctx || (fillForm.ctx = document.createElement("canvas").getContext("2d")); c.font = "100px Helvetica, Arial, sans-serif"; return c.measureText(t).width / 100 * s; };
  const n = (v) => v.toFixed(2);
  let c = "q\n0 0 0 rg\n";
  for (const [name, value] of Object.entries(texts)) {
    const f = form.fields[name];
    if (!f || !value) continue;
    const [x, y, w, hh] = f.rect;
    let size = Math.min(11, hh * .55);
    const full = wide(value, size);
    if (full > w - 6) size = Math.max(5.5, size * (w - 6) / full);
    c += `BT /LHF ${n(size)} Tf ${n(x + 3)} ${n(y + (hh - size * .72) / 2)} Td (${enc(value)}) Tj ET\n`;
  }
  c += "0 0 0 RG 1.2 w 1 J\n";
  for (const name of ticks) { const f = form.fields[name]; if (f) { const [x, y, w, hh] = f.rect, p = w * .2; c += `${n(x + p)} ${n(y + p)} m ${n(x + w - p)} ${n(y + hh - p)} l S\n${n(x + p)} ${n(y + hh - p)} m ${n(x + w - p)} ${n(y + p)} l S\n`; } }
  const pts = strokes.flat();
  if (pts.length > 1) {
    const [x, y, w, hh] = form.fields["Unterschrift Antragstellerin"].rect, ax = x + 6, aw = w - 12, ah = hh * 1.9;
    const x0 = Math.min(...pts.map((p) => p[0])), x1 = Math.max(...pts.map((p) => p[0])), y0 = Math.min(...pts.map((p) => p[1])), y1 = Math.max(...pts.map((p) => p[1]));
    const s = Math.min(aw / Math.max(x1 - x0, .01), ah / Math.max(y1 - y0, .01)), off = ax + (aw - (x1 - x0) * s) / 2;
    c += "0.05 0.1 0.35 RG 1.1 w 1 J 1 j\n" + strokes.filter((k) => k.length > 1).map((k) => k.map((p, i) => `${n(off + (p[0] - x0) * s)} ${n(y + 1 + (y1 - p[1]) * s)} ${i ? "l" : "m"}`).join(" ") + " S\n").join("");
  }
  c += "Q\n";
  const size = Number(raw.match(/\/Size (\d+)/)[1]), root = raw.match(/\/Root (\d+ \d+ R)/)[1], prev = [...raw.matchAll(/startxref\s+(\d+)/g)].pop()[1];
  const page = raw.match(/1 0 obj\s*(<<[\s\S]*?>>)\s*endobj/)[1], res = raw.match(/\/Resources (\d+) 0 R/)[1], resDict = raw.match(new RegExp(`(?:^|\\n)${res} 0 obj\\s*<<([\\s\\S]*?)>>\\s*endobj`))[1];
  // The same fonts as before, plus ours. The form's own resources may nest one font dictionary.
  const withFont = /\/Font\s*<</.test(resDict) ? resDict.replace(/\/Font\s*<</, `/Font << /LHF ${size} 0 R `) : resDict + ` /Font << /LHF ${size} 0 R >> `;
  const objs = [
    [1, page.replace(/\/Contents (\d+ 0 R)/, `/Contents [${size + 2} 0 R $1 ${size + 3} 0 R ${size + 1} 0 R]`)],
    [Number(res), `<<${withFont}>>`],
    [size, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"],
    [size + 1, `<< /Length ${c.length} >>\nstream\n${c}endstream`],
    [size + 2, "<< /Length 2 >>\nstream\nq\nendstream"], [size + 3, "<< /Length 2 >>\nstream\nQ\nendstream"],
    [size + 4, `<< /Title (${enc(title)}) /Creator (LabHub) >>`],
  ].sort((a, b) => a[0] - b[0]);
  let out = raw + "\n", xref = "xref\n";
  for (const [id, body] of objs) { xref += `${id} 1\n${String(out.length).padStart(10, "0")} 00000 n \n`; out += `${id} 0 obj\n${body}\nendobj\n`; }
  const at = out.length;
  out += `${xref}trailer\n<< /Size ${size + 5} /Root ${root} /Info ${size + 4} 0 R /Prev ${prev} >>\nstartxref\n${at}\n%%EOF\n`;
  return Uint8Array.from(out, (ch) => ch.charCodeAt(0) & 255);
}

function signaturePad(strokes, save) {
  let mine = strokes.map((s) => s.slice()), ctx;
  const cv = h("canvas", { class: "sign", role: "img", "aria-label": "Draw your signature here" });
  const draw = () => {
    const r = cv.getBoundingClientRect();
    cv.width = r.width * 3; cv.height = r.height * 3; ctx = cv.getContext("2d"); ctx.scale(cv.width, cv.width);
    ctx.strokeStyle = "rgb(13,26,89)"; ctx.lineWidth = .007; ctx.lineCap = ctx.lineJoin = "round";
    mine.forEach((s) => { ctx.beginPath(); s.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p))); ctx.stroke(); });
  };
  const at = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.width]; };
  let on = false;
  cv.addEventListener("pointerdown", (e) => { on = true; cv.setPointerCapture(e.pointerId); mine.push([at(e)]); });
  cv.addEventListener("pointermove", (e) => { if (on) { mine.at(-1).push(at(e)); draw(); } });
  ["pointerup", "pointercancel"].forEach((t) => cv.addEventListener(t, () => { on = false; }));
  const s = sheet({ title: "Signature", still: true, left: { label: "Cancel" }, right: { label: "Save", strong: true, onclick: () => { save(mine.filter((k) => k.length > 1)); s.close(); } },
    body: () => [h("p", { class: "foot", style: { padding: "0 32px 12px" } }, "Sign with your finger."), cv, section("", [row({ title: "Clear", cls: "act danger", onclick: () => { mine = []; draw(); } })])] });
  requestAnimationFrame(() => setTimeout(draw, 340));
}

export function leaveSheet(day) {
  const form = C.state.data.leaveForm;
  if (!form) return sheet({ title: "Request Leave", body: () => empty("send", "No form yet", "The leave form isn't in the group's data yet. A Mac with LabHub can add it.") });
  const office = Object.entries(form.fields).filter(([n, f]) => f.box && !Object.values(KINDS).some((k) => k.box === n)).map(([n]) => n).sort();
  const me = C.me(), start = C.startOfDay(day && day > new Date() ? day : new Date());
  const f = { kind: "vacation", from: start, to: start, from2: C.addDays(start, 7), to2: C.addDays(start, 7), second: false, days: null, deputy: "", reason: "", name: me ? me.name : "",
    other: C.LS.get("leaveTo", ""), office: C.LS.get("leaveOffice", ""), sign: C.LS.get("signature", []) };
  const head = h("div"), box = h("div");
  const secretary = C.person((C.state.data.people || {}).secretary || "");
  const to = () => (f.other.includes("@") ? f.other.trim() : secretary ? secretary.email : "");
  const dates = () => [[f.from, f.to], ...(f.kind === "vacation" && f.second ? [[f.from2, f.to2]] : [])].map(([a, b]) => (C.sameDay(a, b) ? german(a) : `${german(a)} – ${german(b)}`)).join(", ");
  const n1 = () => f.days ?? workingDays(f.from, f.to), total = () => n1() + (f.kind === "vacation" && f.second ? workingDays(f.from2, f.to2) : 0);
  const given = () => C.officialGiven(f.name), family = () => C.familyName(f.name);
  const subject = () => `${KINDS[f.kind].german} ${f.name}, ${dates()}`;
  const body = () => `${!f.other.includes("@") && secretary ? `Hallo ${C.given(secretary.name)},` : "Hallo,"}\n\nanbei ${KINDS[f.kind].what} für ${dates()} (${total() === 1 ? "1 Arbeitstag" : total() + " Arbeitstage"}).\n\nVielen Dank und viele Grüße\n${given()}`;
  function pdf() {
    const t = { Name: family(), Vorname: given(), "Arbeitskreis bzw Abteilung": "Carell", Name_2: f.deputy.trim(), Datum: german(new Date()) }, v = f.kind === "vacation";
    const span = (a, b, n, x) => { t["vom" + x] = german(a); t["bis" + x] = german(b); t["Arbeitstage" + x] = String(n); };
    span(f.from, f.to, n1(), v ? "" : "_3");
    if (v && f.second) span(f.from2, f.to2, workingDays(f.from2, f.to2), "_2");
    if (!v) t["Ggf Begründung für Überstunden"] = f.reason.trim().replace(/\s+/g, " ");
    const name = `${KINDS[f.kind].german.split(" ")[0]}_${family().replace(/ /g, "-")}_${C.isoDay(f.from)}.pdf`;
    return new File([fillForm(form, t, [KINDS[f.kind].box, f.office].filter(Boolean), f.sign, subject())], name, { type: "application/pdf" });
  }
  async function send() {
    const file = pdf();
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      // The share sheet takes the PDF; the address goes to the clipboard, since it can't be handed over.
      if (to()) copy(to(), "Address copied, paste it in the mail");
      try { await navigator.share({ files: [file], title: subject(), text: body() }); } catch (e) { if (e.name !== "AbortError") toast("Couldn't open the share menu.", true); }
    } else { download(file); location.href = `mailto:${encodeURIComponent(to())}?subject=${encodeURIComponent(subject())}&body=${encodeURIComponent(body())}`; toast("Add the saved PDF to the mail."); }
  }
  const download = (file) => { const url = URL.createObjectURL(file), a = h("a", { href: url, download: file.name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 6e4); };
  const date = (k, min, after) => h("input", { type: "date", value: C.isoDay(f[k]), min: min ? C.isoDay(min) : null, "aria-label": k.startsWith("from") ? "From" : "To", onchange: (e) => { if (!e.target.value) return; f[k] = new Date(e.target.value + "T00:00"); after(); draw(); } });
  const text = (k, placeholder, o = {}) => h("div", { class: "row text" }, h("input", { placeholder, "aria-label": placeholder, value: f[k], ...o, oninput: (e) => { f[k] = e.target.value; s.bar(); } }));
  const draw = () => { s.bar(); put(box, [
    section("", [
      field("Request", h("select", { onchange: (e) => { f.kind = e.target.value; draw(); } }, Object.entries(KINDS).map(([id, k]) => h("option", { value: id, selected: id === f.kind }, k.title)))),
      field("From", date("from", null, () => { if (f.to < f.from) f.to = f.from; f.days = null; })), field("To", date("to", f.from, () => { f.days = null; })),
      h("div", { class: "row" }, h("span", { class: "main" }, "Working days"), h("b", { style: { fontWeight: 500, color: f.days == null ? "var(--ink2)" : "var(--orange)" } }, n1()),
        h("div", { class: "seg", style: { width: "92px", margin: 0 } }, h("button", { "aria-label": "One day less", onclick: () => { f.days = Math.max(0, n1() - 1); draw(); } }, "−"), h("button", { "aria-label": "One day more", onclick: () => { f.days = n1() + 1; draw(); } }, "+")))], skipped(f.from, f.to)),
    f.kind === "vacation" ? section("", [h("div", { class: "row" }, h("span", { class: "main" }, "A second period"), toggle(f.second, (v) => { f.second = v; draw(); }, "A second period")),
      ...(f.second ? [field("From", date("from2", null, () => { if (f.to2 < f.from2) f.to2 = f.from2; })), field("To", date("to2", f.from2, () => {})), row({ title: "Working days", end: workingDays(f.from2, f.to2) })] : [])], f.second ? skipped(f.from2, f.to2) : "")
      : section("Reason (optional)", text("reason", "Reason")),
    section("", text("deputy", "Stand-in (optional)")),
    me ? null : section("", text("name", "Your first and last name")),
    section("", row({ title: "Signature", onclick: () => signaturePad(f.sign, (v) => { f.sign = v; C.LS.set("signature", v.length ? v.map((k) => k.map((p) => p.map((x) => Math.round(x * 1e4) / 1e4))) : null); draw(); }), end: f.sign.length ? signed(f.sign) : "Draw", chev: true }), "Drawn once, kept on this phone only, and put on every form you send from here."),
    section("Send", [row({ title: "To", end: f.other.includes("@") ? f.other : secretary ? h("span", {}, C.shown(secretary.name), h("small", { style: { display: "block" } }, secretary.email)) : "No address yet" }),
      text("other", "Other address (optional)", { type: "email", autocapitalize: "none", onchange: (e) => { C.LS.set("leaveTo", e.target.value.trim() || null); draw(); } }),
      field("Office box", h("select", { onchange: (e) => { f.office = e.target.value; C.LS.set("leaveOffice", f.office || null); } }, h("option", { value: "" }, "None"), office.map((n) => h("option", { value: n, selected: n === f.office }, n))))],
      "The form goes as a PDF, already filled in and signed. Your phone's share menu opens first; choose Mail, where you can still change the text."),
    section("", row({ icon: "note", title: "Preview the Form", link: true, onclick: () => preview(pdf()) })),
  ]); };
  function preview(file) {
    const url = URL.createObjectURL(file);
    sheet({ title: "Preview", still: true, cls: "bare", left: { label: "Save", onclick: () => download(file) }, closed: () => URL.revokeObjectURL(url), body: () => h("iframe", { class: "pdf", src: url, title: "The filled-in form" }) });
  }
  const s = sheet({ title: () => (f.kind === "vacation" ? "Request Leave" : "Request Time Off"), still: true, left: { label: "Cancel" },
    right: () => ({ icon: "send", aria: "Send", strong: true, off: !f.name.trim().includes(" "), onclick: send }), body: () => [head, box] });
  draw();
}
function signed(strokes) {
  const p = strokes.flat(), x0 = Math.min(...p.map((q) => q[0])), x1 = Math.max(...p.map((q) => q[0])), y0 = Math.min(...p.map((q) => q[1])), y1 = Math.max(...p.map((q) => q[1]));
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  svg.setAttribute("viewBox", `${x0 - .02} ${y0 - .02} ${x1 - x0 + .04} ${y1 - y0 + .04}`); svg.setAttribute("width", 110); svg.setAttribute("height", 34);
  path.setAttribute("d", strokes.map((s) => "M" + s.map((q) => q.join(" ")).join("L")).join("")); path.setAttribute("fill", "none"); path.setAttribute("stroke", "currentColor"); path.setAttribute("stroke-width", .012);
  svg.append(path);
  return svg;
}
export { icon };
