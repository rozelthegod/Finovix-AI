/* FINOVIX login - theme bridge.
 * Reads the theme the main app saved (same browser storage), applies it to the login page,
 * and writes changes back in the same shape so the dashboard follows the login page too.
 *
 * If your app stores its theme under a specific key, put it first in KEYS below.
 * Any theme name containing "light" renders light; every other name renders dark.
 */
(function () {
  "use strict";
  var KEYS = ["finovix-theme", "finovix.theme", "finovixTheme", "theme"];
  var LIGHT = /light|day|white/i;
  var root = document.documentElement;

  function candidateKeys() {
    var out = KEYS.slice();
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (/theme/i.test(k) && out.indexOf(k) < 0) out.push(k);
      }
    } catch (e) {}
    return out;
  }

  function parse(raw) {
    if (raw == null) return null;
    try {
      var v = JSON.parse(raw);
      if (typeof v === "string") return v;
      if (v && typeof v === "object") return v.theme || v.mode || v.name || null;
    } catch (e) {}
    return String(raw);
  }

  function stored() {
    try {
      var ks = candidateKeys();
      for (var i = 0; i < ks.length; i++) {
        var raw = localStorage.getItem(ks[i]);
        var v = parse(raw);
        if (v) return { key: ks[i], raw: raw, value: v };
      }
    } catch (e) {}
    return null;
  }

  function resolve(value) {
    if (!value) return "dark"; // FINOVIX is dark-first (#080d18) when nothing is saved
    if (value === "system" || value === "auto") {
      return window.matchMedia && matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
    }
    return LIGHT.test(value) ? "light" : "dark";
  }

  function apply(value) {
    var mode = resolve(value);
    root.setAttribute("data-theme", mode);
    root.style.colorScheme = mode;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", mode === "light" ? "#f6f6f3" : "#000000");
    window.dispatchEvent(new CustomEvent("finovix-theme", { detail: mode }));
    return mode;
  }

  function get() {
    var s = stored();
    return resolve(s && s.value);
  }

  function set(mode) {
    var s = stored();
    var key = s ? s.key : KEYS[0];
    var out = mode;
    try {
      var obj = s && JSON.parse(s.raw);
      if (obj && typeof obj === "object") {
        var field = "theme" in obj ? "theme" : "mode" in obj ? "mode" : "name" in obj ? "name" : "theme";
        obj[field] = mode;
        out = JSON.stringify(obj);
      } else if (s && /^\s*"/.test(s.raw)) {
        out = JSON.stringify(mode);
      }
    } catch (e) {}
    try { localStorage.setItem(key, out); } catch (e) {}
    return apply(mode);
  }

  window.FinovixTheme = {
    get: get,
    set: set,
    toggle: function () { return set(get() === "light" ? "dark" : "light"); },
  };

  apply((stored() || {}).value);

  window.addEventListener("storage", function (e) {
    if (!e.key || /theme/i.test(e.key)) apply((stored() || {}).value);
  });
  if (window.matchMedia) {
    var mq = matchMedia("(prefers-color-scheme: light)");
    var onChange = function () { var s = stored(); if (s && /^(system|auto)$/.test(s.value)) apply(s.value); };
    if (mq.addEventListener) mq.addEventListener("change", onChange);
  }
})();
