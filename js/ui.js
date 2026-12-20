// The look and movement of the iOS app: floating glass buttons, the tab bar,
// pages that slide in, sheets, grouped lists.

// ---- elements -------------------------------------------------------------------
export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "style") for (const [p, x] of Object.entries(v)) p.startsWith("--") ? el.style.setProperty(p, x) : (el.style[p] = x);
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "value") el.value = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  add(el, kids);
  return el;
}
function add(el, kids) { for (const k of kids.flat(Infinity)) if (k != null && k !== false && k !== "") el.append(k instanceof Node ? k : String(k)); }
export const put = (el, ...kids) => { el.replaceChildren(); add(el, kids); return el; };
export const tint = (c) => (c.startsWith("#") || c.startsWith("var") || c.startsWith("rgb") ? c : `var(--${c})`);

// ---- icons: 24 × 24; "S" strokes, "F" fills -------------------------------------------
const I = {
  calendar: "F M6.5 2.6a.9.9 0 0 1 .9.9V4h9.2v-.5a.9.9 0 1 1 1.8 0V4A3.6 3.6 0 0 1 22 7.6v9.8a3.6 3.6 0 0 1-3.6 3.6H5.6A3.6 3.6 0 0 1 2 17.4V7.6A3.6 3.6 0 0 1 5.6 4v-.5a.9.9 0 0 1 .9-.9zM3.8 9.2v8c0 1.1.9 2 2 2h12.4a2 2 0 0 0 2-2v-8zM7 11h2v2H7zm4 0h2v2h-2zm4 0h2v2h-2zM7 15h2v2H7zm4 0h2v2h-2zm4 0h2v2h-2z",
  flask: "F M8.6 2.5h6.8a.9.9 0 0 1 0 1.8h-.5v5l5.6 8.9c1 1.600-.1 3.600-2 3.600H5.500c-1.900 0-3-2-2-3.600l5.600-8.900v-5h-.5a.9.9 0 0 1 0-1.800z",
  tools: "F M3.200 5.600l2.400-2.400 3.500 2 .6 2.900 4 4-2 2-4-4-2.900-.6zM13.200 14.900l1.800-1.800 1.500.2 4.400 4.400a2.200 2.200 0 0 1-3.100 3.100l-4.400-4.400zM20.700 5.800a5 5 0 0 1-6.500 6l-7.500 7.800a2 2 0 1 1-2.800-2.800l7.700-7.500a5 5 0 0 1 6-6.500l-2.700 2.700.5 2.200 2.300.6z",
  news: "F M7 3.500h12.500A1.500 1.500 0 0 1 21 5v12.500a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V9a1.500 1.500 0 0 1 1.500-1.500h2V5A1.500 1.500 0 0 1 7 3.500zM3.800 9.300v8a1 1 0 0 0 1.700 0v-8zM8.500 6.500v4.500H13V6.500zM15 6.700v1.500h3.500V6.700zm0 2.700v1.500h3.500V9.400zM8.500 13v1.500h10V13zm0 3v1.500h10V16z",
  gear: "F M10.300 2.500h3.400l.5 2.500 1.600.7 2.100-1.400 2.400 2.400-1.400 2.100.7 1.600 2.500.5v3.400l-2.500.5-.7 1.600 1.400 2.100-2.400 2.400-2.100-1.400-1.600.7-.5 2.500h-3.400l-.5-2.500-1.600-.7-2.100 1.400-2.400-2.400 1.400-2.100-.7-1.600-2.500-.5v-3.400l2.500-.5.7-1.600-1.400-2.100 2.400-2.400 2.100 1.400 1.600-.7zM12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z",
  fit: "S M4.500 9.500v-5h5M4.500 4.500l5.500 5.500M19.500 14.500v5h-5M19.500 19.500L14 14",
  plus: "S M12 5v14M5 12h14", minus: "S M5 12h14", x: "S M6.500 6.500l11 11M17.500 6.500l-11 11", more: "F M6 10.200a1.800 1.800 0 1 1 0 3.600 1.800 1.800 0 0 1 0-3.600zm6 0a1.800 1.800 0 1 1 0 3.600 1.800 1.800 0 0 1 0-3.600zm6 0a1.800 1.800 0 1 1 0 3.600 1.800 1.800 0 0 1 0-3.600z",
  left: "S M14.500 5.500L8 12l6.500 6.500", right: "S M9.500 5.500L16 12l-6.500 6.500", refresh: "S M19.500 12a7.500 7.500 0 1 1-2.600-5.700M17 2.800v4h-4", search: "S M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13zM15.300 15.300L20.500 20.500",
  check: "S M5 12.500l4.500 4.500L19 7", okay: "F M12 2.500a9.500 9.500 0 1 1 0 19 9.500 9.500 0 0 1 0-19zM7.600 11.200l-1.200 1.300 4.200 4.200 7-7.400-1.300-1.200-5.700 6.100z", warn: "F M10.400 3.700a1.850 1.850 0 0 1 3.200 0l8 14A1.850 1.850 0 0 1 20 20.500H4a1.850 1.850 0 0 1-1.600-2.800zM11 8.500l.3 6h1.400l.3-6zM12 15.800a1.100 1.100 0 1 0 0 2.200 1.100 1.100 0 0 0 0-2.200z",
  stop: "F M8.200 2.500h7.600l5.700 5.700v7.600l-5.700 5.700H8.200l-5.700-5.700V8.200zM8.900 7.600L7.600 8.900l3.100 3.100-3.100 3.100 1.300 1.300 3.100-3.100 3.100 3.100 1.300-1.300-3.100-3.100 3.100-3.100-1.300-1.300-3.100 3.100z",
  plusc: "S M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM12 8v8M8 12h8", minusc: "S M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM8 12h8", list: "S M8.500 6h12M8.500 12h12M8.500 18h12M4 6h.01M4 12h.01M4 18h.01",
  checklist: "S M3.500 6.500l1.500 1.500 3-3.500M3.500 16.500L5 18l3-3.500M11.500 7h9M11.500 17h9", argon: "F M8 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm9.500 2a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5zM15 13a3.500 3.500 0 1 1 0 7 3.500 3.500 0 0 1 0-7zM6.500 14.500a2 2 0 1 1 0 4 2 2 0 0 1 0-4z",
  snow: "S M12 2.500v19M3.800 7.300l16.400 9.400M3.800 16.700l16.400-9.400M9.300 4.500L12 7l2.700-2.500M9.300 19.500L12 17l2.700 2.500M3.700 11l3.600-.7L6.200 6.700M20.300 13l-3.600.7 1.100 3.600M20.300 11l-3.600-.7 1.100-3.600M3.700 13l3.600.7-1.100 3.600",
  fork: "S M7 3v6.500M4.500 3v4.500a2.500 2.500 0 0 0 5 0V3M7 10v11M17 21v-7M17 14c-2 0-2.800-2-2.800-5 0-3.500 1.300-6 2.800-6z", people: "F M8.500 4a3.500 3.500 0 1 1 0 7 3.500 3.500 0 0 1 0-7zm8 1.500a2.800 2.800 0 1 1 0 5.600 2.800 2.800 0 0 1 0-5.600zM8.500 12.500c3.700 0 6.500 2.600 6.500 5.700 0 .8-.5 1.300-1.300 1.300H3.300c-.8 0-1.300-.5-1.300-1.300 0-3.100 2.800-5.700 6.500-5.700zm8 .1c3 0 5.500 2.200 5.500 4.900 0 .700-.4 1-1.100 1h-4.200c.1-2.200-.8-4.200-2.300-5.500.7-.3 1.400-.4 2.100-.4z",
  person: "F M12 3.500a4.300 4.300 0 1 1 0 8.600 4.300 4.300 0 0 1 0-8.600zM12 13.500c4.700 0 8 2.800 8 6 0 .800-.5 1.200-1.300 1.200H5.300c-.8 0-1.300-.4-1.300-1.200 0-3.200 3.300-6 8-6z", personc: "F M12 2.500a9.500 9.500 0 1 1 0 19 9.500 9.500 0 0 1 0-19zm0 3.700a3.700 3.700 0 1 0 0 7.400 3.700 3.700 0 0 0 0-7.400zm0 8.800c-2.700 0-5 1.200-6.200 2.800A8 8 0 0 0 12 20a8 8 0 0 0 6.200-2.200C17 16.200 14.700 15 12 15z",
  cake: "F M12 2c1 1.300 1.600 2.100 1.600 2.900a1.600 1.600 0 0 1-3.200 0C10.400 4.100 11 3.300 12 2zM11 7.500h2V10h4.500a3 3 0 0 1 3 3v1.600c-1 .2-1.800-.1-2.700-.8-.5-.4-1-.4-1.500 0-1.500 1.200-3.100 1.200-4.600 0-.5-.4-1-.4-1.500 0-1.500 1.200-3 1.200-4.500 0-.4-.3-.800-.4-1.200-.2V13a3 3 0 0 1 3-3H11zM3.500 15.700c1.100.9 4 1.200 6-.3 2 1.500 4.200 1.500 6.200.3 1.400 1 3 1.300 4.800.9V20a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1z",
  talk: "F M12 2.500a3.700 3.700 0 0 1 3.700 3.700v5a3.700 3.700 0 0 1-7.400 0v-5A3.700 3.700 0 0 1 12 2.500zM5.500 10.500a.9.9 0 0 1 1.800 0v.800a4.700 4.700 0 0 0 9.400 0v-.8a.9.9 0 0 1 1.800 0v.8a6.500 6.500 0 0 1-5.600 6.400v2h2.600a.9.9 0 0 1 0 1.800h-7a.9.9 0 0 1 0-1.800h2.600v-2a6.500 6.500 0 0 1-5.600-6.400z",
  flag: "F M5 3a.9.9 0 0 1 .9.9v.3c3.500-1.200 5.300 1.600 8.500 1.200 1.400-.2 2.600-.7 3.700-1.200.5-.2.9 0 .9.600v8.200c0 .4-.2.700-.6.900-4.500 2-6-1.200-9.500-.8-1.100.1-2.100.4-3 .8v6.200a.9.9 0 0 1-1.800 0V3.900A.9.9 0 0 1 5 3z", party: "S M4 20l4.500-12 7.500 7.500zM13 7c1-2 0-3.500 0-3.500M17 11c2-1 3.500 0 3.500 0M15.500 8.500L20 4M18.500 7.500h.01M11 3.500h.01M20.500 14.500h.01", pin: "F M12 2.500a6.800 6.800 0 0 1 6.800 6.800c0 4.700-4.600 9-6 12-.3.6-1.300.6-1.600 0-1.400-3-6-7.300-6-12A6.800 6.800 0 0 1 12 2.500zm0 4.200a2.600 2.600 0 1 0 0 5.200 2.600 2.600 0 0 0 0-5.200z",
  map: "F M8 3.500v14.300l-4.600 2.500c-.5.3-.9 0-.9-.6V7.300c0-.5.2-.8.6-1zM9.500 3.500l5 2.700v14.300l-5-2.700zM16 6.200l4.600-2.500c.5-.3.9 0 .9.6v12.400c0 .5-.2.800-.6 1L16 20.500z", trophy: "F M7 3h10v2h3.500c0 4.500-1.500 7-4.500 7.400-.8 1.300-1.900 2.200-3.100 2.500V18H16a1 1 0 0 1 1 1v2H7v-2a1 1 0 0 1 1-1h3.100v-3.100c-1.200-.3-2.300-1.200-3.100-2.500C5 12 3.500 9.500 3.500 5H7zM5.200 6.600c.3 2 .9 3.300 2 3.900A13 13 0 0 1 7 6.600zm13.600 0H17c0 1.500 0 2.800-.2 3.900 1.100-.6 1.700-1.900 2-3.900z",
  schedule: "S M8 4.500h10a2 2 0 0 1 2 2V10H6V6.500a2 2 0 0 1 2-2zM6 14h14v3.500a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2zM2.800 12H20M2.800 5.500h.01M2.800 8.800h.01M2.800 15.200h.01M2.800 18.500h.01", clock: "S M12 3.500a8.500 8.500 0 1 1 0 17 8.500 8.500 0 0 1 0-17zM12 7.500V12l3 2",
  chart: "S M3.500 4v14.500a1.500 1.500 0 0 0 1.500 1.500h15.500M7 15l4-4.500 3 2.500 5.500-6.500M15.500 6h4.200v4.200", pulse: "S M2.500 12.500h4l2.500-7 4 13 3-9 1.500 3h4", rainbow: "S M3 18a9 9 0 0 1 18 0M6.500 18a5.500 5.500 0 0 1 11 0M10 18a2 2 0 0 1 4 0", cells: "F M8 5a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm0 2.700a1.300 1.300 0 1 0 0 2.600 1.300 1.300 0 0 0 0-2.600zM16 11a4.500 4.500 0 1 1 0 9 4.500 4.500 0 0 1 0-9zm0 3a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3zM17 4h2v2h-2zM5 16h2v2H5z",
  layers: "F M12 2.500l9 4.500-9 4.500L3 7zM4.800 10.300L12 13.900l7.200-3.600L21 11.200l-9 4.500-9-4.500zM4.800 14.500L12 18.100l7.200-3.600 1.800.9-9 4.500-9-4.500z", wind: "S M3 9h11a2.500 2.500 0 1 0-2.500-2.500M3 13h15a2.500 2.500 0 1 1-2.500 2.500M3 17h7a2 2 0 1 1-2 2", gears: "F M8.500 4h2l.4 1.600 1.100.5 1.400-.8 1.400 1.400-.8 1.400.5 1.100 1.600.4v2l-1.600.4-.5 1.100.8 1.400-1.400 1.400-1.400-.8-1.100.5-.4 1.600h-2l-.4-1.600-1.100-.5-1.400.8-1.400-1.400.8-1.400-.5-1.100L2.900 11.600v-2l1.600-.4.5-1.100-.8-1.400 1.400-1.400 1.400.8 1.100-.5zM9.500 8a2.600 2.600 0 1 0 0 5.200 2.600 2.600 0 0 0 0-5.200zM18 14.500a3 3 0 1 1 0 6 3 3 0 0 1 0-6z",
  cube: "F M12 2.300l8.500 4.300L12 11 3.500 6.600zM3 8.200l8.200 4.200v9.200L3 17.400zM21 8.200v9.200l-8.200 4.200v-9.200z", cart: "S M2.500 4h2.600l2.600 11h10.200l2-7.500H6.300M9 19.500h.01M16.500 19.500h.01M13 4v0", weight: "S M6.500 9h11l2 11h-15zM9.500 6.500a2.500 2.500 0 1 1 5 0c0 1-.6 2-1.300 2.500h-2.400c-.7-.5-1.300-1.500-1.300-2.500z", seal: "S M12 3l2.200 1.700 2.800-.2.8 2.700 2.300 1.600-1 2.700 1 2.600-2.300 1.600-.8 2.700-2.800-.200L12 20l-2.200-1.800-2.800.2-.8-2.700-2.300-1.600 1-2.600-1-2.700 2.300-1.600.8-2.700 2.800.2zM9 11.500l2 2 4-4", book: "S M6.500 3.500H18a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H6.500a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2zM8 8h7.500M8 11.500h7.500M8 15h5",
  bell: "S M12 3.500a5.500 5.500 0 0 1 5.500 5.500c0 5 2 6.500 2 6.500h-15s2-1.500 2-6.500A5.500 5.500 0 0 1 12 3.500zM9.800 19a2.300 2.300 0 0 0 4.400 0", lock: "F M7 10V7.500a5 5 0 0 1 10 0V10h.5a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zm2 0h6V7.500a3 3 0 0 0-6 0z", sync: "S M4 12a8 8 0 0 1 13.700-5.600L20 8.500M20 4v4.500h-4.500M20 12a8 8 0 0 1-13.700 5.600L4 15.500M4 20v-4.500h4.500", info: "S M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM12 11v5.500M12 7.700h.01",
  ext: "S M14 4h6v6M20 4l-9 9M18 13.500V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4.500", share: "S M12 15V3.500M8 7l4-4 4 4M7 10.500H6a1.500 1.500 0 0 0-1.500 1.500v7A1.500 1.500 0 0 0 6 20.500h12a1.500 1.500 0 0 0 1.500-1.500v-7a1.500 1.500 0 0 0-1.500-1.500h-1", star: "F M12 2.700l2.800 6 6.500.8-4.800 4.500 1.300 6.500L12 17.300l-5.800 3.200 1.300-6.500-4.800-4.500 6.500-.8z", staro: "S M12 3.500l2.600 5.500 6 .7-4.400 4.200 1.100 6-5.300-2.900-5.300 2.900 1.100-6-4.400-4.200 6-.7z", tray: "F M6.200 4h11.600a2 2 0 0 1 1.900 1.300L22 12v6a2.500 2.500 0 0 1-2.500 2.500h-15A2.500 2.500 0 0 1 2 18v-6l2.300-6.700A2 2 0 0 1 6.200 4zm0 2L4.100 12H8a1 1 0 0 1 1 1 3 3 0 0 0 6 0 1 1 0 0 1 1-1h3.900L17.800 6z",
  filter: "S M4 7h16M7 12h10M10 17h4", atom: "S M12 10.700a1.300 1.300 0 1 1 0 2.600 1.300 1.300 0 0 1 0-2.600zM12 3c2 0 3.600 4 3.600 9s-1.600 9-3.600 9-3.600-4-3.600-9S10 3 12 3zM4.200 7.500c1-1.700 5.300-1.100 9.600 1.400s7 5.900 6 7.600-5.300 1.100-9.600-1.400-7-5.900-6-7.600zM4.200 16.500c-1-1.700 1.700-5.100 6-7.600s8.600-3.100 9.600-1.400-1.700 5.100-6 7.600-8.600 3.100-9.600 1.400z", phone: "F M7 3l3 .6 1 4.200-2 1.800a12 12 0 0 0 5.400 5.400l1.800-2 4.200 1 .6 3a2.500 2.500 0 0 1-2.700 3A16.500 16.500 0 0 1 4 5.700 2.500 2.500 0 0 1 7 3z", chair: "S M7 3.500v9h10v-9M7 12.500v8M17 12.500v8M7 7.500h10", box: "S M4 7.500h16v12H4zM3 4h18v3.500H3zM9.500 11.500h5",
  shield: "F M12 2.500l7.500 2.700v6c0 4.800-3 8.300-7.500 10.300-4.500-2-7.500-5.500-7.500-10.300v-6zM11 7.500l.3 5.500h1.400l.3-5.500zM12 14.500a1.100 1.100 0 1 0 0 2.200 1.100 1.100 0 0 0 0-2.200z", hand: "S M5 13l4-9v9M9 8l10 2v9H7l-2-6", note: "S M5 3.500h14v17H5zM8.500 8h7M8.500 12h7M8.500 16h4", therm: "S M12 3a2.200 2.200 0 0 1 2.200 2.200v8.600a4.200 4.200 0 1 1-4.400 0V5.200A2.200 2.200 0 0 1 12 3zM12 9v7", copy: "S M8.500 8.500h11v12h-11zM15.500 8.500v-5h-11v12h4", pencil: "S M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19zM13.500 7l3.500 3.500", trash: "S M4.500 6.500h15M9 6.500V4h6v2.500M6.500 6.500l1 14h9l1-14M10 10.500v6.500M14 10.500v6.500",
  send: "F M21 3L2.800 10.600c-.7.3-.7 1.200 0 1.500l5.400 2 2 5.700c.3.700 1.200.700 1.500.1zM8.600 13L18 6l-7.400 9.200z", crown: "F M3 7.500l4.700 3.700L12 4l4.300 7.200L21 7.500 19.300 19H4.700z", cap: "S M12 5L2.500 9.500 12 14l9.500-4.500zM6.500 11.500V16c1.500 1.500 3.500 2.300 5.500 2.300s4-.8 5.500-2.300v-4.500M21.500 9.500V15", globe: "S M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM3 12h18M12 3c2.500 2.500 3.700 5.600 3.700 9s-1.200 6.500-3.700 9c-2.500-2.500-3.700-5.600-3.700-9S9.500 5.500 12 3z", hex: "F M12 2.500l8.200 4.700v9.600L12 21.500l-8.200-4.700V7.200z", drop: "F M12 2.500c3 4 6.300 8 6.300 12a6.300 6.300 0 0 1-12.600 0c0-4 3.300-8 6.300-12z", tube: "S M9 3h6M10 3v14.500a2 2 0 0 0 4 0V3M10 11h4", bolt: "F M13.500 2.500L4.500 13.500h6l-1 8 9.500-11.500h-6.500z", link: "S M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3A4 4 0 0 0 11 18.700l1-1",
};
const NS = "http://www.w3.org/2000/svg";
export function icon(name, cls = "", color) {
  const svg = document.createElementNS(NS, "svg"), p = document.createElementNS(NS, "path"), d = I[name] || I.info;
  svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", `i ${d[0] === "F" ? "fill" : ""} ${cls}`);
  if (color) svg.style.color = tint(color);
  p.setAttribute("d", d.slice(2)); svg.append(p);
  return svg;
}

