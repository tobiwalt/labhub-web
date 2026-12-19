// Calendar: the duties card, the month, what's coming up, events, gas, kitchen, birthdays.
import * as C from "./core.js";
import { h, icon, section, row, sheet, glass, menu, ask, toast, put, empty, segmented, field, button, tint } from "./ui.js";
import { who, whoLine, personCard, jobsSheet, pickMe, partners } from "./people.js";
import { leaveSheet } from "./leave.js";
import { bookingSheet } from "./devices.js";

const { D, fmt } = C;
export const EVENT_KINDS = {
  synthesisSeminar: { name: "Synthesis Seminar", tint: "teal", icon: "flask" }, groupSeminar: { name: "Group Seminar", tint: "indigo", icon: "people" },
  talk: { name: "Talk / Guest", tint: "orange", icon: "talk" }, deadline: { name: "Deadline", tint: "red", icon: "flag" },
  social: { name: "Social", tint: "green", icon: "cake" }, party: { name: "Party", tint: "pink", icon: "party" },
};
const kind = (e) => EVENT_KINDS[e.kind] || EVENT_KINDS.talk;
const mine = (e) => e.presenters.some(C.isMe);
const view = { mode: "month", month: C.startOfDay(new Date(new Date().setDate(1))), day: C.startOfDay(), bookings: C.LS.get("showBookings", true) };

export const calendarPage = {
  title: "Calendar", plain: true, quiet: true,
  left: () => segmented([{ id: "month", name: "Month" }, { id: "upcoming", name: "Upcoming" }], view.mode, (m) => { view.mode = m; C.changed(false); }, "glass"),
  right: () => glass({ icon: "plus", label: "Add an event", onclick: () => eventEditor(null, view.day) }, { icon: "more", label: "More", onclick: (e) => menu(e.currentTarget, [
    { icon: "calendar", label: "Request Leave…", onclick: () => leaveSheet(view.day) }, { icon: "cake", label: "Birthdays", onclick: birthdaysSheet },
    { icon: "schedule", label: "Show My Bookings", on: view.bookings, onclick: () => { view.bookings = !view.bookings; C.LS.set("showBookings", view.bookings); C.changed(false); } },
    { icon: "refresh", label: "Refresh", onclick: C.refresh }]) }),
  body: () => [C.state.error ? h("p", { class: "statusline" }, icon("warn"), C.state.error) : null, duties(), view.mode === "month" ? month() : upcoming()],
};

// ---- duties -------------------------------------------------------------------------------
function duty(ic, color, title, sub, right, isMine, onclick, subTint) {
  return h("button", { class: "duty", onclick }, icon(ic, "", color), h("span", { class: "l" }, h("b", {}, title), sub ? h("small", { style: { color: tint(subTint || color) } }, sub) : null),
    h("span", { class: "r", style: isMine ? { color: tint(color), fontWeight: 600 } : null }, isMine ? icon("person") : null, right), icon("right", "chev"));
}
function duties() {
  const me = C.state.me, lab = C.myLab(), week = C.upcomingKitchen().find((w) => w.start <= C.startOfDay()), now = new Date();
  const monday = !week && (now.getDay() === 0 || now.getDay() === 6) ? C.upcomingKitchen().find((w) => w.start - now < 3 * 864e5) : null;
  const myWeek = me && week && C.kitchenHas(week, me), next = me && C.upcomingKitchen().find((w) => C.kitchenHas(w, me)), jobs = me ? C.jobsOf(me) : [];
  const sem = D.events().find((e) => (e.kind === "groupSeminar" || e.kind === "synthesisSeminar") && e.when > now - 72e5), synth = sem && sem.kind === "synthesisSeminar";
  const talk = sem && (mine(sem) ? "you're presenting" : sem.presenters.filter(Boolean).map(C.shortName).join(" & "));
  return h("section", { class: "duties" },
    h("header", {}, icon("checklist", "", "orange"), "Duties", h("span", { class: "m" }, fmt(now, { month: "long" })),
      h("button", { class: me ? "" : "ask", onclick: () => (me ? personCard(me) : pickMe()) }, me ? C.given(me) + (lab ? " · " + C.LABS[lab].name : "") : "Who are you?")),
    Object.entries(C.SUPPLIES).map(([id, s]) => { const l = C.gasLab(id), m = l === lab; return duty(s.icon, s.tint, s.name, C.openReport(id) ? "Reported empty" : "", C.labTitle(l), m, () => gasSheet(id), "orange"); }),
    duty("fork", "teal", "Kitchen", myWeek ? "your week" : monday ? (me && C.kitchenHas(monday, me) ? "your week, from Monday" : "from Monday") : next ? "Your week: " + C.weekRange(next) : "",
      (week || monday) ? (week || monday).slots.map((s) => s.rosterName).join(" & ") : "No list for this week", myWeek, kitchenSheet),
    duty("people", "indigo", "Group Jobs", jobs.join(" · "), D.jobsByJob().length ? D.jobsByJob().length + " jobs" : "", false, jobsSheet),
    duty(synth ? "flask" : "people", synth ? "teal" : "indigo", synth ? "Next seminar" : "Next group seminar", sem ? [synth ? "Synthesis" : "", talk].filter(Boolean).join(" · ") : "",
      sem ? `${C.relDay(sem.when)}, ${C.timeOf(sem.when)}` : "None scheduled", sem && mine(sem), () => sem && eventSheet(sem)));
}

