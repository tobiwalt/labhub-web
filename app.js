// ============================================================
// LabHub for the group — a phone web app
// ============================================================
// A static page: no server of its own. Everything shown comes from the
// group's private GitHub repository (the same `shared/` files the LabHub
// apps sync), read and written straight from the phone through GitHub's API
// with an access key. That key is published only encrypted with the group's
// password (access.json), so without the password this page can read nothing.
// Services that only answer on
// the Uni network (wiki, Booked, ChemDB) are links: an https page can't read
// an http address, but a phone on the Uni network can open it.
// ============================================================
(() => {
  "use strict";

  const DEFAULT_REPO = "tobiwalt/labhub-data";
  const FILES = {
    events: "shared/lab_events.json",
    devices: "shared/lab_devices.json",
    gas: "shared/gas_duty.json",
    kitchen: "shared/kitchen_duty.json",
    birthdays: "shared/birthdays.json",
    jobs: "shared/group_jobs.json",
    seating: "shared/seating.json",
    guides: "shared/device_guides.json",
    onboarding: "shared/onboarding.json",
  };
  const LINKS = [
    { title: "Machine booking", sub: "Booked", url: "http://192.168.0.6/booked/Web/", icon: "booking", color: "var(--indigo)", uni: true },
    { title: "Wiki", sub: "Group wiki", url: "http://192.168.0.6/mediawiki/index.php/Main_Page", icon: "wiki", color: "var(--teal)", uni: true },
    { title: "ChemDB", sub: "Chemicals", url: "http://192.168.0.6:8080/chemdb/faces/login.jsp", icon: "flask", color: "var(--green)", uni: true },
    { title: "Chemabs", sub: "Analytics orders", url: "https://cicum200.cup.uni-muenchen.de/chemabs/index.php", icon: "analytics", color: "var(--orange)" },
    { title: "CUP Intranet", sub: "Department", url: "https://cicum200.cup.uni-muenchen.de/intranet/", icon: "building", color: "var(--gray)" },
    { title: "carellgroup.de", sub: "Group website", url: "https://www.carellgroup.de/", icon: "globe", color: "var(--blue)" },
  ];

  // ---- helpers ------------------------------------------------------------------------
  const $ = (id) => document.getElementById(id);
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "style" && typeof v === "object") Object.assign(el.style, v);
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else if (v === true) el.setAttribute(k, "");
      else el.setAttribute(k, v);
    }
    add(el, kids);
    return el;
  }
  function add(el, kids) {
    for (const k of kids.flat(Infinity)) {
      if (k == null || k === false) continue;
      el.append(k instanceof Node ? k : document.createTextNode(String(k)));
    }
  }
  const put = (el, ...kids) => { el.replaceChildren(); add(el, kids); };

  const ICONS = {
    home: "M4 11l8-6.5 8 6.5M6 9.5V20h12V9.5M10 20v-5h4v5",
    calendar: "M4 6.5h16v13H4zM4 10.5h16M8 4v4M16 4v4",
    booking: "M4 6.5h16v13H4zM4 10.5h16M8 4v4M16 4v4M12 13v5M9.5 15.5h5",
    devices: "M14.5 6.5a4 4 0 0 0-5.3 5.3L4 17l3 3 5.2-5.2a4 4 0 0 0 5.3-5.3l-2.5 2.5-2.5-.5-.5-2.5z",
    duty: "M9 4.5h6v3H9zM7 6H5.5v14h13V6H17M8.5 12l2 2 4-4.5M8.5 17h7",
    people: "M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM16.5 11a2.5 2.5 0 1 0 0-5M3 19.5c.5-3 2.5-5 5-5s4.5 2 5 5M15 14.6c2.6-.3 4.6 1.6 5 4.9",
    person: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20c.8-3.6 3.8-6 7.5-6s6.7 2.4 7.5 6",
    wiki: "M5 5.5a2 2 0 0 1 2-2h11v15H7a2 2 0 0 0-2 2zM5 20.5a2 2 0 0 1 2-2h11",
    flask: "M9.5 3.5h5M10 3.5v6L5 18.5a1.5 1.5 0 0 0 1.3 2h11.4a1.5 1.5 0 0 0 1.3-2l-5-9v-6",
    analytics: "M4 19.5h16M6 19.5c1.5 0 2-11 3.5-11S11 19.5 12.5 19.5M14 19.5c1 0 1.5-6 2.5-6s1.5 6 2.5 6",
    building: "M5 20V4.5h9V20M14 9h5v11M8 8h3M8 11.5h3M8 15h3M3.5 20h17",
    globe: "M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM3.5 12h17M12 3.5c2.5 2.6 3.5 5.4 3.5 8.5s-1 5.9-3.5 8.5c-2.5-2.6-3.5-5.4-3.5-8.5s1-5.9 3.5-8.5z",
    refresh: "M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4.5v4h-4",
    search: "M10.5 17.5a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM15.5 15.5l5 5",
    x: "M6 6l12 12M18 6L6 18",
    plus: "M12 5v14M5 12h14",
    right: "M9.5 6l6 6-6 6",
    ext: "M14 4.5h5.5V10M19.5 4.5L11 13M18 14v5.5H4.5V6H10",
    cup: "M5 8.5h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h1.5a2.5 2.5 0 0 1 0 5H16M8 3.5v2M11 3.5v2",
    gas: "M9 21h6M10 3.5h4v3h-4zM8.5 6.5h7v14.5h-7z",
    snow: "M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5",
    cake: "M4 20h16v-7H4zM4 15.5c2 1.5 4 1.5 6 0 2 1.5 4 1.5 6 0 1.4 1 2.7 1.3 4 .8M12 13V9M12 6.5V5",
    alert: "M12 3.5l9 16H3zM12 10v4M12 17h.01",
    check: "M5 12.5l4.5 4.5L19 7.5",
    seat: "M7 4.5v8h10M7 12.5V20M17 12.5V20M5 9h2M17 4.5v8",
    job: "M4 8h16v11H4zM9 8V5.5h6V8M4 13h16",
    pin: "M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
    gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3.9a7 7 0 0 0-2-1.2L14.2 3h-4l-.4 2.6a7 7 0 0 0-2 1.2l-2.4-.9-2 3.4 2 1.5a7 7 0 0 0 0 2.4l-2 1.5 2 3.4 2.4-.9a7 7 0 0 0 2 1.2l.4 2.6h4l.4-2.6a7 7 0 0 0 2-1.2l2.3.9 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z",
    info: "M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM12 11v5.5M12 7.5h.01",
  };
  const icon = (name, cls) => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("class", "i" + (cls ? " " + cls : ""));
    const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    p.setAttribute("d", ICONS[name] || ICONS.info);
    svg.append(p);
    return svg;
  };

  function toast(msg, bad) {
    const t = h("div", { class: "toast" + (bad ? " bad" : "") }, msg);
    $("toasts").append(t);
    setTimeout(() => t.remove(), bad ? 5000 : 2800);
  }

  // Swift's dates count seconds from 2001-01-01; JavaScript's milliseconds from 1970.
  const REF = 978307200;
  const fromSwift = (t) => new Date((Number(t) + REF) * 1000);
  const swiftNow = () => Date.now() / 1000 - REF;
  const toSwift = (d) => d.getTime() / 1000 - REF;
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() :
    "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
      const r = Math.random() * 16 | 0; return (c === "x" ? r : (r & 3 | 8)).toString(16);
    })).toUpperCase();

  const LOCALE = "en-GB";
  const fmt = (d, o) => d.toLocaleString(LOCALE, o);
  const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const sameDay = (a, b) => startOfDay(a).getTime() === startOfDay(b).getTime();
  function dayLabel(d) {
    const today = startOfDay(new Date());
    const diff = Math.round((startOfDay(d) - today) / 864e5);
    if (diff === 0) return "Today";
    if (diff === 1) return "Tomorrow";
    if (diff === -1) return "Yesterday";
    if (diff > 1 && diff < 7) return fmt(d, { weekday: "long" });
    return fmt(d, { weekday: "short", day: "numeric", month: "short" });
  }
  const timeOf = (d) => fmt(d, { hour: "2-digit", minute: "2-digit" });
  function ago(d) {
    const s = (Date.now() - d) / 1000;
    if (s < 90) return "just now";
    if (s < 3600) return Math.round(s / 60) + " min ago";
    if (s < 86400) return Math.round(s / 3600) + " h ago";
    if (s < 7 * 86400) return Math.round(s / 86400) + " d ago";
    return fmt(d, { day: "numeric", month: "short" });
  }
  const firstName = (n) => (n || "").trim().split(/\s+/)[0] || "";
  const fold = (s) => (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

  // ---- settings kept on this phone ---------------------------------------------------------
  const LS = {
    get: (k, d) => { try { const v = localStorage.getItem("lhg." + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set: (k, v) => { try { v == null ? localStorage.removeItem("lhg." + k) : localStorage.setItem("lhg." + k, JSON.stringify(v)); } catch {} },
  };

  // ---- the group password ----------------------------------------------------------------------
  // access.json holds the GitHub key encrypted with the password (PBKDF2-SHA256,
  // then AES-GCM). The password is never stored or sent; the opened key stays on
  // this phone until it signs out or the key is replaced.
  async function unlock(password) {
    let r;
    try { r = await fetch("access.json", { cache: "no-store" }); } catch { throw new Error("No connection. Try again when you're online."); }
    if (r.status === 404) throw new Error("No password has been set up yet. Ask Tobias.");
    if (!r.ok) throw new Error("Couldn't load the sign-in data. Try again.");
    const box = await r.json();
    const bytes = (x) => Uint8Array.from(atob(x), (c) => c.charCodeAt(0));
    const raw = await crypto.subtle.importKey("raw", new TextEncoder().encode(password.trim().normalize("NFKC")), "PBKDF2", false, ["deriveKey"]);
    const key = await crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: bytes(box.salt), iterations: box.iterations },
      raw, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    let plain;
    try { plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes(box.iv) }, key, bytes(box.data)); }
    catch { throw new Error("That password isn't right."); }
    return JSON.parse(new TextDecoder().decode(plain));
  }

  /// Forgets the key and everything loaded with it.
  function lock(message) {
    ["token", "repo", "cache"].forEach((k) => LS.set(k, null));
    Object.assign(state, { token: "", repo: DEFAULT_REPO, data: {}, meta: {}, fetchedAt: 0, error: message || "" });
    const sh = $("sheet"); sh.hidden = true; sh.replaceChildren(); document.body.style.overflow = "";
  }

  const DEV = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).has("dev");

  // ---- data: GitHub ----------------------------------------------------------------------------
  const cached = LS.get("cache", null);
  const state = {
    token: LS.get("token", ""),
    repo: LS.get("repo", DEFAULT_REPO),
    me: LS.get("me", ""),
    myLab: LS.get("myLab", ""),
    data: (cached && cached.data) || {},
    meta: (cached && cached.meta) || {},      // per file: { sha, etag }
    fetchedAt: (cached && cached.at) || 0,
    loading: false,
    error: "",
    tab: LS.get("tab", "today"),
    ui: {},                                    // per-page view state
  };
  const saveCache = () => LS.set("cache", { data: state.data, meta: state.meta, at: state.fetchedAt });

  class GitHubError extends Error { constructor(status, msg) { super(msg); this.status = status; } }

  const b64decode = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, "")), (c) => c.charCodeAt(0)));
  function b64encode(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  }
  // Written the way the apps write it (pretty, sorted keys), so the history stays readable.
  function sortedJSON(v) {
    const sort = (x) => Array.isArray(x) ? x.map(sort)
      : (x && typeof x === "object") ? Object.keys(x).sort().reduce((o, k) => (o[k] = sort(x[k]), o), {}) : x;
    return JSON.stringify(sort(v), null, 2);
  }

  const api = {
    async get(key, useEtag) {
      const path = FILES[key];
      if (DEV) {
        const mem = devStore[key];
        if (mem) return { json: structuredClone(mem.json), sha: mem.sha };
        const r = await fetch("dev-data/" + path.split("/").pop(), { cache: "no-store" });
        if (!r.ok) throw new GitHubError(r.status, "missing " + path);
        return { json: await r.json(), sha: "dev" };
      }
      const headers = { Accept: "application/vnd.github+json", Authorization: "Bearer " + state.token, "X-GitHub-Api-Version": "2022-11-28" };
      const etag = useEtag && state.meta[key] && state.meta[key].etag;
      if (etag) headers["If-None-Match"] = etag;
      const r = await fetch(`https://api.github.com/repos/${state.repo}/contents/${path}`, { headers, cache: "no-store" });
      if (r.status === 304) return null;
      if (!r.ok) {
        let m = ""; try { m = (await r.json()).message || ""; } catch {}
        throw new GitHubError(r.status, m);
      }
      const body = await r.json();
      return { json: JSON.parse(b64decode(body.content || "")), sha: body.sha, etag: r.headers.get("ETag") };
    },
    async put(key, json, sha, message) {
      const path = FILES[key];
      if (DEV) {
        devStore[key] = { json: structuredClone(json), sha: "dev" + Date.now() };
        console.log("[dev] would write", path, message, json);
        return devStore[key].sha;
      }
      const r = await fetch(`https://api.github.com/repos/${state.repo}/contents/${path}`, {
        method: "PUT",
        headers: { Accept: "application/vnd.github+json", Authorization: "Bearer " + state.token, "X-GitHub-Api-Version": "2022-11-28", "Content-Type": "application/json" },
        body: JSON.stringify({ message, content: b64encode(sortedJSON(json) + "\n"), sha }),
      });
      if (r.status === 409 || r.status === 422) throw new GitHubError(409, "conflict");
      if (!r.ok) { let m = ""; try { m = (await r.json()).message || ""; } catch {} throw new GitHubError(r.status, m); }
      return ((await r.json()).content || {}).sha;
    },
  };
  const devStore = {};

  async function refresh(quiet) {
    if (state.loading) return;
    state.loading = true; state.error = "";
    renderTop();
    const results = await Promise.allSettled(Object.keys(FILES).map(async (key) => {
      const res = await api.get(key, true);
      if (res) { state.data[key] = res.json; state.meta[key] = { sha: res.sha, etag: res.etag }; }
    }));
    state.loading = false;
    const failed = results.filter((r) => r.status === "rejected").map((r) => r.reason);
    const auth = failed.find((e) => e && (e.status === 401 || e.status === 403));
    if (auth && auth.status === 401) {
      // The key was replaced: nothing already loaded stays readable here.
      lock("The password was changed. Enter the new one.");
      render();
      return;
    }
    if (auth) {
      state.error = (/rate limit/i.test(auth.message) ? "GitHub is busy (too many requests). Try again in a few minutes." : "This access key can't read the group's data.");
    } else if (failed.length === Object.keys(FILES).length) {
      state.error = navigator.onLine ? "Couldn't reach GitHub." : "You're offline — showing what was loaded last.";
    }
    if (failed.length < Object.keys(FILES).length) state.fetchedAt = Date.now();
    saveCache();
    render();
    if (state.error && !quiet) toast(state.error, true);
  }

  /// Read fresh, change, write back — again on a clash with someone else's save.
  async function update(key, mutate, message) {
    if (!DEV && !state.token) return false;
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        const res = await api.get(key, false);
        const json = res.json;
        if (mutate(json) === false) return false;
        const sha = await api.put(key, json, res.sha, message + " (web" + (state.me ? ", " + firstName(state.me) : "") + ")");
        state.data[key] = json;
        state.meta[key] = { sha, etag: null };
        saveCache();
        render();
        return true;
      } catch (e) {
        if (e.status === 409 && attempt < 3) { await new Promise((r) => setTimeout(r, 400 + attempt * 600)); continue; }
        toast(e.status === 403 ? "This access key can only read. Ask for one that can save." :
          e.status === 401 ? "The password was changed. Sign in again." : "Couldn't save: " + (e.message || "network error"), true);
        return false;
      }
    }
    return false;
  }

  // ---- derived group data ------------------------------------------------------------------------
  const D = {
    // Department events imported on two phones at once can appear twice
    // (same source, different id): shown once.
    events: () => {
      const seen = new Set();
      return (Array.isArray(state.data.events) ? state.data.events : []).filter((e) => {
        if (!e.sourceID) return true;
        if (seen.has(e.sourceID)) return false;
        seen.add(e.sourceID); return true;
      }).map((e) => ({ ...e, when: fromSwift(e.date) })).sort((a, b) => a.when - b.when);
    },
    devices: () => (Array.isArray(state.data.devices) ? state.data.devices : []),
    kitchenWeeks: () => ((state.data.kitchen && state.data.kitchen.weeks) || []).map((w) => ({ ...w, startD: fromSwift(w.start) }))
      .sort((a, b) => a.startD - b.startD),
    birthdays: () => (state.data.birthdays && state.data.birthdays.birthdays) || [],
    jobsByName: () => (state.data.jobs && state.data.jobs.byName) || [],
    jobsByJob: () => (state.data.jobs && state.data.jobs.byJob) || [],
    seats: () => (state.data.seating && state.data.seating.occupants) || {},
    guides: () => (Array.isArray(state.data.guides) ? state.data.guides : []),
    onboarding: () => (state.data.onboarding && state.data.onboarding.items) || [],
  };

  /// Everyone the shared files know by full name.
  function members() {
    const s = new Set();
    D.jobsByName().forEach((p) => p.name && s.add(p.name));
    D.birthdays().forEach((b) => b.memberName && s.add(b.memberName));
    D.kitchenWeeks().forEach((w) => (w.slots || []).forEach((x) => x.memberName && s.add(x.memberName)));
    Object.values(D.seats()).forEach((o) => o && o.memberName && s.add(o.memberName));
    return [...s].sort((a, b) => a.localeCompare(b, "de"));
  }

  const isMe = (name) => !!state.me && !!name && fold(name) === fold(state.me);

  // Kitchen weeks run Monday to Friday.
  const weekEnd = (w) => addDays(w.startD, 4);
  const weekRange = (w) => {
    const a = w.startD, b = weekEnd(w);
    return a.getMonth() === b.getMonth()
      ? `${a.getDate()}–${b.getDate()} ${fmt(a, { month: "short" })}`
      : `${fmt(a, { day: "numeric", month: "short" })} – ${fmt(b, { day: "numeric", month: "short" })}`;
  };
  const weekIsCurrent = (w) => { const t = startOfDay(new Date()); return t >= w.startD && t <= addDays(w.startD, 6); };
  const kitchenMine = (w) => (w.slots || []).some((s) => isMe(s.memberName));

  // Gas duty: each lab has a supply for a whole calendar month, in a fixed order.
  const LABS = {
    lab1: { name: "Lab 1", room: "L03.012" }, lab2: { name: "Lab 2", room: "L03.016" },
    lab3: { name: "Lab 3", room: "L03.022" }, bcLab: { name: "BC-Lab", room: "L03.015 + L03.013" },
  };
  const SUPPLIES = {
    argon: { name: "Argon", rota: ["lab3", "lab2", "lab1"], icon: "gas", color: "var(--purple)" },
    liquidNitrogen: { name: "Liquid nitrogen", rota: ["lab1", "lab2", "lab3", "bcLab"], icon: "snow", color: "var(--cyan)" },
  };
  const monthIndex = (d) => d.getFullYear() * 12 + d.getMonth();
  function gasLab(supply, m) {
    const rota = SUPPLIES[supply].rota;
    const r = ((state.data.gas && state.data.gas.rotations) || {})[supply] || { index: 0, anchorMonth: 2026 * 12 + 8 };
    const i = (((r.index + (m - r.anchorMonth)) % rota.length) + rota.length) % rota.length;
    return rota[i];
  }
  const openReport = (supply) => (((state.data.gas && state.data.gas.reports) || []).filter((r) => !r.resolved && r.supply === supply)
    .sort((a, b) => b.reportedAt - a.reportedAt))[0];

  /// The lab this person works in: chosen here, else from their desk.
  function myLab() {
    if (state.myLab) return state.myLab;
    for (const [key, o] of Object.entries(D.seats())) {
      if (o && isMe(o.memberName)) {
        const room = key.split("/")[0];
        for (const [id, l] of Object.entries(LABS)) if (l.room.includes(room)) return id;
      }
    }
    return "";
  }

  // Devices ↔ the wiki's group jobs ("HPLC 1–4", "Speed-Vacs", "Synthi K&A"…).
  const compact = (s) => fold(s).replace(/[^a-z0-9]/g, "");
  const tokens = (s) => fold(s).replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean);
  const sing = (s) => (s.length > 4 && s.endsWith("s") ? s.slice(0, -1) : s);
  function jobMatchesDevice(title, device) {
    const range = title.match(/(\d+)\s*[–-]\s*(\d+)/);
    const dt = tokens(device), jt = tokens(title);
    if (range) {
      const n = Number((device.match(/\d+/) || [])[0]);
      return dt[0] === jt[0] && n >= Number(range[1]) && n <= Number(range[2]);
    }
    const key = sing(compact(title)), dc = compact(device);
    if (key.length >= 3 && dc.startsWith(key)) return true;
    if (key.length >= 6 && dc.includes(key)) return true;
    if (jt.length > 1 && jt.every((t) => dt.includes(t))) return true;
    if (dt[0] && dt[0].length >= 3 && jt.includes(dt[0])) return true;
    return false;
  }
  const responsibleFor = (device) => [...new Set(D.jobsByJob().filter((j) => jobMatchesDevice(j.title, device.name)).flatMap((j) => j.people || []))];

  const slug = (name) => fold(name).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  const guideFor = (device) => D.guides().find((g) => g.deviceKey === (device.code || slug(device.name)));

  const STATUS = {
    operational: { name: "Operational", color: "green", icon: "check" },
    issue: { name: "Issue", color: "orange", icon: "alert" },
    down: { name: "Down", color: "red", icon: "x" },
    maintenance: { name: "Maintenance", color: "blue", icon: "devices" },
  };
  const CATEGORIES = {
    chromatography: "Chromatography", massSpec: "Mass Spec", spectroscopy: "Spectroscopy", coldStorage: "Cold Storage",
    cellCulture: "Cell Culture", molecularBiology: "Molecular Biology", synthesis: "Synthesis", samplePrep: "Sample Prep", general: "General",
  };
  const EVENT_KINDS = {
    synthesisSeminar: { name: "Synthesis Seminar", color: "var(--teal)", icon: "flask" },
    groupSeminar: { name: "Group Seminar", color: "var(--indigo)", icon: "people" },
    talk: { name: "Talk / Guest", color: "var(--orange)", icon: "info" },
    deadline: { name: "Deadline", color: "var(--red)", icon: "alert" },
    social: { name: "Social", color: "var(--green)", icon: "cup" },
    party: { name: "Party", color: "var(--pink)", icon: "cake" },
  };

  function upcomingBirthdays(days) {
    const today = startOfDay(new Date());
    return D.birthdays().map((b) => {
      let d = new Date(today.getFullYear(), b.month - 1, b.day);
      if (d < today) d = new Date(today.getFullYear() + 1, b.month - 1, b.day);
      return { ...b, next: d };
    }).filter((b) => (b.next - today) / 864e5 <= days).sort((a, b) => a.next - b.next);
  }

  // ---- shell -----------------------------------------------------------------------------------------
  const TABS = [
    { id: "today", name: "Today", icon: "home" },
    { id: "calendar", name: "Calendar", icon: "calendar" },
    { id: "devices", name: "Devices", icon: "devices" },
    { id: "duties", name: "Duties", icon: "duty" },
    { id: "group", name: "Group", icon: "people" },
  ];
  const TITLES = { today: "Today", calendar: "Calendar", devices: "Devices", duties: "Duties", group: "Group" };

  let topEl, mainEl, tabsEl;
  function render() {
    const app = $("app");
    if (!DEV && !state.token) { renderWelcome(app); return; }
    if (!topEl) {
      topEl = h("header", { class: "top" });
      mainEl = h("main");
      tabsEl = h("nav", { class: "tabs" });
      put(app, topEl, mainEl, tabsEl);
    }
    renderTop();
    renderTabs();
    const page = PAGES[state.tab] || PAGES.today;
    put(mainEl, page());
  }

  function renderTop() {
    if (!topEl) return;
    const sub = state.loading ? "Updating…" :
      state.error ? state.error :
      state.fetchedAt ? "Updated " + ago(state.fetchedAt) : "";
    put(topEl,
      h("div", { style: { flex: "1", minWidth: "0" } },
        h("div", { class: "sub" }, state.tab === "today" ? fmt(new Date(), { weekday: "long", day: "numeric", month: "long" }) : sub || " "),
        h("h1", {}, state.tab === "today" && state.me ? "Hi " + firstName(state.me) : TITLES[state.tab])),
      h("button", { class: "iconbtn" + (state.loading ? " spin" : ""), "aria-label": "Refresh", onclick: () => refresh() }, icon("refresh")),
      h("button", { class: "iconbtn", "aria-label": "Settings", onclick: openSettings }, icon("person")));
  }

  function renderTabs() {
    const problems = D.devices().some((d) => d.status === "down") || Object.keys(SUPPLIES).some((s) => openReport(s) && gasLab(s, monthIndex(new Date())) === myLab());
    put(tabsEl, TABS.map((t) => h("button", {
      class: "tab" + (state.tab === t.id ? " on" : ""),
      onclick: () => { state.tab = t.id; LS.set("tab", t.id); window.scrollTo(0, 0); render(); },
    }, icon(t.icon), t.name, (t.id === "duties" && problems) ? h("span", { class: "pip" }) : null)));
  }

  function renderWelcome(app) {
    topEl = mainEl = tabsEl = null;
    const pw = h("input", { type: "password", placeholder: "Group password", "aria-label": "Group password", autocomplete: "current-password", autocapitalize: "none", autocorrect: "off", spellcheck: "false" });
    const go = h("button", { class: "btn wide", type: "submit" }, "Open LabHub");
    const err = h("p", { class: "note", role: "alert", style: { color: "var(--red)" } }, state.error);
    const form = h("form", { class: "signin", onsubmit: async (e) => {
      e.preventDefault();
      if (!pw.value.trim() || go.disabled) return;
      go.disabled = true; go.textContent = "Checking…"; err.textContent = "";
      try {
        const a = await unlock(pw.value);
        state.token = a.token; state.repo = a.repo || DEFAULT_REPO; state.error = "";
        LS.set("token", state.token); LS.set("repo", state.repo);
        render(); refresh(true);
      } catch (x) {
        err.textContent = x.message; go.disabled = false; go.textContent = "Open LabHub"; pw.select();
      }
    } }, h("div", { class: "card" }, h("div", { class: "field" }, pw)), go, err);
    put(app, h("div", { class: "welcome" }, h("div", {},
      h("img", { src: "icon.png", alt: "" }),
      h("h1", {}, "LabHub"),
      h("p", {}, "The Carell group's calendar, devices, duties and people — on your phone."),
      form,
      h("p", {}, "No password? Ask Tobias."),
      h("p", { class: "note" }, "Tip: in Safari, Share → Add to Home Screen first, then sign in from there."))));
  }

  // ---- sheets ------------------------------------------------------------------------------------------------
  function openSheet(title, body, actions) {
    const s = $("sheet");
    const close = () => { s.hidden = true; s.replaceChildren(); document.body.style.overflow = ""; };
    put(s, h("div", { class: "panel", onclick: (e) => e.stopPropagation() },
      h("div", { class: "grab" }, h("h2", {}, title), actions || null,
        h("button", { class: "iconbtn", "aria-label": "Close", onclick: close }, icon("x"))),
      body));
    s.onclick = close;
    s.hidden = false;
    document.body.style.overflow = "hidden";
    return close;
  }

  function openSettings() {
    const all = members();
    const sel = h("select", { onchange: (e) => { state.me = e.target.value; LS.set("me", state.me); render(); openSettings(); } },
      h("option", { value: "" }, "— choose —"),
      all.map((n) => h("option", { value: n, selected: n === state.me }, n)));
    const lab = h("select", { onchange: (e) => { state.myLab = e.target.value; LS.set("myLab", state.myLab); render(); } },
      h("option", { value: "" }, myLab() && !state.myLab ? `From your desk (${LABS[myLab()].name})` : "— choose —"),
      Object.entries(LABS).map(([id, l]) => h("option", { value: id, selected: id === state.myLab }, `${l.name} (${l.room})`)));
    openSheet("You", h("div", {},
      h("div", { class: "card" },
        h("label", { class: "field" }, h("span", { class: "l" }, "Who are you?"), sel),
        h("label", { class: "field" }, h("span", { class: "l" }, "Your lab (for gas duty)"), lab)),
      h("p", { class: "note" }, "Kept on this phone only. Your name marks your kitchen weeks and goes with any change you save."),
      h("div", { class: "section-title" }, "About"),
      h("div", { class: "card pad", style: { fontSize: "14.5px", color: "var(--ink-2)" } },
        h("p", { style: { margin: "0 0 8px" } }, "Everything here is the group's shared LabHub data, the same the LabHub apps show. Changes you save reach everyone within a minute."),
        h("p", { style: { margin: 0 } }, "Booking, the wiki and ChemDB open in the browser and only work on the Uni network (or VPN).")),
      h("div", { style: { marginTop: "18px" } },
        h("button", { class: "btn danger wide", onclick: () => {
          if (!confirm("Remove LabHub's access from this phone? You'll need the group password again.")) return;
          ["token", "repo", "cache", "me", "myLab", "tab"].forEach((k) => LS.set(k, null));
          location.reload();
        } }, "Sign out on this phone"))));
  }

  // ---- common rows ---------------------------------------------------------------------------------------------
  function eventRow(e) {
    const k = EVENT_KINDS[e.kind] || EVENT_KINDS.social;
    const presenters = (e.presenters || []).filter(Boolean).join(" & ");
    return h("button", { class: "row", onclick: () => openEvent(e) },
      h("div", { class: "datebox" }, h("div", { class: "m" }, fmt(e.when, { month: "short" })), h("div", { class: "d" }, e.when.getDate())),
      h("div", { class: "main" },
        h("div", { class: "t clamp2" }, e.title || k.name),
        h("div", { class: "s" }, [dayLabel(e.when), timeOf(e.when) !== "00:00" ? timeOf(e.when) : null, e.location || null, presenters || null].filter(Boolean).join(" · "))),
      h("span", { class: "dot", style: { background: k.color } }));
  }

  function deviceRow(d) {
    const st = STATUS[d.status] || STATUS.operational;
    const who = responsibleFor(d);
    return h("button", { class: "row", onclick: () => openDevice(d) },
      h("span", { class: "dot", style: { background: `var(--${st.color})` } }),
      h("div", { class: "main" },
        h("div", { class: "t" }, d.name),
        h("div", { class: "s" }, d.status !== "operational" && d.statusNote ? d.statusNote : [d.room, who.join(", ")].filter(Boolean).join(" · ") || CATEGORIES[d.category] || "")),
      d.status !== "operational" ? h("span", { class: "badge " + st.color }, st.name) : null,
      icon("right", "chev"));
  }

  function linkRow(l) {
    return h("a", { class: "row", href: l.url, target: "_blank", rel: "noopener noreferrer" },
      h("span", { class: "tile-ico", style: { background: l.color } }, icon(l.icon)),
      h("div", { class: "main" }, h("div", { class: "t" }, l.title), h("div", { class: "s" }, l.sub + (l.uni ? " · Uni network" : ""))),
      icon("ext", "chev"));
  }

  const card = (...kids) => h("div", { class: "card list" }, kids);
  const title = (text, more) => h("div", { class: "section-title" }, text, more || null);
  const empty = (text) => h("div", { class: "card" }, h("div", { class: "empty" }, text));

  // ---- Today ----------------------------------------------------------------------------------------------------------
  function pageToday() {
    const out = [];
    if (!state.fetchedAt && state.loading) return h("div", { class: "empty" }, "Loading the group's data…");
    if (!state.me) {
      out.push(h("button", { class: "card hero", style: { width: "100%", border: 0, textAlign: "left", color: "inherit" }, onclick: openSettings },
        h("span", { class: "tile-ico", style: { background: "var(--accent)" } }, icon("person")),
        h("div", { class: "main" }, h("div", { class: "big" }, "Who are you?"), h("div", { class: "s" }, "Pick your name to see your kitchen duty and lab's gas turn.")),
        icon("right", "chev")));
    }

    // Kitchen
    const weeks = D.kitchenWeeks();
    const current = weeks.find(weekIsCurrent);
    const mineNext = weeks.find((w) => kitchenMine(w) && weekEnd(w) >= startOfDay(new Date()));
    if (current || mineNext) {
      out.push(title("Kitchen duty"));
      const w = mineNext && weekIsCurrent(mineNext) ? mineNext : current;
      const mine = w && kitchenMine(w);
      const names = w ? (w.slots || []).map((s) => s.memberName || s.rosterName) : [];
      out.push(h("div", { class: "card hero" + (mine ? " hl" : "") },
        h("span", { class: "tile-ico", style: { background: mine ? "var(--accent)" : "var(--orange)" } }, icon("cup")),
        h("div", { class: "main" },
          h("div", { class: "big" }, mine ? "It's your week" : "This week: " + names.map(firstName).join(" & ")),
          h("div", { class: "s" }, mine ? "With " + (names.filter((n) => !isMe(n)).map(firstName).join(" & ") || "—") + " · " + weekRange(w)
            : (mineNext ? "Your next week: " + weekRange(mineNext) : weekRange(w))))));
    }

    // Gas
    out.push(title("Gas duty this month"));
    const m = monthIndex(new Date());
    out.push(h("div", { class: "grid2" }, Object.entries(SUPPLIES).map(([id, s]) => {
      const lab = gasLab(id, m), rep = openReport(id), mine = lab === myLab();
      return h("button", { class: "card mini" + (mine ? " hl" : ""), style: { border: 0, textAlign: "left", color: "inherit" }, onclick: () => go("duties") },
        h("div", { class: "k" }, h("span", { style: { color: s.color, display: "flex" } }, icon(s.icon)), s.name),
        h("div", { class: "v" }, LABS[lab].name + (mine ? " (you)" : "")),
        rep ? h("div", { class: "s", style: { color: "var(--red)" } }, "Empty since " + ago(fromSwift(rep.reportedAt)))
          : h("div", { class: "s" }, LABS[lab].room));
    })));

    // Events
    const now = startOfDay(new Date());
    const events = D.events().filter((e) => e.when >= now).slice(0, 4);
    out.push(title("Coming up", h("button", { class: "more", onclick: () => go("calendar") }, "All")));
    out.push(events.length ? card(events.map(eventRow)) : empty("Nothing planned."));

    // Birthdays
    const bdays = upcomingBirthdays(14);
    if (bdays.length) {
      out.push(title("Birthdays"));
      out.push(card(bdays.map((b) => h("div", { class: "row" },
        h("span", { class: "tile-ico", style: { background: "var(--pink)" } }, icon("cake")),
        h("div", { class: "main" }, h("div", { class: "t" }, b.memberName || b.name)),
        h("div", { class: "end" }, dayLabel(b.next))))));
    }

    // Devices with problems
    const bad = D.devices().filter((d) => d.status && d.status !== "operational")
      .sort((a, b) => ["down", "issue", "maintenance"].indexOf(a.status) - ["down", "issue", "maintenance"].indexOf(b.status));
    out.push(title("Devices", h("button", { class: "more", onclick: () => go("devices") }, "All")));
    out.push(bad.length ? card(bad.map(deviceRow))
      : h("div", { class: "card hero" }, h("span", { class: "tile-ico", style: { background: "var(--green)" } }, icon("check")),
        h("div", { class: "main" }, h("div", { class: "big" }, "All devices working"), h("div", { class: "s" }, D.devices().length + " devices"))));

    out.push(title("Lab links"));
    out.push(card(LINKS.slice(0, 3).map(linkRow)));
    return h("div", {}, out);
  }

  function go(tab) { state.tab = tab; LS.set("tab", tab); window.scrollTo(0, 0); render(); }

  // ---- Calendar ----------------------------------------------------------------------------------------------------------
  function pageCalendar() {
    const ui = state.ui.calendar || (state.ui.calendar = { past: false });
    const now = startOfDay(new Date());
    let events = D.events().filter((e) => ui.past ? e.when < now : e.when >= now);
    if (ui.past) events = events.reverse();
    const groups = [];
    for (const e of events) {
      const key = fmt(e.when, { month: "long", year: "numeric" });
      if (!groups.length || groups[groups.length - 1].key !== key) groups.push({ key, items: [] });
      groups[groups.length - 1].items.push(e);
    }
    return h("div", {},
      h("div", { style: { display: "flex", gap: "10px", alignItems: "center" } },
        h("div", { class: "seg", style: { flex: 1 } },
          h("button", { class: ui.past ? "" : "on", onclick: () => { ui.past = false; render(); } }, "Upcoming"),
          h("button", { class: ui.past ? "on" : "", onclick: () => { ui.past = true; render(); } }, "Past")),
        h("button", { class: "btn", onclick: () => openEventEditor(null) }, icon("plus"), "Add")),
      groups.length ? groups.map((g) => [title(g.key), card(g.items.map(eventRow))]) :
        h("div", { style: { marginTop: "14px" } }, empty(ui.past ? "No past events." : "Nothing planned yet.")));
  }

  function openEvent(e) {
    const k = EVENT_KINDS[e.kind] || EVENT_KINDS.social;
    const imported = !!e.sourceID;
    const close = openSheet(e.title || k.name, h("div", {},
      h("div", { class: "card list" },
        h("div", { class: "row" }, h("span", { class: "tile-ico", style: { background: k.color } }, icon(k.icon)),
          h("div", { class: "main" }, h("div", { class: "t" }, k.name), h("div", { class: "s" },
            fmt(e.when, { weekday: "long", day: "numeric", month: "long", year: "numeric" }) + (timeOf(e.when) !== "00:00" ? ", " + timeOf(e.when) : "")))),
        e.location ? h("div", { class: "row" }, icon("pin"), h("div", { class: "main" }, e.location)) : null,
        (e.presenters || []).filter(Boolean).length ? h("div", { class: "row" }, icon("person"), h("div", { class: "main" }, e.presenters.filter(Boolean).join(" & "))) : null,
        e.notes ? h("div", { class: "pad", style: { whiteSpace: "pre-wrap", fontSize: "15px" } }, e.notes) : null),
      imported ? h("p", { class: "note" }, "From the department's event list; it updates by itself.") :
        h("div", { style: { display: "flex", gap: "10px", marginTop: "16px" } },
          h("button", { class: "btn secondary", style: { flex: 1 }, onclick: () => { close(); openEventEditor(e); } }, "Edit"),
          h("button", { class: "btn danger", style: { flex: 1 }, onclick: async () => {
            if (!confirm(`Delete “${e.title}” for everyone?`)) return;
            const ok = await update("events", (list) => {
              const i = list.findIndex((x) => x.id === e.id);
              if (i < 0) return false;
              list.splice(i, 1);
            }, "lab_events.json: delete " + e.title);
            if (ok) { close(); toast("Deleted"); }
          } }, "Delete"))));
  }

  function openEventEditor(e) {
    const pad = (n) => String(n).padStart(2, "0");
    const d = e ? e.when : (() => { const x = addDays(startOfDay(new Date()), 1); x.setHours(16, 0); return x; })();
    const f = {
      title: h("input", { value: e ? e.title : "", placeholder: "Title", required: true }),
      kind: h("select", {}, Object.entries(EVENT_KINDS).map(([id, k]) => h("option", { value: id, selected: (e ? e.kind : "groupSeminar") === id }, k.name))),
      date: h("input", { type: "date", value: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }),
      time: h("input", { type: "time", value: `${pad(d.getHours())}:${pad(d.getMinutes())}` }),
      location: h("input", { value: e ? e.location || "" : "", placeholder: "e.g. Coffee Kitchen" }),
      presenters: h("input", { value: e ? (e.presenters || []).join(", ") : "", placeholder: "Names, separated by commas" }),
      notes: h("textarea", { placeholder: "Optional" }, e ? e.notes || "" : ""),
    };
    const save = h("button", { class: "btn wide", onclick: async () => {
      const t = f.title.value.trim();
      if (!t) { f.title.focus(); return; }
      const [y, mo, da] = f.date.value.split("-").map(Number);
      const [hh, mi] = (f.time.value || "00:00").split(":").map(Number);
      const when = new Date(y, mo - 1, da, hh || 0, mi || 0);
      const fields = {
        title: t, kind: f.kind.value, date: toSwift(when), location: f.location.value.trim(), notes: f.notes.value.trim(),
        presenters: f.presenters.value.split(/[,&]/).map((s) => s.trim()).filter(Boolean),
      };
      save.disabled = true;
      const ok = await update("events", (list) => {
        if (e) {
          const i = list.findIndex((x) => x.id === e.id);
          if (i < 0) return false;
          Object.assign(list[i], fields);
        } else list.push({ id: uuid(), ...fields });
      }, `lab_events.json: ${e ? "edit" : "add"} ${t}`);
      save.disabled = false;
      if (ok) { close(); toast(e ? "Saved" : "Added for everyone"); }
    } }, e ? "Save" : "Add event");
    const field = (label, el) => h("label", { class: "field" }, h("span", { class: "l" }, label), el);
    const close = openSheet(e ? "Edit event" : "New event", h("div", {},
      h("div", { class: "card" }, field("Title", f.title), field("Kind", f.kind)),
      h("div", { class: "card" }, h("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr" } }, field("Date", f.date), field("Time", f.time)),
        field("Where", f.location), field("Presenters", f.presenters), field("Notes", f.notes)),
      h("div", { style: { marginTop: "16px" } }, save)));
  }

  // ---- Devices -------------------------------------------------------------------------------------------------------------
  function pageDevices() {
    const ui = state.ui.devices || (state.ui.devices = { q: "", problems: false });
    const nBad = D.devices().filter((d) => d.status !== "operational").length;
    const input = h("input", { type: "search", placeholder: "Device, room or person", value: ui.q, oninput: (e) => { ui.q = e.target.value; rerenderList(); } });
    const listEl = h("div");
    function rerenderList() {
      const q2 = fold(ui.q);
      const l2 = D.devices().filter((d) => (!ui.problems || d.status !== "operational") &&
        (!q2 || fold(d.name).includes(q2) || fold(d.room).includes(q2) || responsibleFor(d).some((p) => fold(p).includes(q2))));
      const g2 = {};
      for (const d of l2) (g2[d.category] = g2[d.category] || []).push(d);
      put(listEl, Object.keys(CATEGORIES).filter((c) => g2[c]).concat(Object.keys(g2).filter((c) => !CATEGORIES[c]))
        .map((c) => [title(CATEGORIES[c] || c), card(g2[c].map(deviceRow))]),
        l2.length ? null : h("div", { style: { marginTop: "14px" } }, empty("No devices match.")));
    }
    rerenderList();
    return h("div", {},
      h("label", { class: "search" }, icon("search"), input),
      h("div", { class: "chips", style: { marginTop: "10px" } },
        h("button", { class: "chip" + (ui.problems ? "" : " on"), onclick: () => { ui.problems = false; render(); } }, "All " + D.devices().length),
        h("button", { class: "chip" + (ui.problems ? " on" : ""), onclick: () => { ui.problems = true; render(); } }, "Problems " + nBad)),
      listEl);
  }

  function openDevice(d) {
    const st = STATUS[d.status] || STATUS.operational;
    const who = responsibleFor(d);
    const guide = guideFor(d);
    let chosen = d.status || "operational";
    const note = h("textarea", { placeholder: "What's wrong, or what was done (optional)" }, d.status !== "operational" ? d.statusNote || "" : "");
    const seg = h("div", { class: "seg" });
    const drawSeg = () => put(seg, Object.entries(STATUS).map(([id, s]) => h("button", { class: chosen === id ? "on" : "", onclick: () => { chosen = id; drawSeg(); } }, s.name)));
    drawSeg();
    const save = h("button", { class: "btn wide", onclick: async () => {
      if (!state.me && !confirm("Save without your name? (Set it under the person icon.)")) return;
      save.disabled = true;
      const ok = await update("devices", (list) => {
        const x = list.find((y) => y.id === d.id);
        if (!x) return false;
        x.status = chosen;
        x.statusNote = chosen === "operational" ? "" : note.value.trim();
        x.updatedBy = state.me || "";
        x.lastUpdated = swiftNow();
      }, `lab_devices.json: ${d.name} → ${chosen}`);
      save.disabled = false;
      if (ok) { close(); toast(`${d.name}: ${STATUS[chosen].name}`); }
    } }, "Save status");
    const close = openSheet(d.name, h("div", {},
      h("div", { class: "card list" },
        h("div", { class: "row" }, h("span", { class: "dot", style: { background: `var(--${st.color})` } }),
          h("div", { class: "main" }, h("div", { class: "t" }, st.name), d.statusNote && d.status !== "operational" ? h("div", { class: "s", style: { whiteSpace: "normal" } }, d.statusNote) : null),
          d.lastUpdated ? h("div", { class: "end" }, [d.updatedBy ? firstName(d.updatedBy) : "", ago(fromSwift(d.lastUpdated))].filter(Boolean).join(" · ")) : null),
        d.room ? h("div", { class: "row" }, icon("pin"), h("div", { class: "main" }, d.room)) : null,
        who.length ? h("div", { class: "row" }, icon("people"), h("div", { class: "main" }, h("div", { class: "t" }, who.join(", ")), h("div", { class: "s" }, "Responsible (group jobs)"))) : null),
      guide && ((guide.steps || []).length || guide.notes || guide.manualURL) ? [
        title("Guide"),
        h("div", { class: "card list" },
          (guide.steps || []).map((s, i) => h("div", { class: "row" }, h("b", { style: { color: "var(--accent)", width: "18px" } }, i + 1), h("div", { class: "main", style: { whiteSpace: "normal" } }, s))),
          guide.notes ? h("div", { class: "pad", style: { whiteSpace: "pre-wrap", fontSize: "15px" } }, guide.notes) : null,
          guide.manualURL ? h("a", { class: "row", href: /^https?:/.test(guide.manualURL) ? guide.manualURL : "https://" + guide.manualURL, target: "_blank", rel: "noopener noreferrer" },
            icon("wiki"), h("div", { class: "main" }, "Manual"), icon("ext", "chev")) : null)] : null,
      title("Update status"),
      seg,
      h("div", { class: "card", style: { marginTop: "10px" } }, h("label", { class: "field" }, h("span", { class: "l" }, "Note"), note)),
      h("div", { style: { marginTop: "14px" } }, save),
      h("p", { class: "note" }, "Everyone sees the new status in LabHub right away.")));
  }

  // ---- Duties --------------------------------------------------------------------------------------------------------------------
  function pageDuties() {
    const ui = state.ui.duties || (state.ui.duties = { mine: false, more: false });
    const out = [];
    const m = monthIndex(new Date());
    const lab = myLab();

    out.push(title("Gas"));
    for (const [id, s] of Object.entries(SUPPLIES)) {
      const cur = gasLab(id, m), rep = openReport(id);
      const mine = cur === lab;
      out.push(h("div", { class: "card list" + (mine ? " hl" : "") },
        h("div", { class: "row" },
          h("span", { class: "tile-ico", style: { background: s.color } }, icon(s.icon)),
          h("div", { class: "main" }, h("div", { class: "t" }, s.name), h("div", { class: "s" }, fmt(new Date(), { month: "long" }) + ": " + LABS[cur].name + " · " + LABS[cur].room)),
          mine ? h("span", { class: "badge" }, "Your lab") : null),
        rep ? h("div", { class: "row" },
          h("span", { style: { color: "var(--red)", display: "flex" } }, icon("alert")),
          h("div", { class: "main" }, h("div", { class: "t", style: { color: "var(--red)" } }, "Reported empty"),
            h("div", { class: "s" }, [rep.reportedBy ? "by " + firstName(rep.reportedBy) : "", ago(fromSwift(rep.reportedAt)), LABS[rep.responsible] ? LABS[rep.responsible].name + " to refill" : ""].filter(Boolean).join(" · "))),
          h("button", { class: "btn secondary", onclick: () => resolveGas(id, rep) }, "Refilled")) :
          h("button", { class: "row", onclick: () => reportGas(id) },
            h("span", { style: { color: "var(--muted)", display: "flex" } }, icon("alert")),
            h("div", { class: "main", style: { color: "var(--accent)" } }, "Report empty")),
        h("div", { class: "pad", style: { display: "flex", gap: "6px", flexWrap: "wrap", paddingTop: "4px" } },
          [1, 2, 3, 4, 5].map((o) => { const l = gasLab(id, m + o); const d = new Date(new Date().getFullYear(), new Date().getMonth() + o, 1);
            return h("span", { class: "badge " + (l === lab ? "blue" : "gray") }, fmt(d, { month: "short" }) + " " + LABS[l].name); }))));
    }
    if (!lab) out.push(h("p", { class: "note" }, h("a", { href: "#", onclick: (e) => { e.preventDefault(); openSettings(); } }, "Choose your lab"), " to see when it's your turn."));

    const weeks = D.kitchenWeeks();
    const today = startOfDay(new Date());
    let upcoming = weeks.filter((w) => weekEnd(w) >= today);
    if (ui.mine) upcoming = upcoming.filter(kitchenMine);
    out.push(title("Kitchen", state.me ? h("button", { class: "more", onclick: () => { ui.mine = !ui.mine; render(); } }, ui.mine ? "Show all" : "Only mine") : null));
    const shown = ui.more || ui.mine ? upcoming : upcoming.slice(0, 8);
    out.push(shown.length ? card(shown.map((w) => {
      const mine = kitchenMine(w);
      return h("div", { class: "row" + (mine ? " hl" : "") },
        h("div", { class: "main" },
          h("div", { class: "t" }, (w.slots || []).map((s) => (s.memberName ? firstName(s.memberName) : s.rosterName) + (s.tentative ? "?" : "")).join(" & ") || "—"),
          h("div", { class: "s" }, weekRange(w) + ((w.slots || []).find((s) => s.note) ? " · " + w.slots.find((s) => s.note).note : ""))),
        weekIsCurrent(w) ? h("span", { class: "badge orange" }, "This week") : mine ? h("span", { class: "badge" }, "You") : null);
    })) : empty(ui.mine ? "No kitchen weeks for you on the list." : "The kitchen list has no more weeks."));
    if (!ui.more && !ui.mine && upcoming.length > 8)
      out.push(h("button", { class: "btn secondary wide", style: { marginTop: "10px" }, onclick: () => { ui.more = true; render(); } }, `Show all ${upcoming.length} weeks`));
    return h("div", {}, out);
  }

  async function reportGas(supply) {
    const s = SUPPLIES[supply];
    if (!confirm(`Report ${s.name} as empty? ${LABS[gasLab(supply, monthIndex(new Date()))].name} is on duty this month.`)) return;
    const ok = await update("gas", (g) => {
      g.reports = g.reports || [];
      if (g.reports.some((r) => !r.resolved && r.supply === supply)) return false;   // someone was quicker
      g.reports.push({ id: uuid(), supply, reportedAt: swiftNow(), reportedBy: state.me || "", responsible: gasLab(supply, monthIndex(new Date())), resolved: false });
    }, `gas_duty.json: ${supply} empty`);
    if (ok) toast(`${s.name} reported empty`);
    else if (openReport(supply)) toast("Someone already reported it.");
  }

  async function resolveGas(supply, rep) {
    const ok = await update("gas", (g) => {
      const r = (g.reports || []).find((x) => x.id === rep.id);
      if (!r || r.resolved) return false;
      r.resolved = true;
    }, `gas_duty.json: ${supply} refilled`);
    if (ok) toast(`${SUPPLIES[supply].name}: refilled`);
  }

  // ---- Group ----------------------------------------------------------------------------------------------------------------------
  function pageGroup() {
    const ui = state.ui.group || (state.ui.group = { view: "people", q: "" });
    const views = { people: "People", jobs: "Jobs", seats: "Desks", links: "Links" };
    const body = h("div");
    const draw = () => {
      const q = fold(ui.q);
      if (ui.view === "people") {
        const jobs = Object.fromEntries(D.jobsByName().map((p) => [p.name, p.jobs || []]));
        const ppl = members().filter((n) => !q || fold(n).includes(q) || (jobs[n] || []).some((j) => fold(j).includes(q)));
        put(body, ppl.length ? h("div", { class: "card list", style: { marginTop: "12px" } }, ppl.map((n) => h("button", { class: "row" + (isMe(n) ? " hl" : ""), onclick: () => openPerson(n) },
          h("div", { class: "main" }, h("div", { class: "t" }, n), (jobs[n] || []).length ? h("div", { class: "s" }, jobs[n].join(", ")) : null),
          icon("right", "chev")))) : h("div", { style: { marginTop: "12px" } }, empty("Nobody found.")));
      } else if (ui.view === "jobs") {
        const js = D.jobsByJob().filter((j) => !q || fold(j.title).includes(q) || (j.people || []).some((p) => fold(p).includes(q)));
        put(body, js.length ? h("div", { class: "card list", style: { marginTop: "12px" } }, js.map((j) => h("div", { class: "row" },
          h("div", { class: "main" }, h("div", { class: "t" }, j.title), h("div", { class: "s", style: { whiteSpace: "normal" } }, (j.people || []).join(", ") || "—")))))
          : h("div", { style: { marginTop: "12px" } }, empty("No job matches.")),
          h("p", { class: "note" }, "From the wiki's Groupjobs page, as last read by a LabHub app."));
      } else if (ui.view === "seats") {
        const byRoom = {};
        for (const [key, o] of Object.entries(D.seats())) {
          if (!o) continue;
          const [room, desk] = key.split("/");
          const name = o.memberName || o.name || "";
          if (q && !fold(name).includes(q) && !fold(room).includes(q)) continue;
          (byRoom[room] = byRoom[room] || []).push({ desk, name });
        }
        const rooms = Object.keys(byRoom).sort();
        put(body, rooms.length ? rooms.map((r) => [title(r), card(byRoom[r].sort((a, b) => a.desk.localeCompare(b.desk, undefined, { numeric: true })).map((x) =>
          h("div", { class: "row" + (isMe(x.name) ? " hl" : "") }, h("div", { class: "main" }, h("div", { class: "t" }, x.name || "Free")),
            h("div", { class: "end" }, x.desk.replace(/desk/i, "Desk "))))) ]) : h("div", { style: { marginTop: "12px" } }, empty("No desks match.")));
      } else {
        const ob = D.onboarding();
        put(body, title("Lab links"), card(LINKS.map(linkRow)),
          h("p", { class: "note" }, "Booking, wiki and ChemDB only open on the Uni network (or VPN)."),
          ob.length ? [title("New here?"), card(ob.map((o) => h("a", { class: "row", href: o.link, target: "_blank", rel: "noopener noreferrer" },
            h("div", { class: "main" }, h("div", { class: "t" }, o.title), h("div", { class: "s", style: { whiteSpace: "normal" } }, o.detail)), icon("ext", "chev"))))] : null);
      }
    };
    draw();
    const search = h("label", { class: "search", style: { marginTop: "10px" }, hidden: ui.view === "links" }, icon("search"),
      h("input", { type: "search", placeholder: "Search", value: ui.q, oninput: (e) => { ui.q = e.target.value; draw(); } }));
    return h("div", {},
      h("div", { class: "seg" }, Object.entries(views).map(([id, n]) => h("button", { class: ui.view === id ? "on" : "", onclick: () => { ui.view = id; render(); } }, n))),
      search, body);
  }

  function openPerson(name) {
    const jobs = (D.jobsByName().find((p) => p.name === name) || {}).jobs || [];
    const desk = Object.entries(D.seats()).find(([, o]) => o && fold(o.memberName || o.name) === fold(name));
    const bday = D.birthdays().find((b) => fold(b.memberName || b.name) === fold(name));
    const today = startOfDay(new Date());
    const kweeks = D.kitchenWeeks().filter((w) => weekEnd(w) >= today && (w.slots || []).some((s) => fold(s.memberName) === fold(name)));
    openSheet(name, h("div", {},
      h("div", { class: "card list" },
        jobs.length ? h("div", { class: "row" }, icon("job"), h("div", { class: "main" }, h("div", { class: "t", style: { whiteSpace: "normal" } }, jobs.join(", ")), h("div", { class: "s" }, "Group jobs"))) : null,
        desk ? h("div", { class: "row" }, icon("seat"), h("div", { class: "main" }, h("div", { class: "t" }, desk[0].replace("/", " · ").replace(/desk/i, "Desk ")), h("div", { class: "s" }, "Desk"))) : null,
        bday ? h("div", { class: "row" }, icon("cake"), h("div", { class: "main" }, h("div", { class: "t" }, `${bday.day}. ${fmt(new Date(2000, bday.month - 1, 1), { month: "long" })}`), h("div", { class: "s" }, "Birthday"))) : null,
        kweeks.length ? h("div", { class: "row" }, icon("cup"), h("div", { class: "main" }, h("div", { class: "t", style: { whiteSpace: "normal" } }, kweeks.slice(0, 4).map(weekRange).join(", ")), h("div", { class: "s" }, "Kitchen duty"))) : null,
        !jobs.length && !desk && !bday && !kweeks.length ? h("div", { class: "empty" }, "Nothing on file.") : null)));
  }

  const PAGES = { today: pageToday, calendar: pageCalendar, devices: pageDevices, duties: pageDuties, group: pageGroup };

  // ---- start -----------------------------------------------------------------------------------------------------------------------
  if ("serviceWorker" in navigator && !DEV) navigator.serviceWorker.register("sw.js").catch(() => {});
  render();
  if (DEV || state.token) refresh(true);
  // Fresh data whenever the app comes back to the front (at most once a minute).
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && (DEV || state.token) && Date.now() - state.fetchedAt > 60000) refresh(true);
  });
  setInterval(() => { if (topEl && !state.loading) renderTop(); }, 30000);
})();
