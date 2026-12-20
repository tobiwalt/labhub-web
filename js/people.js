// People: photos, names you can tap, the person card, group jobs, choosing yourself.
import * as C from "./core.js";
import { h, icon, section, row, sheet, empty, searchBar, put, copy, tint, button } from "./ui.js";
import { openMap, thumbnail } from "./map.js";
import { gasSheet, kitchenSheet, eventSheet, EVENT_KINDS } from "./calendar.js";

const { D } = C;
export const labTint = (lab) => ({ lab1: "blue", lab2: "orange", lab3: "green", bcLab: "purple" })[lab] || "gray";

export function photo(name, size, portrait) {
  const m = C.person(name), el = h("span", { class: "photo" + (portrait ? " portrait" : ""), style: { width: size + "px", height: (portrait ? size * 1.25 : size) + "px", fontSize: size * .36 + "px" } }, C.initials(m ? C.shown(m.name) : name));
  if (m && m.photoPath) {
    const img = h("img", { alt: "", loading: "lazy", src: new URL(m.photoPath, "https://carellgroup.de/").href, referrerpolicy: "no-referrer" });
    img.addEventListener("load", () => put(el, img)); img.loading = "eager";
  }
  return el;
}
/// A name that opens the person's card.
export function who(written, label) {
  const m = C.person(written);
  return m ? h("button", { class: "plink", onclick: (e) => { e.stopPropagation(); personCard(m.name); } }, label || C.shown(m.name)) : h("span", {}, label || written);
}
export const whoLine = (names, sep = ", ", short) => names.map((n, i) => [i ? sep : "", who(n, short ? C.shortName(n) : null)]);

export function personCard(name) {
  sheet({ title: "", right: { label: "Done", strong: true }, body: (s) => {
    const m = C.person(name);
    if (!m) return empty("person", name, "Not on the group's list.");
    const rank = C.rankOf(m), seats = Object.entries(D.seats()).filter(([, o]) => o.memberName === m.name).map(([id]) => id), bday = C.birthdayOf(m.name);
    const jobs = C.jobsOf(m.name), weeks = C.upcomingKitchen().filter((w) => C.kitchenHas(w, m.name));
    const talks = D.events().filter((e) => e.when > Date.now() - 72e5 && e.presenters.some((p) => (C.person(p) || {}).name === m.name));
    const plan = C.state.data.plan, spots = m.rooms.filter((r) => plan && plan.rooms.some((x) => x.id === r));
    const isMe = m.name === C.state.me;
    return [
      h("div", { class: "hero" }, photo(m.name, 120, true), h("b", {}, C.shown(m.name)), [m.role, m.discipline].filter(Boolean).length ? h("span", { class: "s" }, [m.role, m.discipline].filter(Boolean).join(" · ")) : null,
        isMe ? h("span", { class: "badge" }, icon("person"), "You") : null),
      rank ? section("Rank", h("div", { class: "row" }, h("span", { class: "tile", style: { "--c": tint("gold") } }, icon(rank.track === "general" ? "star" : "shield")), h("span", { class: "main" }, h("span", { class: "t" }, rank.title), h("span", { class: "s" }, [rank.motto, rank.months != null ? service(rank.months) : ""].filter(Boolean).join(" · ")),
        rank.next && rank.months != null ? [h("span", { class: "progress", style: { display: "block", "--c": tint("gold") } }, h("i", { style: { width: rank.progress * 100 + "%" } })), h("span", { class: "s" }, `${rank.next.title} in ${C.fmt(rank.nextDate, { month: "long", year: "numeric" })}`)] : null))) : null,
      labID(m.name),
      section("Contact", [
        m.phone ? row({ icon: "phone", title: m.phone, href: "tel:" + m.phone.replace(/[^\d+]/g, ""), link: true }) : null,
        m.email ? row({ icon: "send", title: m.email, href: "mailto:" + m.email, link: true }) : null,
        m.rooms.length ? row({ icon: "pin", title: m.rooms.join(", "), end: spots.length ? "Show on plan" : "", chev: !!spots.length, onclick: spots.length ? () => openMap({ person: m.name }) : null }) : null,
        seats.length ? row({ icon: "chair", title: seats.map(seatName).join(", "), onclick: plan ? () => openMap({ person: m.name }) : null, chev: !!plan }) : null,
        m.lab ? row({ icon: "flask", title: C.labTitle(m.lab) }) : null,
        bday ? row({ icon: "cake", tint: "purple", title: C.fmt(new Date(2000, bday.month - 1, bday.day), { day: "numeric", month: "long" }), end: bdayIn(bday) }) : null]),
      jobs.length ? section("Group jobs", jobs.map((j) => row({ title: j }))) : null,
      weeks.length ? section("Kitchen duty", weeks.map((w) => row({ icon: "fork", tint: "teal", title: C.weekRange(w), sub: partners(w, m.name), onclick: kitchenSheet, chev: true }))) : null,
      talks.length ? section("Seminars", talks.map((e) => row({ icon: EVENT_KINDS[e.kind].icon, tint: EVENT_KINDS[e.kind].tint, title: e.title || EVENT_KINDS[e.kind].name, sub: C.relDay(e.when) + ", " + C.timeOf(e.when), onclick: () => eventSheet(e), chev: true }))) : null,
    ];
  } });
}
/// Hours, devices, badges and medals, as LabHub on the Mac works them out.
function labID(name) {
  const r = (C.state.data.records || {})[name];
  if (!r) return null;
  return [section("Lab ID", [row({ icon: "clock", title: "Machine time", end: `${r.hours.toLocaleString("de-DE")} h · ${r.bookings.toLocaleString("de-DE")} bookings` }), r.devices.length ? row({ icon: "cap", tint: "green", title: "Cleared for", sub: r.devices.join(", ") }) : null,
    ...r.badges.map((b) => row({ icon: "seal", tint: "gold", title: b.name, sub: b.tier, end: b.hours.toLocaleString("de-DE") + " h" }))]),
    r.medals.length ? section(`Medals (${r.medals.length})`, r.medals.map((x) => row({ lead: ribbon(x.stripes), title: x.name, sub: x.text }))) : null];
}
const ribbon = (stripes) => h("span", { class: "ribbon" }, stripes.map((c) => h("i", { style: { background: `rgb(${c.map((v) => Math.round(v * 255)).join(" ")})` } })));
export const seatName = (id) => { const s = C.state.data.plan && C.state.data.plan.seats.find((x) => x.id === id); return s ? `${s.label}, ${s.room}` : id.replace("/", " · ").replace(/desk\s*/i, "Desk ").replace(/bench\s*/i, "Bench "); };
const service = (n) => n < 1 ? "first month" : n < 24 ? `${n} month${n === 1 ? "" : "s"} of service` : `${Math.floor(n / 12)} years${n % 12 ? ` ${n % 12} mo` : ""} of service`;
const bdayIn = (b) => { const x = C.upcomingBirthdays(366).find((y) => y.id === b.id), n = x ? C.daysFromToday(x.next) : 99; return n === 0 ? "Today" : n === 1 ? "Tomorrow" : n <= 30 ? `in ${n} days` : ""; };
export const partners = (w, name) => { const o = w.slots.filter((s) => s.memberName !== name); return o.length ? ["with ", whoLine(o.map((s) => s.memberName || s.rosterName), " & ")] : ""; };