export function gasSheet(supply) {
  const s = C.SUPPLIES[supply];
  sheet({ title: s.name, body: () => {
    const rep = C.openReport(supply), now = C.monthIndex(), lab = C.myLab();
    return [section(`This month — ${C.LABS[C.gasLab(supply)].name} (${C.LABS[C.gasLab(supply)].room})`, rep ? [
        h("div", { class: "row iconed" }, icon("warn", "lead", "orange"), h("span", { class: "main" }, h("span", { class: "t", style: { color: "var(--orange)", fontWeight: 600 } }, "Reported empty"),
          h("span", { class: "s" }, `Reported ${C.ago(C.fromSwift(rep.reportedAt))}`, rep.reportedBy ? [" by ", who(rep.reportedBy)] : null))),
        h("div", { class: "row" }, button("Mark as refilled", () => resolve(supply, rep), { ic: "okay" }))]
      : h("div", { class: "row" }, button("Report empty", () => report(supply), { ic: "warn", color: "orange" }))),
      section("Coming up", [0, 1, 2, 3, 4, 5].map((i) => { const l = C.gasLab(supply, now + i), m = l === lab; return h("div", { class: "row small" }, h("span", { class: "main" + (i ? " dim" : "") }, fmt(new Date(Math.floor((now + i) / 12), (now + i) % 12, 1), { month: "long", year: "numeric" })),
        h("span", { class: "end", style: m ? { color: tint(s.tint), fontWeight: 600 } : null }, C.LABS[l].name)); }), "Each lab takes a whole calendar month, in order. Refilling doesn't change the turn.")];
  } });
}
async function report(supply) {
  const s = C.SUPPLIES[supply], lab = C.gasLab(supply);
  if (!await ask(`Report ${s.name} as empty?`, `${C.LABS[lab].name} is on duty this month. Everyone sees it in LabHub.`, "Report")) return;
  const err = await C.update("gas", (g) => {
    g.reports = g.reports || [];
    if (g.reports.some((r) => !r.resolved && r.supply === supply)) return "Someone already reported it.";
    g.reports.push({ id: C.uuid(), supply, reportedAt: C.swiftNow(), reportedBy: C.state.me ? C.given(C.state.me) : "", responsible: lab, resolved: false });
  }, `gas_duty.json: ${supply} empty`);
  toast(err || `${s.name} reported empty`, !!err);
}
async function resolve(supply, rep) {
  const err = await C.update("gas", (g) => { const r = (g.reports || []).find((x) => x.id === rep.id); if (!r || r.resolved) return "Someone already marked it."; r.resolved = true; }, `gas_duty.json: ${supply} refilled`);
  toast(err || `${C.SUPPLIES[supply].name}: refilled`, !!err);
}

export function kitchenSheet() {
  sheet({ title: "Kitchen", body: () => {
    const weeks = C.upcomingKitchen(), me = C.state.me, own = weeks.filter((w) => me && C.kitchenHas(w, me)), today = C.startOfDay();
    const slot = (s) => [who(s.memberName || s.rosterName, s.memberName ? C.shortName(s.memberName) : s.rosterName), s.tentative ? "?" : "", s.note ? ` (${s.note})` : ""];
    return [me ? section("Your weeks", own.length ? own.map((w) => row({ title: C.weekRange(w), sub: partners(w, me) })) : row({ title: "None left on the current list.", color: "ink2" })) : null,
      section("Coming weeks", weeks.length ? weeks.map((w) => h("div", { class: "row" }, h("span", { class: "main" }, h("span", { class: "t", style: w.start <= today ? { color: "var(--teal)", fontWeight: 600 } : null }, C.weekRange(w)), w.start <= today ? h("span", { class: "s" }, "This week") : null),
        h("span", { class: "end" }, w.slots.length ? h("span", {}, w.slots.map((s, i) => [i ? " & " : "", slot(s)])) : "Nobody yet"))) : row({ title: "The list has run out. The next one comes from LabHub.", color: "ink2" }))];
  } });
}

