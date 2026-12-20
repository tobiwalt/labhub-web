// In the lab: LabHub on the lab's Mac serves this same app and passes things on
// to Booked, ChemDB and the wiki. Elsewhere the app says how to get there.
import * as C from "./core.js";
import { h, section, sheet, field, toggle, toast, button, empty, ask } from "./ui.js";

export const LIVE = C.LAB;
export const api = C.labApi;

// ---- your own logins -------------------------------------------------------------------
// Asked for when first needed. In memory until the page is closed, or on this
// phone if wanted; sent with a request, used for it, not kept on the Mac.
const NAMES = { booked: ["Booked", "Booked e-mail or user name"], chemdb: ["ChemDB", "ChemDB user name"] };
const now = {};
const login = (site) => now[site] || C.LS.get("login." + site);
export const forgetLogins = () => { Object.keys(NAMES).forEach((s) => { delete now[s]; C.LS.set("login." + s, null); }); };
export const savedLogins = () => Object.keys(NAMES).filter((s) => C.LS.get("login." + s)).map((s) => NAMES[s][0]);
function askLogin(site, problem) {
  return new Promise((done) => {
    const [name, hint] = NAMES[site], old = login(site) || {}, v = { username: old.username || "", password: "", keep: !!C.LS.get("login." + site) };
    let out = null;
    const ok = () => { if (!v.username.trim() || !v.password) return toast("Enter both.", true); out = { username: v.username.trim(), password: v.password }; now[site] = out; C.LS.set("login." + site, v.keep ? out : null); s.close(); };
    const s = sheet({ title: name + " Login", still: true, left: { label: "Cancel" }, right: { label: "Continue", strong: true, onclick: () => ok() }, closed: () => done(out), body: () => [
      problem ? h("p", { class: "err pad", role: "alert" }, problem) : null,
      h("form", { onsubmit: (e) => { e.preventDefault(); ok(); } },
        section("", [h("div", { class: "row text" }, h("input", { placeholder: hint, "aria-label": hint, autocomplete: "username", autocapitalize: "none", spellcheck: "false", value: v.username, oninput: (e) => { v.username = e.target.value; } })),
          h("div", { class: "row text" }, h("input", { type: "password", placeholder: "Password", "aria-label": "Password", autocomplete: "current-password", oninput: (e) => { v.password = e.target.value; } })),
          h("div", { class: "row" }, h("span", { class: "main" }, "Remember on this phone"), toggle(v.keep, (x) => { v.keep = x; }, "Remember on this phone"))],
          `Your own ${name} login, so it runs under your name. LabHub uses it for this and doesn't store it on the Mac.`), h("input", { type: "submit", hidden: true }))] });
  });
}
/// A request that needs your login there. Resolves to null when you cancel.
export async function withLogin(site, path, body) {
  let l = login(site), problem = "";
  for (;;) {
    if (!l && !(l = await askLogin(site, problem))) return null;
    try { return await api(path, { ...body, member: C.state.me, login: l }); }
    catch (e) { if (!e.needsLogin) throw e; problem = e.message; l = null; delete now[site]; }
  }
}

// ---- getting there ---------------------------------------------------------------------------
/// From the https page to the Mac's: with a code worked out from the group's
/// private data, so no password travels over the lab network.
export async function goLive() {
  const win = window.open("", "_blank");
  try {
    const url = await C.labLink();
    if (win) { win.opener = null; win.location.href = url; } else location.href = url;
  } catch (e) { if (win) win.close(); toast(e.message, true); }
}
export const liveButton = (label = "Open in the Lab") => button(label, goLive, { cls: "fit" });
export const needsLab = (ic, title, text) => empty(ic, title, text, liveButton());
/// Runs `live` in the lab; elsewhere offers the way there.
export const inLab = (what, live) => async () => {
  if (LIVE) return live();
  if (await ask("Open the live version?", `${what} needs the lab network. This opens LabHub on the lab's Mac in a new tab; it works while you're on the lab Wi-Fi or VPN.`, "Open")) goLive();
};