// ---- pieces ------------------------------------------------------------------------------
export const section = (title, rows, footer, ic) => {
  const list = [rows].flat(Infinity).filter(Boolean);
  return h("section", { class: "sec" }, title ? h("h3", {}, ic ? icon(ic) : null, title) : null,
    list.length ? h("div", { class: "group" }, list) : null, footer ? h("p", { class: "foot" }, footer) : null);
};
/// One line of a list. `sub` goes under the title, `end` right of it.
export function row(o) {
  const el = h(o.href ? "a" : o.onclick ? "button" : "div", {
    class: "row" + (o.icon || o.lead ? " iconed" : "") + (o.cls ? " " + o.cls : ""), onclick: o.onclick,
    ...(o.href ? { href: o.href, ...(/^(tel|mailto):/.test(o.href) ? {} : { target: "_blank", rel: "noopener noreferrer" }) } : {}) },
    o.lead || (o.icon ? icon(o.icon, "lead", o.tint || "accent") : null),
    h("span", { class: "main" }, h("span", { class: "t" + (o.link ? " link" : ""), style: o.color ? { color: tint(o.color) } : null }, o.title), o.sub ? h("span", { class: "s" }, o.sub) : null),
    o.end != null && o.end !== "" ? h("span", { class: "end" }, o.end) : null,
    o.chev ? icon("right", "chev") : null);
  return el;
}
export const empty = (ic, title, text, action) => h("div", { class: "none" }, icon(ic), h("b", {}, title), text ? h("p", {}, text) : null, action || null);
export const button = (label, onclick, { cls = "", ic, color } = {}) => h("button", { class: "btn " + cls, onclick, style: color ? { "--b": tint(color) } : null }, ic ? icon(ic) : null, label);
export const chips = (items, chosen, pick) => h("div", { class: "chips" }, items.map((c) => h("button", { class: "chip" + (c.id === chosen ? " on" : ""), "aria-pressed": String(c.id === chosen), onclick: () => pick(c.id) }, c.icon ? icon(c.icon) : null, c.name)));
export const segmented = (items, chosen, pick, cls = "") => h("div", { class: "seg " + cls, role: "tablist" }, items.map((c) => h("button", { role: "tab", class: c.id === chosen ? "on" : "", "aria-selected": String(c.id === chosen), onclick: () => pick(c.id) }, c.name)));
export const toggle = (on, change, label) => h("input", { type: "checkbox", class: "switch", role: "switch", "aria-label": label, checked: on, onchange: (e) => change(e.target.checked) });
export const field = (label, input, cls = "") => h("label", { class: "row field " + cls }, h("span", { class: "t" }, label), input);
export function searchBar(placeholder, value, change) {
  const input = h("input", { type: "search", placeholder, "aria-label": placeholder, value, autocomplete: "off", autocapitalize: "none", spellcheck: "false", enterkeyhint: "search",
    oninput: () => { clear.hidden = !input.value; change(input.value); }, onkeydown: (e) => e.key === "Enter" && input.blur() });
  const clear = h("button", { class: "clear", "aria-label": "Clear", hidden: !value, onclick: () => { input.value = ""; clear.hidden = true; change(""); input.focus(); } }, icon("x"));
  return h("div", { class: "search" }, icon("search"), input, clear);
}
/// Long lists: a screenful first, more as you scroll.
export function lazyList(items, draw, { cls = "", step = 40 } = {}) {
  const box = h("div", { class: cls }), mark = h("div", { class: "mark" });
  let i = 0;
  const more = () => { mark.remove(); add(box, items.slice(i, i + step).map(draw)); i += step; if (i < items.length) { box.append(mark); } else eye.disconnect(); };
  const eye = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && more(), { rootMargin: "900px" });
  more();
  if (i < items.length) eye.observe(mark);
  return box;
}

