// Data and rules: the group's private GitHub repository, read and written
// straight from the phone (in the lab: through the lab's Mac), and everything LabHub works out from it. No names
// and no lab data are in this code; they arrive only after the password.

export const DEFAULT_REPO = "tobiwalt/labhub-data";

/// `web/…` files are snapshots a Mac with LabHub can add. Without them the
/// screens that need them say so; nothing else changes.
const FILES = {
  config: "config.json",
  events: "shared/lab_events.json", devices: "shared/lab_devices.json", gas: "shared/gas_duty.json",
  kitchen: "shared/kitchen_duty.json", birthdays: "shared/birthdays.json", jobs: "shared/group_jobs.json",
  seating: "shared/seating.json", guides: "shared/device_guides.json", access: "shared/device_access.json",
  onboarding: "shared/onboarding.json",
  people: "web/people.json", plan: "web/floorplan.json", chemicals: "web/chemicals.json",
  bookings: "web/bookings.json", leaveForm: "web/leave-form.json",
};
/// Served by LabHub on the Mac in the lab, rather than from the internet.
export const LAB = location.protocol === "http:" && location.pathname.startsWith("/group/");
if (LAB) FILES.records = "web/records.json";

export const DEV = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).has("dev");
/// Try the app without the snapshot files: ?dev&bare
const BARE = DEV && new URLSearchParams(location.search).has("bare");