// ---- month and upcoming ------------------------------------------------------------------------
const myBookings = () => { const b = view.bookings && C.state.me && C.bookings(); return b ? b.list.filter((x) => x.who === C.state.me) : []; };
function month() {
  const m = view.month, first = C.addDays(m, -((m.getDay() + 6) % 7)), count = (m.getDay() + 6) % 7 + new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate() > 35 ? 42 : 35;
  const go = (n) => () => { view.month = new Date(m.getFullYear(), m.getMonth() + n, 1); C.changed(false); };
  const books = myBookings(), events = D.events(), bdays = D.birthdays();
  const on = (d) => events.filter((e) => C.sameDay(e.when, d)), born = (d) => bdays.filter((b) => b.month === d.getMonth() + 1 && b.day === d.getDate()), booked = (d) => books.filter((b) => C.sameDay(new Date(b.start), d));
  const cells = Array.from({ length: count }, (_, i) => { const d = C.addDays(first, i), ev = on(d);
    return h("button", { class: `cell${d.getMonth() !== m.getMonth() ? " out" : ""}${C.sameDay(d, new Date()) ? " today" : ""}${C.sameDay(d, view.day) ? " sel" : ""}`, "aria-label": fmt(d, { weekday: "long", day: "numeric", month: "long" }) + (ev.length ? `, ${ev.length} event${ev.length > 1 ? "s" : ""}` : ""),
      onclick: () => { view.day = d; if (d.getMonth() !== m.getMonth()) view.month = new Date(d.getFullYear(), d.getMonth(), 1); C.changed(false); } }, h("i", {}, d.getDate()),
      h("span", { class: "dots" }, ev.slice(0, 3).map((e) => h("u", { style: { "--c": tint(kind(e).tint) } })), born(d).length ? h("u", { style: { "--c": tint("purple") } }) : null, booked(d).length ? h("u", { class: "bk", style: { "--c": tint("orange") } }) : null)); });
  const grid = h("div", { class: "grid7" }, ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((w) => h("span", { class: "wd" }, w)), cells);
  let x0 = null;
  grid.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  grid.addEventListener("touchend", (e) => { const d = e.changedTouches[0].clientX - x0; if (Math.abs(d) > 60) go(d < 0 ? 1 : -1)(); }, { passive: true });
  const day = view.day, items = [...born(day).map((b) => birthdayRow(b)), ...on(day).map((e) => eventRow(e)), ...booked(day).map(bookingRow)];
  return [h("div", { class: "month" }, h("button", { "aria-label": "Previous month", onclick: go(-1) }, icon("left")), h("button", { style: { width: "auto", color: "inherit" }, "aria-label": "Go to today", onclick: () => { view.day = C.startOfDay(); view.month = new Date(view.day.getFullYear(), view.day.getMonth(), 1); C.changed(false); } }, h("b", {}, fmt(m, { month: "long", year: "numeric" }))), h("button", { "aria-label": "Next month", onclick: go(1) }, icon("right"))), grid,
    h("div", { class: "dayhead" }, fmt(day, { weekday: "long", day: "numeric", month: "long" }), h("button", { "aria-label": "Add an event on this day", class: "link", onclick: () => eventEditor(null, day) }, icon("plusc"))),
    items.length ? h("div", { class: "evs" }, items) : h("p", { class: "foot", style: { padding: "0 16px" } }, "Nothing on this day.")];
}
export function eventRow(e, withDay) {
  const k = kind(e), names = e.presenters.filter(Boolean);
  return h("button", { class: "ev" + (e.when < Date.now() - 72e5 ? " past" : ""), style: { "--c": tint(k.tint) }, onclick: () => eventSheet(e) }, h("span", { class: "stripe" }), icon(k.icon),
    h("span", { class: "x" }, h("b", {}, e.title || k.name), names.length ? h("span", { class: "p" }, mine(e) ? "You're presenting" + (names.length > 1 ? " with " + names.filter((n) => !C.isMe(n)).map(C.shortName).join(" & ") : "") : names.map(C.shortName).join(" & ")) : null,
      h("span", { class: "d" }, icon("clock"), withDay ? `${C.shortDay(e.when)}, ${C.timeOf(e.when)}` : C.timeOf(e.when), e.location ? [" · ", e.location] : null)), icon("right", "chev"));
}
const birthdayRow = (b, date) => h("button", { class: "ev bday", style: { "--c": tint("purple") }, onclick: () => b.memberName && C.person(b.memberName) && personCard(b.memberName) }, h("span", { class: "stripe" }), icon("cake"),
  h("span", { class: "x" }, h("b", {}, b.memberName ? C.shown(b.memberName) : b.name, h("span", { class: "dim", style: { fontWeight: 400 } }, " — Birthday")), date ? h("span", { class: "d" }, C.relDay(date)) : null));
