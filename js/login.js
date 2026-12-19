/* FINOVIX cloud login. Authentication and password verification are handled by the server. */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  var form = $("#form"), tabs = document.querySelector(".tabs");
  var el = {
    name: $("#name"), phone: $("#phone"), pw: $("#password"), remember: $("#remember"),
    error: $("#error"), submit: $("#submit"), title: $("#title"), sub: $("#sub"),
    fName: $("#f-name"), meter: $("#meter"), strength: $("#strength"), peek: $("#peek"),
  };
  var mode = "signin", failures = 0, lockedUntil = 0;

  function normPhone(v) {
    var d = String(v).replace(/\D/g, "");
    if (d.length === 12 && d.indexOf("91") === 0) d = d.slice(2);
    if (d.length === 11 && d.charAt(0) === "0") d = d.slice(1);
    return d;
  }
  function fmtPhone(d) { return d.length > 5 ? d.slice(0, 5) + " " + d.slice(5, 10) : d; }
  el.phone.addEventListener("input", function () {
    var d = normPhone(el.phone.value).slice(0, 10);
    el.phone.value = fmtPhone(d);
  });

  function setError(msg, field) {
    el.error.textContent = msg || "";
    [el.name, el.phone, el.pw].forEach(function (i) { i.removeAttribute("aria-invalid"); });
    if (field) { field.setAttribute("aria-invalid", "true"); field.focus(); }
  }
  function setMode(next, focus) {
    mode = next;
    var up = mode === "signup";
    tabs.classList.toggle("up", up);
    $("#tab-signin").setAttribute("aria-selected", String(!up));
    $("#tab-signup").setAttribute("aria-selected", String(up));
    $("#tab-signin").tabIndex = up ? -1 : 0;
    $("#tab-signup").tabIndex = up ? 0 : -1;
    el.fName.hidden = !up;
    el.meter.hidden = !up; el.strength.hidden = !up;
    el.title.textContent = up ? "Start your money plan" : "Welcome back";
    el.sub.textContent = up ? "Create your secure FINOVIX account." : "Sign in to your personal finance workspace.";
    el.submit.firstElementChild.textContent = up ? "Create account" : "Sign in";
    el.pw.autocomplete = up ? "new-password" : "current-password";
    $("#forgot").hidden = up;
    setError("");
    if (focus) (up ? el.name : el.phone).focus();
  }
  function score(p) {
    var s = 0;
    if (p.length >= 8) s++;
    if (p.length >= 12) s++;
    if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++;
    if (/\d/.test(p) && /[^A-Za-z0-9]/.test(p)) s++;
    return Math.min(s, 4);
  }
  el.pw.addEventListener("input", function () {
    if (mode !== "signup") return;
    var s = el.pw.value ? Math.max(1, score(el.pw.value)) : 0;
    var bar = el.meter.firstElementChild;
    bar.style.width = s * 25 + "%";
    bar.style.background = ["var(--danger)", "var(--danger)", "var(--warn)", "var(--ok)", "var(--ok)"][s];
    el.strength.textContent = el.pw.value ? ["", "Weak. Try a longer phrase.", "Fair. Add length or mixed case.", "Good.", "Strong."][s] : "";
  });
  el.peek.addEventListener("click", function () {
    var show = el.pw.type === "password";
    el.pw.type = show ? "text" : "password";
    el.peek.textContent = show ? "Hide" : "Show";
    el.peek.setAttribute("aria-pressed", String(show));
    el.peek.setAttribute("aria-label", show ? "Hide password" : "Show password");
  });
  tabs.addEventListener("click", function (e) {
    var b = e.target.closest("button[data-mode]");
    if (b) setMode(b.dataset.mode, true);
  });
  tabs.addEventListener("keydown", function (e) {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      var next = mode === "signin" ? "signup" : "signin";
      setMode(next, false);
      $("#tab-" + next).focus();
    }
  });

  function busy(on) {
    el.submit.disabled = on;
    el.submit.firstElementChild.textContent = on ? "One moment…" : mode === "signup" ? "Create account" : "Sign in";
  }
  async function api(path, payload) {
    var response = await fetch(path, {
      method: "POST", credentials: "same-origin", cache: "no-store",
      headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload || {}),
    });
    var data = {};
    try { data = await response.json(); } catch (e) {}
    if (!response.ok) throw new Error(data.error || "Unable to complete this request. Please try again.");
    return data;
  }
  function nextUrl() {
    var n = new URLSearchParams(location.search).get("next") || "";
    return /^[\w.\-\/]+(\?[\w=&.%\-]*)?$/.test(n) && n.indexOf("//") < 0 && n.indexOf(":") < 0 ? n : "index.html";
  }
  function enter() { location.replace(nextUrl()); }

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    setError("");
    var phone = normPhone(el.phone.value), pw = el.pw.value, name = el.name.value.trim();
    if (mode === "signup" && !name) return setError("Tell us what to call you.", el.name);
    if (!/^[6-9]\d{9}$/.test(phone)) return setError("Enter a valid 10-digit mobile number.", el.phone);
    if (mode === "signup" && (pw.length < 8 || pw.length > 128)) return setError("Use a password between 8 and 128 characters.", el.pw);
    if (!pw) return setError("Enter your password.", el.pw);
    var wait = lockedUntil - Date.now();
    if (mode === "signin" && wait > 0) return setError("Too many attempts. Try again in " + Math.ceil(wait / 1000) + " seconds.");
    busy(true);
    try {
      await api(mode === "signup" ? "/api/auth/signup" : "/api/auth/signin", {
        name: name, phone: phone, password: pw, remember: el.remember.checked,
      });
      failures = 0;
      enter();
    } catch (err) {
      if (mode === "signin" && /don't match|do not match/i.test(err.message)) {
        failures++;
        if (failures >= 5) { lockedUntil = Date.now() + 30000; failures = 0; }
      }
      setError(err.message || "Something went wrong. Please try again.");
      if (mode === "signup" && /already exists/i.test(err.message)) setMode("signin", false);
      el.pw.select();
    } finally { busy(false); }
  });

  $("#guest").addEventListener("click", async function () {
    var button = $("#guest");
    button.disabled = true;
    try { await api("/api/auth/guest", {}); enter(); }
    catch (err) { setError(err.message); button.disabled = false; }
  });
  $("#forgot").addEventListener("click", async function () {
    try {
      var response = await fetch("/api/auth/forgot", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ phone: normPhone(el.phone.value) }) });
      var data = await response.json();
      setError(data.error || "Password recovery is not configured yet.");
    } catch (err) { setError("Password recovery is temporarily unavailable."); }
  });

  var themeBtn = $("#theme");
  function syncThemeBtn() {
    var light = window.FinovixTheme && window.FinovixTheme.get() === "light";
    themeBtn.setAttribute("aria-label", light ? "Switch to dark theme" : "Switch to light theme");
    themeBtn.title = themeBtn.getAttribute("aria-label");
  }
  themeBtn.addEventListener("click", function () { window.FinovixTheme.toggle(); });
  window.addEventListener("finovix-theme", syncThemeBtn);
  syncThemeBtn();

  function inr(n) {
    if (n >= 1e7) return "₹" + (n / 1e7).toFixed(2) + " crore";
    if (n >= 1e5) return "₹" + (n / 1e5).toFixed(1) + " lakh";
    return "₹" + Math.round(n).toLocaleString("en-IN");
  }
  var RATE = 0.12 / 12, MONTHS = 120, MAX_MONTHLY = 25000;
  function fv(monthly, m) { return monthly * ((Math.pow(1 + RATE, m) - 1) / RATE); }
  var slider = $("#slider"), curve = $("#curve"), put = $("#put"), area = $("#area");
  var topValue = fv(MAX_MONTHLY, MONTHS);
  function drawChart() {
    var monthly = Number(slider.value), W = 320, H = 120, pts = [], base = [];
    for (var m = 0; m <= MONTHS; m += 6) {
      var x = (m / MONTHS) * W;
      pts.push([x, H - 4 - (fv(monthly, m) / topValue) * (H - 10)]);
      base.push([x, H - 4 - ((monthly * m) / topValue) * (H - 10)]);
    }
    function line(a) { return a.map(function (p, i) { return (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1); }).join(" "); }
    curve.setAttribute("d", line(pts)); put.setAttribute("d", line(base));
    area.setAttribute("d", line(pts) + " L" + W + " " + H + " L0 " + H + " Z");
    $("#amount").textContent = "₹" + monthly.toLocaleString("en-IN");
    $("#future").textContent = inr(fv(monthly, MONTHS));
    $("#put-total").textContent = inr(monthly * MONTHS);
  }
  slider.addEventListener("input", drawChart); drawChart(); curve.classList.add("draw");

  var tips = [
    "Pay yourself first. Move savings out the day your income lands, then spend what is left.",
    "A simple split to start with: 50% needs, 30% wants, 20% savings. Adjust it to your life.",
    "Build an emergency fund of three to six months of expenses before chasing higher returns.",
    "What you record, you can budget. Small daily purchases are usually where the leaks hide.",
    "Wait 48 hours before any unplanned purchase. Most urges fade, and the money stays.",
  ];
  var tipText = $("#tip-text"), dots = $("#tip-dots"), ti = 0, timer;
  tips.forEach(function () { dots.appendChild(document.createElement("i")); });
  function showTip(i) {
    ti = (i + tips.length) % tips.length;
    tipText.classList.add("out");
    setTimeout(function () {
      tipText.textContent = tips[ti]; tipText.classList.remove("out");
      Array.prototype.forEach.call(dots.children, function (d, j) { d.classList.toggle("on", j === ti); });
    }, 300);
  }
  Array.prototype.forEach.call(dots.children, function (d, j) { d.classList.toggle("on", j === 0); });
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) timer = setInterval(function () { showTip(ti + 1); }, 7000);

  (async function boot() {
    if (new URLSearchParams(location.search).get("logout")) {
      try { await api("/api/auth/logout", {}); } catch (e) {}
    } else {
      try {
        var response = await fetch("/api/auth/me", { credentials: "same-origin", cache: "no-store" });
        if (response.ok) { enter(); return; }
      } catch (e) {}
    }
    setMode("signin", false);
  })();
})();