export function toast(msg, bad) {
  if (!msg) return;
  const t = h("div", { class: "toast" + (bad ? " bad" : ""), role: bad ? "alert" : "status" }, msg);
  document.getElementById("toasts").append(t);
  setTimeout(() => t.remove(), bad ? 5000 : 2600);
}
export async function copy(text, what = "Copied") { 
  try { await navigator.clipboard.writeText(text); return toast(what); } catch { /* not there without https */ }
  const t = h("textarea", { value: text, readonly: true, style: { position: "fixed", opacity: 0 } }); document.body.append(t); t.select();
  let ok = false; try { ok = document.execCommand("copy"); } catch { /* old browser */ } t.remove(); toast(ok ? what : "Couldn't copy.", !ok);
}

// ---- layers: pages inside a tab, and sheets over everything --------------------------------------
// The phone's back swipe or button closes the top one.
const tabs = {};                 // id → { name, icon, root, stack: [pages] }
let order = [], current = "", onTab = () => {};
const sheets = [];
const stack = () => tabs[current].stack;
const depth = () => Object.values(tabs).reduce((n, t) => n + t.stack.length - 1, 0) + sheets.length;

window.addEventListener("popstate", () => {
  if (going) { going = false; settle(); return; }
  if (sheets.length) sheets[sheets.length - 1].drop();
  else if (current && stack().length > 1) popPage();
});
// Going back takes the browser a moment. Whatever opens or closes meanwhile is
// added up and done after, so the history always matches what's on screen.
let going = false, owed = 0;
function settle() {
  if (going || !owed) return;
  if (owed < 0) { const n = owed; owed = 0; going = true; history.go(n); } else for (; owed; owed--) history.pushState({ lh: depth() }, "");
}
const entered = () => { owed++; settle(); };
const left = (n = 1) => { owed -= n; settle(); };