const bookingRow = (b) => h("button", { class: "ev", style: { "--c": tint("orange") }, onclick: () => bookingSheet(b) }, h("span", { class: "stripe" }), icon("schedule"),
  h("span", { class: "x" }, h("b", {}, b.machine), h("span", { class: "d" }, icon("clock"), `${C.timeOf(new Date(b.start))} – ${C.timeOf(new Date(b.end))}`)), icon("right", "chev"));
function upcoming() {
  const items = [...D.events().filter((e) => e.when > Date.now() - 72e5).map((e) => ({ at: e.when, el: () => eventRow(e, true) })), ...C.upcomingBirthdays(60).map((b) => ({ at: b.next, el: () => birthdayRow(b, b.next) }))].sort((a, b) => a.at - b.at);
  if (!items.length) return empty("calendar", "Nothing coming up", "Seminars, talks and parties appear here.");
  const months = new Map();
  items.forEach((i) => { const k = fmt(i.at, { month: "long", year: "numeric" }); months.set(k, [...(months.get(k) || []), i.el()]); });
  return [...months].map(([name, els]) => [h("h3", { class: "dayhead", style: { border: 0, margin: 0, fontSize: "17px" } }, name), h("div", { class: "evs", style: { marginBottom: "14px" } }, els)]);
}

