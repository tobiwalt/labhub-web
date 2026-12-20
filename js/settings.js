// Settings: who you are, links, what's stored on this phone.
import * as C from "./core.js";
import { h, icon, section, row, sheet, push, ask, toast } from "./ui.js";
import { photo, personCard, peoplePage, pickMe } from "./people.js";
import { leaveSheet } from "./leave.js";
import { birthdaysSheet } from "./calendar.js";
import { BOOKED } from "./devices.js";
import { CHEMDB } from "./chem.js";
import { LIVE, goLive, savedLogins, forgetLogins } from "./live.js";

const WIKI = "http://192.168.0.6/mediawiki/index.php/Main_Page";
async function showCode() {
  try { const t = await C.labTicket(); sheet({ title: "Code for the Lab", body: () => [h("div", { class: "hero" }, h("b", { class: "mono", style: { fontSize: "34px" } }, t.code.replace(/(....)/, "$1 ")), h("span", { class: "s" }, "Good for about five minutes")), section("", row({ title: "Open this on the lab network", sub: t.url }))] }); }
  catch (e) { toast(e.message, true); }
}
const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
export const settingsPage = {
  title: "Settings",
  body: () => {
    const m = C.me(), lab = C.myLab(), rank = m && C.rankOf(m), start = ((C.state.data.onboarding || {}).items || []).filter((x) => /^https?:/.test(x.link || ""));
    const b = C.state.data.bookings, n = C.state.data.chemicals ? C.state.data.chemicals.rows.length : 0;
    return [C.state.error ? h("p", { class: "statusline" }, icon("warn"), C.state.error) : null,
      LIVE ? section("In the Lab", [row({ icon: C.state.lab ? "okay" : "warn", tint: C.state.lab ? "green" : "orange", title: C.state.lab ? "Connected to the lab" : "The lab's Mac is away from the lab", sub: C.state.lab ? "Bookings, ChemDB and the wiki are live" : "Booked, ChemDB and the wiki don't answer it right now" }), savedLogins().length ? row({ title: "Forget Saved Logins", sub: savedLogins().join(" and "), cls: "act danger", onclick: () => { forgetLogins(); C.changed(false); toast("Forgotten"); } }) : null])
        : section("In the Lab", [row({ icon: "globe", tint: "green", title: "Open in the Lab", sub: "Live bookings, ordering, ChemDB and the wiki", onclick: goLive, chev: true }), row({ title: "Show a Code Instead", cls: "act", onclick: showCode })], "Opens LabHub on the lab's Mac. It works on the lab Wi-Fi or VPN, while LabHub is open there."),
      section("You", m ? [row({ lead: photo(m.name, 56), title: h("b", { style: { fontWeight: 600 } }, C.shown(m.name)), sub: [rank ? rank.title : m.role, lab ? C.LABS[lab].name : ""].filter(Boolean).join(" · "), onclick: () => personCard(m.name), chev: true }),
        h("label", { class: "row field" }, h("span", { class: "t" }, "Lab"), h("select", { onchange: (e) => { C.state.myLab = e.target.value; C.LS.set("myLab", e.target.value || null); C.changed(); } }, h("option", { value: "" }, m.lab ? `${C.LABS[m.lab].name} (from your room)` : "None"), Object.entries(C.LABS).filter(([id]) => id !== m.lab).map(([id, l]) => h("option", { value: id, selected: C.state.myLab === id }, l.name)))),
        row({ title: "Change Person", cls: "act", onclick: () => pickMe() })] : row({ icon: "personc", title: "Who are you?", sub: "Shows your duties, bookings and jobs", onclick: () => pickMe(), chev: true }), "Your lab comes from your room on carellgroup.de and decides which gas and kitchen duties are yours."),
      section("Group", [row({ icon: "people", tint: "indigo", title: "People", end: C.members().length || "", onclick: () => push(peoplePage()), chev: true }), row({ icon: "cake", tint: "purple", title: "Birthdays", onclick: birthdaysSheet, chev: true }), row({ icon: "send", tint: "green", title: "Request Leave", onclick: () => leaveSheet(), chev: true })]),
      section("Lab Network", [["book", "teal", "Wiki", WIKI], ["schedule", "indigo", "Booked", BOOKED], ["flask", "accent", "ChemDB", CHEMDB]].map(([i, c, t, u]) => row({ icon: i, tint: c, title: t, href: u, end: icon("ext", "chev") })), "The original pages; they open on the lab network or VPN."),
      section("Online", [["pulse", "orange", "Chemabs", "https://cicum200.cup.uni-muenchen.de/chemabs/index.php"], ["globe", "gray", "CUP Intranet", "https://cicum200.cup.uni-muenchen.de/intranet/"], ["globe", "blue", "carellgroup.de", "https://www.carellgroup.de/"]].map(([i, c, t, u]) => row({ icon: i, tint: c, title: t, href: u, end: icon("ext", "chev") }))),
      start.length ? section("New in the Group", start.map((x) => row({ title: x.title, sub: x.detail, href: x.link, end: icon("ext", "chev") })), "Wiki pages; they need the lab network.") : null,
      standalone() ? null : section("Home Screen", row({ icon: "share", title: "Add LabHub to your Home Screen", sub: /android/i.test(navigator.userAgent) ? "In the browser's menu: Add to Home screen" : "In Safari: Share, then Add to Home Screen" })),
      section("Data", [row({ title: "Updated", end: C.state.fetchedAt ? C.ago(C.state.fetchedAt) : "Not yet" }), n ? row({ title: "Chemicals", end: n.toLocaleString("de-DE") }) : null, b && b.asOf ? row({ title: "Bookings", end: C.ago(C.fromSwift(b.asOf)) }) : null, row({ title: C.state.loading ? "Refreshing…" : "Refresh Now", cls: "act", onclick: C.refresh })], "Device status, trainings, seats, the calendar and the duty lists are shared with everyone in the group through a private GitHub repository. Structures come from PubChem by CAS number."),
      section("This Phone", [row({ title: "Lock LabHub", cls: "act danger", onclick: async () => { if (await ask("Lock LabHub?", "The group's data is removed from this phone. You need the password to open it again.", "Lock", true)) C.lock(); } })], "Your name, signature, stars and lists stay on this phone only.")];
  },
};
export { sheet, toast };