export function setupTabs(list, start, changed) {
  order = list; onTab = changed;
  list.forEach((t) => { tabs[t.id] = { ...t, stack: [t.root] }; });
  current = tabs[start] ? start : list[0].id;
}
export function resetLayers() {
  sheets.splice(0).forEach((s) => s.el.remove()); Object.values(tabs).forEach((t) => { t.stack.length = 1; }); document.body.classList.remove("locked");
}
export function selectTab(id) {
  if (id === current) { if (stack().length > 1) { const n = stack().length - 1; stack().length = 1; left(n); drawPage("back"); } else window.scrollTo({ top: 0, behavior: "smooth" }); return; }
  stack().at(-1).scroll = window.scrollY;
  current = id; onTab(id); drawPage();
}
export function push(page) { stack().at(-1).scroll = window.scrollY; stack().push(page); entered(); drawPage("in"); }
function popPage() { stack().pop(); drawPage("back"); }
export const back = () => { left(); popPage(); };

/// A page is { title, large, plain, left(), right(), head(), body() }.
/// `head` (search, filters) is built once and kept; `body` is redrawn with the data.
let els;
export function drawPage(move) {
  const app = document.getElementById("app");
  if (!els || !els.main.isConnected) {
    els = { bar: h("header", { class: "bar" }), head: h("div", { class: "head" }), main: h("main"), tabs: h("nav", { class: "tabs", "aria-label": "Tabs" }) };
    put(app, els.bar, els.head, els.main, els.tabs);
  }
  const p = stack().at(-1);
  document.body.classList.toggle("plain", !!p.plain);
  if (p.head) put(els.head, p.headEl || (p.headEl = p.head())); else put(els.head);
  redraw();
  put(els.tabs, order.map((t) => h("button", { class: "tab" + (t.id === current ? " on" : ""), "aria-current": t.id === current ? "page" : null, onclick: () => selectTab(t.id) }, icon(t.icon), h("span", {}, t.name))));
  window.scrollTo(0, move === "in" ? 0 : p.scroll || 0);
  if (move && !matchMedia("(prefers-reduced-motion: reduce)").matches) els.main.animate([{ transform: `translateX(${move === "in" ? 40 : -24}px)`, opacity: .3 }, { transform: "none", opacity: 1 }], { duration: 220, easing: "cubic-bezier(.2,.8,.2,1)" });
}
/// The page on screen again, with what's known now; its search and scroll stay.
export function redraw() {
  if (!els || !current) return;
  const p = stack().at(-1), title = typeof p.title === "function" ? p.title() : p.title;
  put(els.bar, h("div", { class: "side" }, stack().length > 1 ? h("button", { class: "glass round", "aria-label": "Back", onclick: back }, icon("left")) : p.left ? p.left() : null),
    h("h1", { class: p.large || p.quiet ? "quiet" : "" }, title), h("div", { class: "side right" }, p.right ? p.right() : null));
  put(els.main, p.large ? h("h1", { class: "large" }, title) : null, p.body());
  sheets.forEach((s) => s.live && s.draw());
}
export const glass = (...items) => h("div", { class: "glass pill" }, items.filter(Boolean).map((b) => h("button", { "aria-label": b.label, onclick: b.onclick, class: b.spin ? "spin" : "" }, icon(b.icon))));