// ---- events -----------------------------------------------------------------------------------------
const locked = (e) => !!e.sourceID || e.kind === "groupSeminar" || e.kind === "synthesisSeminar";
export function eventSheet(e0) {
  const s = sheet({ title: () => kind(find(e0)).name, right: { label: "Done", strong: true }, left: () => (locked(find(e0)) ? null : { label: "Edit", onclick: () => eventEditor(find(e0)) }), body: () => {
    const e = find(e0), k = kind(e), names = e.presenters.filter(Boolean);
    return [h("div", { class: "hero" }, h("span", { class: "tile", style: { width: "64px", height: "64px", borderRadius: "16px", "--c": tint(k.tint) } }, icon(k.icon)), h("b", {}, e.title || k.name), mine(e) ? h("span", { class: "badge", style: { "--c": tint(k.tint) } }, icon("person"), "You're presenting") : null),
      section("", [row({ icon: "calendar", title: fmt(e.when, { weekday: "long", day: "numeric", month: "long", year: "numeric" }), sub: C.timeOf(e.when) }), e.location ? row({ icon: "pin", title: e.location }) : null]),
      names.length ? section(names.length > 1 ? "Presenters" : "Presenter", names.map((n) => { const m = C.person(n); return row({ icon: "personc", title: m ? C.shown(m.name) : n, onclick: m ? () => personCard(m.name) : null, chev: !!m }); })) : null,
      e.notes ? section("Notes", h("div", { class: "row" }, h("span", { class: "main", style: { whiteSpace: "pre-wrap", fontSize: "15px" } }, e.notes))) : null,
      section("", row({ title: "Add to Phone's Calendar", icon: "plusc", link: true, onclick: () => ics(e) }), e.sourceID ? "From the department's event list; it updates by itself." : locked(e) ? "Seminars are set by the group's admins in LabHub." : ""),
      locked(e) ? null : section("", row({ title: "Delete Event", cls: "act danger", onclick: async () => {
        if (!await ask(`Delete “${e.title || k.name}”?`, "It disappears for everyone in the group.", "Delete", true)) return;
        const err = await C.update("events", (list) => { const i = list.findIndex((x) => x.id === e.id); if (i < 0) return "It was already deleted."; list.splice(i, 1); }, "lab_events.json: delete " + (e.title || k.name));
        if (err) toast(err, true); else { s.close(); toast("Deleted"); }
      } }))];
  } });
}
const find = (e) => D.events().find((x) => x.id === e.id) || e;
function ics(e) {
  const z = (d) => d.toISOString().replace(/[-:]|\.\d+/g, ""), t = (s) => (s || "").replace(/([\\,;])/g, "\\$1").replace(/\n/g, "\\n");
  const text = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//LabHub//Group//EN", "BEGIN:VEVENT", "UID:" + e.id, "DTSTAMP:" + z(new Date()), "DTSTART:" + z(e.when), "DTEND:" + z(new Date(+e.when + 36e5)), "SUMMARY:" + t(e.title || kind(e).name), "LOCATION:" + t(e.location), "DESCRIPTION:" + t(e.presenters.join(" & ")), "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  const url = URL.createObjectURL(new Blob([text], { type: "text/calendar" })), a = h("a", { href: url, download: "event.ics" });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 6e4);
}
function eventEditor(e, day) {
  const when = e ? e.when : new Date((day || C.startOfDay()).getTime() + 16 * 36e5), own = ["talk", "deadline", "social", "party"];
  const v = { title: e ? e.title : "", kind: e ? e.kind : "talk", date: C.isoDay(when), time: C.timeOf(when), location: e ? e.location || "" : "", who: e ? e.presenters.join(", ") : "", notes: e ? e.notes || "" : "" };
  const set = (k) => (ev) => { v[k] = ev.target.value; s.bar(); }, t = (k, p) => h("div", { class: "row text" }, h("input", { placeholder: p, "aria-label": p, value: v[k], oninput: set(k) }));
  let busy = false;
  const save = async () => {
    busy = true; s.bar();
    const [y, m, d] = v.date.split("-").map(Number), [hh, mi] = (v.time || "00:00").split(":").map(Number);
    const fields = { title: v.title.trim(), kind: v.kind, date: C.toSwift(new Date(y, m - 1, d, hh, mi)), location: v.location.trim(), notes: v.notes.trim(), presenters: v.who.split(/[,&]/).map((x) => x.trim()).filter(Boolean) };
    const err = await C.update("events", (list) => { if (!e) { list.push({ id: C.uuid(), ...fields }); return; } const x = list.find((i) => i.id === e.id); if (!x) return "It was deleted in the meantime."; Object.assign(x, fields); }, `lab_events.json: ${e ? "edit" : "add"} ${fields.title}`);
    busy = false;
    if (err) { s.bar(); toast(err, true); } else { s.close(); toast(e ? "Saved" : "Added for everyone"); }
  };
  const s = sheet({ title: e ? "Edit Event" : "New Event", still: true, left: { label: "Cancel" }, right: () => ({ label: e ? "Save" : "Add", strong: true, off: busy || !v.title.trim() || !v.date, onclick: save }), body: () => [
    section("", [t("title", "Title"), field("Kind", h("select", { onchange: set("kind") }, own.map((id) => h("option", { value: id, selected: id === v.kind }, EVENT_KINDS[id].name))))]),
    section("", [h("label", { class: "row field" }, h("span", { class: "t" }, "Starts"), h("input", { type: "date", "aria-label": "Date", value: v.date, oninput: set("date") }), h("input", { type: "time", "aria-label": "Time", value: v.time, oninput: set("time") })), t("location", "Location")]),
    section("", [t("who", "Presenters, separated by commas"), h("div", { class: "row text" }, h("textarea", { placeholder: "Notes", "aria-label": "Notes", value: v.notes, oninput: set("notes") }))], "Everyone in the group sees this in LabHub. Seminars are set by the admins.")] });
}

export function birthdaysSheet() {
  sheet({ title: "Birthdays", body: () => {
    const name = (b) => (b.memberName && C.person(b.memberName) ? who(b.memberName) : b.name), soon = C.upcomingBirthdays(30), all = D.birthdays();
    if (!all.length) return empty("cake", "No birthdays yet", "They come from the list on the wall.");
    return [soon.length ? section("Next 30 days", soon.map((b) => h("div", { class: "row" }, h("span", { class: "main" }, name(b)), h("span", { class: "end", style: C.daysFromToday(b.next) === 0 ? { color: "var(--purple)" } : null }, C.relDay(b.next))))) : null,
      Array.from({ length: 12 }, (_, i) => { const list = all.filter((b) => b.month === i + 1).sort((a, b) => a.day - b.day);
        return list.length ? section(fmt(new Date(2000, i, 1), { month: "long" }), list.map((b) => h("div", { class: "row" }, h("span", { class: "dim", style: { width: "30px", textAlign: "right" } }, b.day + "."), h("span", { class: "main" }, name(b))))) : null; })];
  } });
}
export { whoLine };