export function jobsSheet() {
  let q = "";
  const list = h("div");
  const draw = () => {
    const k = C.key(q), mine = !k && C.state.me ? C.jobsOf(C.state.me) : [];
    const jobs = D.jobsByJob().filter((j) => !k || C.key(j.title).includes(k) || (j.people || []).some((p) => C.key(p).includes(k) || C.key((C.person(p) || {}).name).includes(k)));
    put(list, mine.length ? section("Your jobs", mine.map((j) => row({ title: j }))) : null,
      jobs.length ? section("All jobs", jobs.map((j) => h("div", { class: "row" }, h("span", { class: "main" }, h("span", { class: "t", style: { fontWeight: 600, fontSize: "15px" } }, j.title, (j.people || []).some(C.isMe) ? [" ", icon("person", "me", "accent")] : null), h("span", { class: "s" }, (j.people || []).length ? whoLine(j.people) : "—")))),
        "From the Groupjobs page on the wiki, as a LabHub app last read it.") : empty("search", "No Results", `Nothing matches “${q}”.`));
  };
  draw();
  sheet({ title: "Group Jobs", still: true, body: () => [searchBar("Search jobs or names", "", (v) => { q = v; draw(); }), list] });
}

/// Everyone, by lab. Used to pick yourself and to look people up.
export function peopleList(q, pick, chosen) {
  const f = C.fold(q.trim()), list = C.members().filter((m) => !f || C.fold(m.name).includes(f) || C.fold(C.shown(m.name)).includes(f));
  if (!list.length) return empty("search", "No Results", q ? `Nobody matches “${q}”.` : "The group list hasn't loaded yet.");
  return [...Object.keys(C.LABS), ""].map((lab) => {
    const here = list.filter((m) => (m.lab || "") === lab);
    return here.length ? section(lab ? C.labTitle(lab) : "Offices & staff", here.map((m) => row({
      lead: photo(m.name, 38), title: C.shown(m.name), sub: [m.role, (m.rooms || []).join(", ")].filter(Boolean).join(" · "), onclick: () => pick(m), end: chosen === m.name ? icon("check", "", "accent") : "", cls: "person" }))) : null;
  });
}
export function pickMe(done) {
  const list = h("div");
  const s = sheet({ title: "Who are you?", left: { label: "Cancel" }, right: null, still: true, body: () => [
    h("p", { class: "foot", style: { padding: "0 32px 16px", fontSize: "15px" } }, "Pick your name. Your lab and duties follow from the room on the group website. It stays on this phone."), searchBar("Search names", "", draw), list] });
  function draw(q) {
    put(list, peopleList(q, (m) => { setMe(m.name); s.close(); if (done) done(); }, C.state.me),
      C.state.me ? section("", row({ title: "Use without a name", cls: "act", onclick: () => { setMe(""); s.close(); } })) : null);
  }
  draw("");
}
function setMe(name) { C.state.me = name; C.state.myLab = ""; C.LS.set("me", name || null); C.LS.set("myLab", null); C.changed(); }

/// The group: search, people, tap for the card.
export const peoplePage = () => {
  let q = "";
  const box = h("div"), draw = () => put(box, peopleList(q, (m) => personCard(m.name), C.state.me));
  return { title: "Group", head: () => searchBar("Search names", "", (v) => { q = v; draw(); }), body: () => { draw(); return box; } };
};
export { button, copy, thumbnail };