/// Opens a sheet: { title, body(close), left, right, live }. A button is { label, onclick, icon, off, strong }.
export function sheet(o) {
  const head = h("div", { class: "shead" }), body = h("div", { class: "sbody" + (o.cls ? " " + o.cls : "") });
  const panel = h("div", { class: "sheet" + (o.full ? " full" : ""), role: "dialog", "aria-modal": "true" }, head, body);
  const el = h("div", { class: "shade", onclick: (e) => e.target === el && s.close() }, panel);
  const btn = (b) => b && h("button", { class: "glass" + (b.icon && !b.label ? " round" : "") + (b.strong ? " strong" : ""), "aria-label": b.aria || b.label, disabled: b.off, onclick: b.onclick || (() => s.close()) }, b.icon ? icon(b.icon) : null, b.label || null);
  const get = (v) => (typeof v === "function" ? v(s) : v);
  const s = {
    el, live: o.live !== false && !o.still,
    draw() { s.bar(); put(body, o.body(s)); },
    bar() { put(head, h("div", { class: "side" }, btn(get(o.left))), h("h2", {}, get(o.title)), h("div", { class: "side right" }, btn(o.right === undefined ? { label: "Done", strong: true } : get(o.right)))); },
    drop() { const i = sheets.indexOf(s); if (i < 0) return; sheets.splice(i, 1); if (!sheets.length) document.body.classList.remove("locked"); el.classList.add("gone"); setTimeout(() => el.remove(), 200); if (o.closed) o.closed(); },
    close() { if (sheets.includes(s)) { left(); s.drop(); } },
  };
  // Pull the top of the sheet down to close it.
  let y0 = null;
  head.addEventListener("touchstart", (e) => { y0 = e.touches[0].clientY; }, { passive: true });
  head.addEventListener("touchmove", (e) => { if (y0 != null) panel.style.transform = `translateY(${Math.max(0, e.touches[0].clientY - y0)}px)`; }, { passive: true });
  head.addEventListener("touchend", (e) => { const d = e.changedTouches[0].clientY - y0; y0 = null; panel.style.transform = ""; if (d > 110) s.close(); });
  sheets.push(s); entered();
  document.body.classList.add("locked"); document.body.append(el);
  s.draw();
  return s;
}