// ---- dates ---------------------------------------------------------------------
// Swift counts seconds from 2001-01-01, JavaScript milliseconds from 1970.
export const REF = 978307200;
export const fromSwift = (t) => new Date((Number(t) + REF) * 1000);
export const toSwift = (d) => d.getTime() / 1000 - REF;
export const swiftNow = () => Date.now() / 1000 - REF;
// randomUUID is missing on pages without https, like the one in the lab.
export const uuid = () => {
  if (crypto.randomUUID) return crypto.randomUUID().toUpperCase();
  const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
  return [...b].map((x, i) => ([4, 6, 8, 10].includes(i) ? "-" : "") + x.toString(16).padStart(2, "0")).join("").toUpperCase();
};
export const fmt = (d, o) => d.toLocaleString("en-GB", o);
export const startOfDay = (d = new Date()) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const sameDay = (a, b) => startOfDay(a).getTime() === startOfDay(b).getTime();
export const daysFromToday = (d) => Math.round((startOfDay(d) - startOfDay()) / 864e5);
export const timeOf = (d) => fmt(d, { hour: "2-digit", minute: "2-digit" });
export const shortDay = (d) => fmt(d, { weekday: "short", day: "numeric", month: "short" }).replace(",", "");
export function relDay(d) {
  const n = daysFromToday(d);
  return n === 0 ? "Today" : n === 1 ? "Tomorrow" : n === -1 ? "Yesterday" : shortDay(d);
}
export function ago(d) {
  const s = (Date.now() - d) / 1000;
  if (s < 90) return "just now";
  if (s < 3600) return Math.round(s / 60) + " min ago";
  if (s < 86400) return Math.round(s / 3600) + (Math.round(s / 3600) === 1 ? " hour ago" : " hours ago");
  const n = -daysFromToday(new Date(d));
  if (n <= 1) return "yesterday";
  if (n < 7) return n + " days ago";
  if (n < 35) { const w = Math.round(n / 7); return w === 1 ? "last week" : w + " weeks ago"; }
  return "on " + fmt(new Date(d), { day: "numeric", month: "short", year: "numeric" });
}
export const isoDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// ---- kept on this phone ----------------------------------------------------------
export const LS = {
  get: (k, d) => { try { const v = localStorage.getItem("lhg." + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set: (k, v) => { try { v == null ? localStorage.removeItem("lhg." + k) : localStorage.setItem("lhg." + k, JSON.stringify(v)); } catch { /* private mode */ } },
};
/// Bigger things: the loaded group files.
export const DB = (() => {
  let open;
  const db = () => open || (open = new Promise((ok, no) => {
    const r = indexedDB.open("labhub-group", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("kv");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  }));
  const run = async (mode, fn) => {
    const d = await db();
    return new Promise((ok, no) => { const q = fn(d.transaction("kv", mode).objectStore("kv")); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
  };
  return {
    get: (k) => run("readonly", (s) => s.get(k)).catch(() => undefined),
    set: (k, v) => run("readwrite", (s) => s.put(v, k)).catch(() => {}),
    clear: () => run("readwrite", (s) => s.clear()).catch(() => {}),
  };
})();

// ---- state -------------------------------------------------------------------------
export const state = {
  token: LS.get("token", ""), repo: LS.get("repo", DEFAULT_REPO), me: LS.get("me", ""), myLab: LS.get("myLab", ""),
  data: {}, sha: {}, fetchedAt: 0, loading: false, error: "", notice: "",
  lab: true,   // whether the Mac reaches the lab servers
};
const listeners = new Set();
export const onChange = (fn) => listeners.add(fn);
/// `rev` goes up whenever the data does, so lists worked out from it are kept until then.
export let rev = 0;
export function changed(data = true) { if (data) { rev++; } listeners.forEach((f) => f()); }
const memos = new Map();
export function memo(key, make) {
  const tag = rev + "|" + state.me, hit = memos.get(key);
  if (hit && hit.tag === tag) return hit.value;
  const value = make();
  memos.set(key, { tag, value });
  return value;
}

export async function loadSaved() {
  LS.set("cache", null);                       // where earlier versions kept it
  const c = !DEV && state.token ? await DB.get("files") : null;
  if (c) { state.data = c.data; state.sha = c.sha; state.fetchedAt = c.at; rev++; }
}
const save = () => DB.set("files", { data: state.data, sha: state.sha, at: state.fetchedAt });

// ---- the group password ----------------------------------------------------------------
// access.json holds the GitHub key encrypted with the password (PBKDF2-SHA256,
// then AES-GCM). The password is never stored or sent; the opened key stays on
// this phone until it is locked or the key is replaced.
export async function unlock(password) {
  let r;
  try { r = await fetch("access.json", { cache: "no-store" }); } catch { throw new Error("No connection. Try again when you're online."); }
  if (r.status === 404) throw new Error("No password has been set up yet. Ask the admin.");
  if (!r.ok) throw new Error("Couldn't load the sign-in data. Try again.");
  const box = await r.json();
  const bytes = (x) => Uint8Array.from(atob(x), (c) => c.charCodeAt(0));
  const raw = await crypto.subtle.importKey("raw", new TextEncoder().encode(password.trim().normalize("NFKC")), "PBKDF2", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: bytes(box.salt), iterations: box.iterations },
    raw, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
  let plain;
  try { plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes(box.iv) }, key, bytes(box.data)); }
  catch { throw new Error("That password isn't right."); }
  const a = JSON.parse(new TextDecoder().decode(plain));
  state.token = a.token; state.repo = a.repo || DEFAULT_REPO; state.notice = "";
  LS.set("token", state.token); LS.set("repo", state.repo);
}
/// Forgets the key and everything loaded with it.
export function lock(message = "") {
  if (LAB && !message) labApi("leave", {}).catch(() => {});
  ["booked", "chemdb"].forEach((s) => LS.set("login." + s, null));
  LS.set("token", null); LS.set("repo", null); DB.clear();
  Object.assign(state, { token: "", repo: DEFAULT_REPO, data: {}, sha: {}, fetchedAt: 0, error: "", notice: message });
  changed();
}

// ---- in the lab --------------------------------------------------------------------------
/// One question to the Mac. With a body it's a POST.
export async function labApi(path, body, method) {
  let r;
  try { r = await fetch("api/" + path, { cache: "no-store", ...(body ? { method: method || "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}) }); }
  catch { throw Object.assign(new Error("The lab's Mac doesn't answer. Check that you're on the lab Wi-Fi."), { status: 0 }); }
  const j = await r.json().catch(() => ({}));
  if (r.ok) return j;
  if (r.status === 401 && j.error === "locked" && path !== "enter" && state.token) lock("Open LabHub from the web app again.");
  throw Object.assign(new Error(j.error || "The lab's Mac couldn't do that."), { status: r.status, needsLogin: !!j.needsLogin });
}
export async function enterLab(code) {
  await labApi("enter", { code: String(code).replace(/\D/g, "") });
  state.token = "lab"; state.notice = ""; LS.set("token", "lab");
}
/// Where the Mac is and the code it takes just now, from the group's private data.
export async function labTicket() {
  let box;
  try { box = JSON.parse(b64decode((await (await github("contents/web/lab.json")).json()).content)); }
  catch (e) { throw new Error(e.status === 404 ? "The live version isn't switched on yet. It's a switch in LabHub on the lab's Mac." : e.status ? "Couldn't read where the lab's Mac is." : "You're offline."); }
  if (!/^http:\/\/[\d.]+:\d+\/group\/$/.test(box.url)) throw new Error("Couldn't read where the lab's Mac is.");
  const k = await crypto.subtle.importKey("raw", Uint8Array.from(atob(box.secret), (c) => c.charCodeAt(0)), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new DataView(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(String(Math.floor(Date.now() / 3e5)))));
  return { url: box.url, code: String(mac.getUint32(0) % 1e8).padStart(8, "0") };
}
export const labLink = async () => { const t = await labTicket(); return `${t.url}#in=${t.code}`; };

// ---- GitHub -------------------------------------------------------------------------------
class GitHubError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const b64encode = (str) => { let bin = ""; const b = new TextEncoder().encode(str); for (let i = 0; i < b.length; i += 0x8000) bin += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(bin); };
const b64decode = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, "")), (c) => c.charCodeAt(0)));
// Written the way the apps write it (pretty, sorted keys), so the history stays readable.
const sorted = (x) => Array.isArray(x) ? x.map(sorted) : x && typeof x === "object" ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, sorted(x[k])])) : x;

async function github(path, { accept = "application/vnd.github+json", ...opts } = {}) {
  const r = await fetch(`https://api.github.com/repos/${state.repo}/${path}`, {
    cache: "no-store", ...opts,
    headers: { Accept: accept, Authorization: "Bearer " + state.token, "X-GitHub-Api-Version": "2022-11-28", ...(opts.body ? { "Content-Type": "application/json" } : {}) },
  });
  if (!r.ok) { let m = ""; try { m = (await r.json()).message || ""; } catch { /* no body */ } throw new GitHubError(r.status, m); }
  return r;
}

const devStore = {};
async function devRead(key) {
  if (devStore[key]) return structuredClone(devStore[key]);
  const r = BARE && FILES[key].startsWith("web/") ? { ok: false } : await fetch("dev-data/" + FILES[key].split("/").pop(), { cache: "no-store" });
  return r.ok ? r.json() : undefined;
}

/// One question says which files changed; only those are loaded.
export async function refresh(quiet) {
  if (state.loading || (!DEV && !state.token)) return;
  state.loading = true; if (quiet !== true) changed(false);
  let news = false;
  try {
    if (DEV) {
      await Promise.all(Object.keys(FILES).map(async (k) => { const v = await devRead(k); if (v === undefined) delete state.data[k]; else state.data[k] = v; }));
      news = true;
    } else if (LAB) {
      const now = await labApi("files"), was = state.lab;
      state.lab = now.lab !== false; if (was !== state.lab) news = true;
      const results = await Promise.allSettled(Object.entries(FILES).map(async ([key, path]) => {
        const tag = now.files[path];
        if (!tag) { if (key in state.data) { delete state.data[key]; delete state.sha[key]; news = true; } return; }
        if (state.sha[key] === tag && key in state.data) return;
        const f = await labApi("file?path=" + encodeURIComponent(path));
        state.data[key] = f.json; state.sha[key] = f.tag; news = true;
      }));
      const bad = results.find((r) => r.status === "rejected");
      if (bad && bad.reason.status !== 404) throw bad.reason;
    } else {
      const tree = await (await github("git/trees/HEAD?recursive=1")).json();
      const shas = Object.fromEntries(tree.tree.map((f) => [f.path, f.sha]));
      const results = await Promise.allSettled(Object.entries(FILES).map(async ([key, path]) => {
        const sha = shas[path];
        if (!sha) { if (key in state.data) { delete state.data[key]; delete state.sha[key]; news = true; } return; }
        if (state.sha[key] === sha && key in state.data) return;
        state.data[key] = await (await github("git/blobs/" + sha, { accept: "application/vnd.github.raw+json" })).json();
        state.sha[key] = sha; news = true;
      }));
      const bad = results.find((r) => r.status === "rejected");
      if (bad) throw bad.reason;
    }
    const recovered = !!state.error;
    state.fetchedAt = Date.now(); state.error = ""; if (recovered) news = true;
    if (!DEV && (news || !LAB)) save();
  } catch (e) {
    // The key was replaced: nothing already loaded stays readable here.
    if (LAB) { state.loading = false; if (!state.token) return; state.error = e.status ? e.message : "The lab's Mac doesn't answer. This is what was loaded last."; return changed(); }
    if (e.status === 401) { state.loading = false; return lock("The password was changed. Enter the new one."); }
    state.error = !navigator.onLine || !e.status ? "You're offline. This is what was loaded last."
      : /rate limit/i.test(e.message) ? "GitHub is busy. Try again in a few minutes." : "The group's data couldn't be read.";
  }
  state.loading = false;
  if (news || quiet !== true) changed(news);
}

/// Read fresh, change, write back; again on a clash with someone else's save.
/// Resolves to "" when saved, else to what went wrong.
export async function update(key, mutate, message) {
  const path = FILES[key];
  for (let attempt = 0; ; attempt++) {
    try {
      let json, sha;
      if (DEV) json = await devRead(key);
      else if (LAB) { try { const f = await labApi("file?path=" + encodeURIComponent(path)); json = f.json; sha = f.tag; } catch (e) { if (e.status !== 404) throw e; } }
      else try { const c = await (await github("contents/" + path)).json(); json = JSON.parse(b64decode(c.content)); sha = c.sha; }
      catch (e) { if (e.status !== 404) throw e; }
      if (json === undefined) json = [];
      const problem = mutate(json);
      if (problem) return problem;
      if (DEV) { devStore[key] = structuredClone(json); console.log("[dev] would write", path, "·", message); }
      else if (LAB) state.sha[key] = (await labApi("file", { path, base: sha || "", json: sorted(json), message: `${message} (web${state.me ? ", " + state.me.split(" ")[0] : ""})` }, "PUT")).tag;
      else {
        const r = await (await github("contents/" + path, { method: "PUT", body: JSON.stringify({
          message: `${message} (web${state.me ? ", " + state.me.split(" ")[0] : ""})`, content: b64encode(JSON.stringify(sorted(json), null, 2) + "\n"), sha }) })).json();
        state.sha[key] = r.content.sha;
      }
      state.data[key] = json;
      if (!DEV) save();
      changed();
      return "";
    } catch (e) {
      if ((e.status === 409 || e.status === 422) && attempt < 3) { await new Promise((ok) => setTimeout(ok, 400 + attempt * 600)); continue; }
      if (LAB) return e.message;
      if (e.status === 401) { lock("The password was changed. Enter the new one."); return "The password was changed."; }
      return e.status === 403 ? "The group's key can only read." : e.status ? "Couldn't save: " + e.message : "You're offline, so nothing was saved.";
    }
  }
}

// ---- names ------------------------------------------------------------------------------------
export const fold = (s) => (s || "").replace(/ı/g, "i").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const key = (s) => fold(s).replace(/ß/g, "ss").replace(/[^\p{L}\p{N}]/gu, "");
const words = (s) => (s || "").split(/[ .]+/).map(key).filter(Boolean);
const config = () => state.data.config || {};
const nicknames = () => config().nicknames || {};

function parts(full) {
  const w = (full || "").trim().split(/\s+/);
  return w[0].length === 1 && w.length >= 3 ? [w[0] + " " + w[1], w.slice(2)] : [w[0], w.slice(1)];
}
export const given = (full) => { const g = parts(full)[0]; return nicknames()[g] || g; };
export const officialGiven = (full) => parts(full)[0];
export const familyName = (full) => parts(full)[1].join(" ");
/// The full name with the first name they go by.
export const shown = (full) => { const g = parts(full)[0], n = nicknames()[g]; return n ? n + full.slice(g.length) : full; };
export const initials = (n) => n.split(/\s+/).slice(0, 2).map((w) => w[0]).join("");
export function samePerson(a, b) {
  const x = words(a), y = words(b);
  if (!x.length || !y.length || x[0] !== y[0]) return false;
  if (x.length < 2 || y.length < 2) return x.length === y.length;
  return x[1].startsWith(y[1]) || y[1].startsWith(x[1]);
}

export const LABS = {
  lab1: { name: "Lab 1", room: "L03.012" }, lab2: { name: "Lab 2", room: "L03.016" },
  lab3: { name: "Lab 3", room: "L03.022" }, bcLab: { name: "BC-Lab", room: "L03.015 + L03.013" },
};
export const labTitle = (id) => `${LABS[id].name} (${LABS[id].room})`;
const labForRooms = (rooms) => rooms.includes("L03.012") ? "lab1" : rooms.includes("L03.016") ? "lab2" : rooms.includes("L03.022") ? "lab3"
  : rooms.includes("L03.015") || rooms.includes("L03.011") ? "bcLab" : "";

/// Everyone in the group: from the member list when it's there, else from the
/// names in the shared lists.
export const members = () => memo("members", () => {
  const c = config();
  if (state.data.people) {
    const { members: list, memberSince = {} } = state.data.people;
    return list.filter((m) => !(c.formerMembers || []).includes(m.name)).map((m) => {
      const rooms = (m.rooms || []).filter((r) => r !== "L03.013" || (c.nightLab || []).includes(m.name));
      return { role: "", discipline: "", ...m, rooms, lab: (c.labOverrides || {})[m.name] || labForRooms(rooms),
        academicTitle: m.academicTitle || (c.academicTitles || {})[m.name],
        joined: monthYear(m.memberSince || (c.memberSince || {})[m.name] || memberSince[m.name]) };
    });
  }
  const names = new Set();
  D.birthdays().forEach((b) => b.memberName && names.add(b.memberName));
  D.kitchenWeeks().forEach((w) => w.slots.forEach((s) => s.memberName && names.add(s.memberName)));
  Object.values(D.seats()).forEach((o) => o.memberName && names.add(o.memberName));
  D.jobsByName().forEach((p) => { if (p.name && ![...names].some((n) => samePerson(n, p.name))) names.add(p.name); });
  return [...names].filter((n) => !(c.formerMembers || []).includes(n)).sort((a, b) => a.localeCompare(b, "de")).map((name) => {
    const rooms = Object.entries(D.seats()).filter(([, o]) => o.memberName === name).map(([id]) => id.split("/")[0]);
    return { name, role: "", discipline: "", rooms, lab: (c.labOverrides || {})[name] || labForRooms(rooms), joined: monthYear((c.memberSince || {})[name]) };
  });
});
function monthYear(t) {
  const y = (t || "").match(/\d{4}/);
  if (!y) return null;
  const m = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ").indexOf(fold(t).slice(0, 3));
  return new Date(Number(y[0]), Math.max(m, 0), 1);
}

/// A name as anyone writes it ("Alex B.", "(Alex)") → the member, if clear.
export function person(written) {
  const t = (written || "").replace(/[()?]/g, "").trim();
  if (!t) return null;
  return memo("person|" + t, () => {
    const all = members();
    const exact = all.find((m) => m.name === t) || all.find((m) => samePerson(m.name, t));
    if (exact) return exact;
    const byShown = all.filter((m) => shown(m.name) === t || given(m.name) === t);
    if (byShown.length === 1) return byShown[0];
    const alias = ((state.data.people || {}).aliases || {})[t];
    if (alias) return all.find((m) => m.name === alias) || null;
    const w = words(t);
    let hits = all.filter((m) => words(m.name)[0] === w[0] || words(given(m.name))[0] === w[0]);
    if (w.length > 1 && hits.length > 1) hits = hits.filter((m) => words(m.name).slice(1).some((x) => x.startsWith(w[1])));
    return hits.length === 1 ? hits[0] : null;
  });
}
/// "Alex B." where two share a first name, else "Alex".
export function shortName(written) {
  const m = person(written);
  if (!m) return written;
  const g = given(m.name);
  return members().some((o) => o !== m && given(o.name) === g) ? `${g} ${(familyName(m.name)[0] || "")}.` : g;
}
export const isMe = (written) => { const m = state.me && person(written); return !!m && m.name === state.me; };
export const me = () => (state.me ? members().find((m) => m.name === state.me) || null : null);
export const myLab = () => state.myLab || (me() || {}).lab || "";

// ---- shared lists ---------------------------------------------------------------------------------
export const D = {
  // Department talks imported on two phones at once can appear twice: shown once.
  events: () => memo("events", () => {
    const seen = new Set();
    return (state.data.events || []).filter((e) => !e.sourceID || (!seen.has(e.sourceID) && seen.add(e.sourceID)))
      .map((e) => ({ ...e, presenters: e.presenters || [], when: fromSwift(e.date) })).sort((a, b) => a.when - b.when);
  }),
  devices: () => state.data.devices || [],
  kitchenWeeks: () => memo("kitchen", () => ((state.data.kitchen || {}).weeks || [])
    .map((w) => { const start = fromSwift(w.start); return { slots: w.slots || [], start, end: addDays(start, 4) }; }).sort((a, b) => a.start - b.start)),
  birthdays: () => (state.data.birthdays || {}).birthdays || [],
  jobsByJob: () => (state.data.jobs || {}).byJob || [],
  jobsByName: () => (state.data.jobs || {}).byName || [],
  seats: () => (state.data.seating || {}).occupants || {},
  guides: () => state.data.guides || [],
  access: () => state.data.access || [],
};

export const upcomingKitchen = () => D.kitchenWeeks().filter((w) => w.end >= startOfDay());
export const kitchenHas = (w, name) => w.slots.some((s) => s.memberName === name);
export const weekRange = (w) => {
  const mon = (d) => fmt(d, { month: "short" });
  return w.start.getMonth() === w.end.getMonth() ? `${w.start.getDate()}–${w.end.getDate()} ${mon(w.end)}` : `${w.start.getDate()} ${mon(w.start)} – ${w.end.getDate()} ${mon(w.end)}`;
};
export const birthdayOf = (name) => D.birthdays().find((b) => b.memberName === name);
export function upcomingBirthdays(days) {
  const today = startOfDay();
  return D.birthdays().map((b) => {
    let d = new Date(today.getFullYear(), b.month - 1, b.day);
    if (d < today) d = new Date(today.getFullYear() + 1, b.month - 1, b.day);
    return { ...b, next: d };
  }).filter((b) => daysFromToday(b.next) <= days).sort((a, b) => a.next - b.next);
}

// Gas: each lab has a supply for a whole calendar month, in a fixed order.
export const SUPPLIES = {
  argon: { name: "Argon", rota: ["lab3", "lab2", "lab1"], icon: "argon", tint: "purple" },
  liquidNitrogen: { name: "Liquid Nitrogen", rota: ["lab1", "lab2", "lab3", "bcLab"], icon: "snow", tint: "cyan" },
};
export const monthIndex = (d = new Date()) => d.getFullYear() * 12 + d.getMonth();
export function gasLab(supply, m = monthIndex()) {
  const rota = SUPPLIES[supply].rota;
  const r = ((state.data.gas || {}).rotations || {})[supply] || { index: 0, anchorMonth: 2026 * 12 + 8 };
  return rota[(((r.index + m - r.anchorMonth) % rota.length) + rota.length) % rota.length];
}
export const openReport = (supply) => ((state.data.gas || {}).reports || []).filter((r) => !r.resolved && r.supply === supply).sort((a, b) => b.reportedAt - a.reportedAt)[0];

// ---- jobs and devices ----------------------------------------------------------------------------------
const SYNONYMS = [["CO Autoclave", "CO Reactor"], ["HPLC waste", "HPLC room waste"], ["Zuckertheke", "Candybar"], ["Homepage", "Website"],
  ["Emergency/Eye Showers", "Emergency Showers"], ["Deliveries", "Post", "Bestellungen"], ["K&A Synthi", "Synthis"], ["Triple Quad", "QQQ"],
  ["Lyophyllen", "Lyophylles"], ["Instagram, X account, LinkedIn", "Social Network"]];
const canonicalJob = (j) => { const g = SYNONYMS.find((s) => s.some((x) => key(x) === key(j))); return g ? g[0] : j; };
const sameJob = (a, b) => { const x = key(canonicalJob(a)), y = key(canonicalJob(b)); return Math.min(x.length, y.length) < 3 ? x === y : x === y || x.includes(y) || y.includes(x); };
export const jobsOf = (name) => memo("jobs|" + name, () => {
  const out = [];
  const add = (raw) => {
    const j = canonicalJob(raw.trim());
    if (!j) return;
    const i = out.findIndex((o) => sameJob(o, j));
    if (i < 0) out.push(j); else if (key(j).length > key(out[i]).length) out[i] = j;
  };
  D.jobsByJob().forEach((job) => { if ((job.people || []).some((p) => ((person(p) || {}).name || p) === name)) add(job.title); });
  const holder = D.jobsByName().find((p) => samePerson(p.name, name));
  if (holder) holder.jobs.flatMap((j) => j.split(/[,;]/)).forEach(add);
  return out;
});

/// Which group jobs look after a device: [jobs, words in someone's own list, fallback].
function jobRule(device) {
  const n = key(device), s = (p) => n.startsWith(p);
  if (s("hplc")) return [["hplc"], [], []];
  if (s("puriflash")) return [["flashchromatography", "puriflash"], ["flashchrom"], []];
  if (s("triplequad")) return [["triplequad"], ["qqq", "triplequad"], []];
  if (s("msq")) return [["msq"], ["msq"], []];
  if (s("qexactive")) return [["qexactive"], ["qex"], []];
  if (s("orbitrap")) return [["orbitrap"], ["orbitrap"], []];
  if (s("maldi")) return [["maldi"], ["maldi"], []];
  if (s("nmr")) return [["nmr"], [], []];
  if (s("speedvac")) return [["speedvacs", "speedvac"], [], []];
  if (s("lyo")) return [["lyos", "lyophyllen", "lyophylles", "lyophilisator"], [], []];
  if (s("uvvis")) return [["uvvis"], [], []];
  if (s("abi")) return [["synthiabi"], ["abisynthi"], ["synthis"]];
  if (s("kasynthi")) return [["synthika"], ["kasynthi"], ["synthis"]];
  return null;
}
export const responsibleFor = (device) => memo("resp|" + device.name, () => {
  const rule = jobRule(device.name), out = [];
  if (!rule) return out;
  const add = (n) => { const r = (person(n) || {}).name || n; if (!out.some((o) => key(o) === key(r))) out.push(r); };
  const no = Number((key(device.name).match(/^hplc(\d+)/) || [])[1]);
  D.jobsByJob().forEach((j) => {
    const nums = key(j.title).startsWith("hplc") && no ? (j.title.match(/\d+/g) || []).map(Number) : [];
    if (rule[0].includes(key(j.title)) || (nums.length && no >= nums[0] && no <= (nums[1] || nums[0]))) (j.people || []).forEach(add);
  });
  D.jobsByName().forEach((h) => { if (h.jobs.flatMap((j) => j.split(/[,;]/)).map(key).some((p) => rule[1].some((k) => p.includes(k)))) add(h.name); });
  if (!out.length) D.jobsByJob().forEach((j) => { if (rule[2].includes(key(j.title))) (j.people || []).forEach(add); });
  return out;
});
export const deviceKey = (d) => d.code || fold(d.name).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
/// Who asked to be trained on this device and hasn't been answered.
export function trainingAsked(d) {
  const last = new Map(); D.access().filter((a) => a.deviceKey === deviceKey(d)).forEach((a) => last.set(a.memberName, a));
  return [...last.values()].filter((a) => a.status === "requested");
}
export const guideFor = (d) => D.guides().find((g) => g.deviceKey === deviceKey(d));
export const roomIDs = (text) => [...(text || "").matchAll(/\bL\s*0?3\s*\.\s*0*(\d{1,3})\b/gi)].map((m) => "L03." + m[1].padStart(3, "0"));

// ---- bookings (a snapshot of Booked) ----------------------------------------------------------------------
export const bookings = () => memo("bookings", () => {
  const b = state.data.bookings;
  if (!b) return null;
  const ms = (min) => (min * 60 + REF) * 1000;
  const byLabel = new Map();
  const owner = (label) => {
    if (!byLabel.has(label)) byLabel.set(label, (members().find((m) => key(m.name) === key(label)) || person(label) || {}).name || "");
    return byLabel.get(label);
  };
  const list = b.rows.map(([m, p, start, mins, ref]) => ({ ref, machine: b.machines[m], label: b.people[p], who: owner(b.people[p]), start: ms(start), end: ms(start + mins) }));
  const trained = {};
  list.forEach((x) => { if (x.who) (trained[x.machine] = trained[x.machine] || new Set()).add(x.who); });
  return { list, trained, machines: b.machines, refs: b.refs || {}, asOf: b.asOf ? fromSwift(b.asOf) : null };
});
export function category(machine) {
  const k = key(machine);
  if (/hplc\d/.test(k)) return "HPLC";
  if (["pcr", "franzi", "melli", "cycler"].some((x) => k.includes(x))) return "PCR Cyclers";
  if (k.includes("synthi") || k.startsWith("abi")) return "DNA Synthesizers";
  if (k.startsWith("speedvac")) return "SpeedVacs";
  if (k.includes("puriflash")) return "PuriFlash";
  if (k.startsWith("akta")) return "Äkta";
  if (k.startsWith("innova") || k.includes("shaker")) return "Shakers";
  if (k.startsWith("cleanbench")) return "Clean Bench";
  return machine;
}
/// The machine in Booked that is this device: "Meriadoc (HPLC1)" for "HPLC 1 (Meriadoc)".
export const machineFor = (device) => memo("machine|" + device.name, () => {
  const b = bookings();
  if (!b) return "";
  const keys = (n) => [n, n.split("(")[0], (n.match(/\(([^)]*)\)/) || [])[1]].map(key).filter((k) => k.length >= 3);
  const bits = (n) => n.split(/[()/\- ]+/).map(key).filter(Boolean);
  const mine = keys(device.name), w = bits(device.name);
  return b.machines.find((m) => keys(m).some((k) => mine.includes(k)))
    || b.machines.find((m) => { const o = bits(m); return o.length && (w.every((x) => o.includes(x)) || o.every((x) => w.includes(x))); }) || "";
});

// ---- ranks --------------------------------------------------------------------------------------------------
const TRACKS = {
  enlisted: [[0, 2, 5, 9], ["Recruit", "Private", "Private First Class", "Corporal"]],
  nco: [[0, 12, 24, 36, 48], ["Sergeant", "Staff Sergeant", "Sergeant First Class", "Master Sergeant", "Sergeant Major"]],
  officer: [[0, 12, 24, 48, 72], ["Lieutenant", "Captain", "Major", "Lieutenant Colonel", "Colonel"]],
  chief: [[0, 24, 60, 120, 240], ["Chief", "Senior Chief", "Master Chief", "Command Master Chief", "Fleet Master Chief"]],
  general: [[0, 0], ["Lieutenant General", "General"]],
};
const MOTTO = {
  enlisted: ["Starting Material", "Reagent", "Intermediate", "Crude Product"], enlistedBio: ["Buffer", "Primer", "Template", "Amplicon"],
  nco: ["Purified", "Characterised", "Crystallised", "Scaled Up", "Thesis Submitted"], ncoBio: ["Nucleobase", "Nucleoside", "Nucleotide", "Oligonucleotide", "Double Helix"],
  officer: ["Published", "Cited", "Major Groove", "Highly Cited", "Named Reaction"], chief: ["Calibrated", "Validated", "Certified", "Indispensable", "Load-Bearing Wall"],
  general: ["Second in Command", "Principal Investigator"],
};
export function rankOf(m) {
  if (!m || !m.role) return null;
  const r = m.role.toLowerCase(), boss = /^Prof/.test(m.academicTitle || ""), deputy = (config().secondInCommand || []).includes(m.name);
  const track = boss || deputy ? "general" : r.includes("permanent") ? "chief" : r.includes("postdoc") || r.includes("visiting") || r.includes("guest") ? "officer"
    : r.includes("ph.d") || r.includes("phd") ? "nco" : "enlisted";
  const now = new Date(), j = m.joined;
  const months = j ? Math.max(0, monthIndex(now) - monthIndex(j)) : null;
  const [starts, titles] = TRACKS[track];
  const level = track === "general" ? (boss ? 1 : 0) : Math.max(0, starts.filter((s) => (months || 0) >= s).length - 1);
  const bio = /bio|molecular/i.test(m.discipline) && MOTTO[track + "Bio"] ? "Bio" : "";
  const next = track !== "general" && level + 1 < titles.length ? { title: titles[level + 1], at: starts[level + 1] } : null;
  return { track, level, title: titles[level], motto: MOTTO[track + bio][level], months, next,
    progress: next && months != null ? Math.min(1, (months - starts[level]) / (next.at - starts[level])) : 1,
    nextDate: next && j ? new Date(j.getFullYear(), j.getMonth() + next.at, 1) : null };
}
