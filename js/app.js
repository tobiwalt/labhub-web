// LabHub for the group: a static page, no server of its own.
import * as C from "./core.js";
import { h, icon, put, setupTabs, resetLayers, drawPage, redraw, button } from "./ui.js";
import { calendarPage } from "./calendar.js";
import { chemPage } from "./chem.js";
import { devicesPage } from "./devices.js";
import { papersPage, loadPapers } from "./papers.js";
import { settingsPage } from "./settings.js";
import { pickMe } from "./people.js";

const app = document.getElementById("app"), open = () => C.DEV || !!C.state.token;
let shown = "";

setupTabs([
  { id: "calendar", name: "Calendar", icon: "calendar", root: calendarPage }, { id: "chemdb", name: "ChemDB", icon: "flask", root: chemPage }, { id: "devices", name: "Devices", icon: "tools", root: devicesPage },
  { id: "papers", name: "Papers", icon: "news", root: papersPage }, { id: "settings", name: "Settings", icon: "gear", root: settingsPage },
], C.LS.get("tab", "calendar"), (id) => { C.LS.set("tab", id); if (id === "papers") loadPapers(); });

function draw() {
  if (!open()) { if (shown !== "welcome") { shown = "welcome"; resetLayers(); welcome(); } return; }
  if (shown !== "app") { shown = "app"; drawPage(); if (C.LS.get("tab") === "papers") loadPapers(); } else redraw();
}
let queued = false;
C.onChange(() => { if (queued) return; queued = true; setTimeout(() => { queued = false; draw(); }); });

function welcome() {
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

// Show an update of the app itself the next time it comes to the front.
if ("serviceWorker" in navigator && !C.DEV) navigator.serviceWorker.register("sw.js").catch(() => {});
document.addEventListener("visibilitychange", () => { if (!document.hidden && open() && Date.now() - C.state.fetchedAt > 6e4) { C.refresh(); if (C.LS.get("tab") === "papers") loadPapers(); } });
addEventListener("online", () => open() && C.refresh());
C.loadSaved().then(() => { draw(); if (open()) C.refresh(); });
export { icon, button };