/// The "…" menu under a toolbar button.
export function menu(anchor, items) {
  const r = anchor.getBoundingClientRect();
  const close = () => { veil.remove(); };
  const veil = h("div", { class: "veil", onclick: close }, h("div", { class: "menu", role: "menu", style: { top: r.bottom + 8 + "px", ...(r.left < innerWidth / 2 ? { left: "16px" } : { right: "16px" }) } },
    items.filter(Boolean).map((i) => h("button", { role: "menuitem", class: i.danger ? "danger" : "", onclick: () => { close(); i.onclick(); } }, h("span", { class: "tick" }, i.on ? icon("check") : null), icon(i.icon), i.label))));
  document.body.append(veil);
}
/// An iOS alert. Resolves to true when confirmed.
export const ask = (title, message, ok = "OK", danger = false) => new Promise((done) => {
  const end = (v) => { veil.remove(); done(v); };
  const veil = h("div", { class: "veil dim" }, h("div", { class: "alert", role: "alertdialog", "aria-modal": "true" }, h("b", {}, title), message ? h("p", {}, message) : null,
    h("div", {}, h("button", { onclick: () => end(false) }, "Cancel"), h("button", { class: danger ? "danger" : "strong", onclick: () => end(true) }, ok))));
  document.body.append(veil);
});
