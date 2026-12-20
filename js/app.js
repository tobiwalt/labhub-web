// LabHub for the group: a static page, also served by the lab's Mac, which adds the live parts.
import * as C from "./core.js";
import { h, icon, put, setupTabs, resetLayers, drawPage, redraw, button } from "./ui.js";
import { calendarPage } from "./calendar.js";
import { chemPage } from "./chem.js";
import { devicesPage } from "./devices.js";
import { wikiTab } from "./wiki.js";
import { settingsPage } from "./settings.js";
import { pickMe } from "./people.js";

const app = document.getElementById("app"), open = () => C.DEV || !!C.state.token;
let shown = "";

setupTabs([
  { id: "calendar", name: "Calendar", icon: "calendar", root: calendarPage }, { id: "chemdb", name: "ChemDB", icon: "flask", root: chemPage }, { id: "devices", name: "Devices", icon: "tools", root: devicesPage },
  { id: "wiki", name: "Wiki", icon: "book", root: wikiTab }, { id: "settings", name: "Settings", icon: "gear", root: settingsPage },
], C.LS.get("tab", "calendar"), (id) => { C.LS.set("tab", id); });

function draw() {
  if (!open()) { if (shown !== "welcome") { shown = "welcome"; resetLayers(); welcome(); } return; }
  if (shown !== "app") { shown = "app"; drawPage(); } else redraw();
}
let queued = false;
C.onChange(() => { if (queued) return; queued = true; setTimeout(() => { queued = false; draw(); }); });

function welcome() {
  if (C.LAB) return labWelcome();
  const pw = h("input", { type: "password", placeholder: "Group password", "aria-label": "Group password", autocomplete: "current-password", autocapitalize: "none", spellcheck: "false" }), err = h("p", { class: "err", role: "alert" }, C.state.notice), go = h("button", { class: "btn", type: "submit" }, "Open");
  const form = h("form", { onsubmit: async (e) => {
    e.preventDefault(); if (!pw.value.trim()) return pw.focus();
    go.disabled = true; go.textContent = "Opening…"; err.textContent = "";
    await new Promise((ok) => setTimeout(ok, 30));
    try { await C.unlock(pw.value); pw.value = ""; await C.refresh(); if (open() && !C.state.me) setTimeout(() => pickMe(), 400); }
    catch (x) { err.textContent = x.message; go.disabled = false; go.textContent = "Open"; pw.select(); }
  } }, h("input", { type: "text", value: "labhub-group", autocomplete: "username", hidden: true, "aria-hidden": "true", tabindex: "-1" }), pw, go);
  document.body.classList.remove("plain");
  put(app, h("div", { class: "welcome" }, h("img", { src: "icon.png", alt: "" }), h("h1", {}, "Welcome to LabHub"), h("p", {}, "For the Carell group. Enter the group password once on this phone."), form, err));
}

/// On the Mac's own page: the group password stays on the encrypted page, which hands over a code.
function labWelcome() {
  const code = h("input", { inputmode: "numeric", placeholder: "8-digit code", "aria-label": "Code", autocomplete: "one-time-code", maxlength: "9" }), err = h("p", { class: "err", role: "alert" }, C.state.notice);
  document.body.classList.remove("plain");
  put(app, h("div", { class: "welcome" }, h("img", { src: "icon.png", alt: "" }), h("h1", {}, "LabHub in the Lab"), h("p", {}, "Open the LabHub web app, then Settings, and tap “Open in the Lab”. It brings you here signed in. Or type the code it shows there."),
    h("form", { onsubmit: async (e) => { e.preventDefault(); err.textContent = ""; try { await C.enterLab(code.value); await C.refresh(); if (open() && !C.state.me) pickMe(); } catch (x) { err.textContent = x.message; } } }, code, h("button", { class: "btn", type: "submit" }, "Open")), err));
}

// Show an update of the app itself the next time it comes to the front.
if ("serviceWorker" in navigator && !C.DEV && !C.LAB) navigator.serviceWorker.register("sw.js").catch(() => {});
document.addEventListener("visibilitychange", () => { if (!document.hidden && open() && Date.now() - C.state.fetchedAt > 6e4) C.refresh(); });
// In the lab one small question a minute keeps the page current.
if (C.LAB) setInterval(() => { if (!document.hidden && open()) C.refresh(true); }, 3e4);
addEventListener("online", () => open() && C.refresh());
async function start() {
  await C.loadSaved();
  const code = C.LAB && (location.hash.match(/^#in=(\d{8})$/) || [])[1];
  if (code) { history.replaceState(null, "", location.pathname); if (!open()) await C.enterLab(code).catch((e) => { C.state.notice = e.message; }); }
  draw();
  if (open()) { await C.refresh(); if (C.LAB && open() && !C.state.me) pickMe(); }
}
start();
export { icon, button };
