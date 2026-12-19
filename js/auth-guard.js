/* Server-backed authentication guard. The session cookie is HttpOnly and never exposed to JS. */
(function () {
  "use strict";
  var currentUser = null;
  var here = (location.pathname.split("/").pop() || "index.html") + location.search;
  var next = /^[\w.\-\/]+(\?[\w=&.%\-]*)?$/.test(here) && here.indexOf("//") < 0 && here.indexOf(":") < 0 ? here : "index.html";
  var ready = fetch("/api/auth/me", { credentials: "same-origin", cache: "no-store" })
    .then(function (response) {
      if (response.status === 401) {
        location.replace("login.html?next=" + encodeURIComponent(next));
        throw new Error("Authentication required");
      }
      if (!response.ok) throw new Error("Could not verify your FINOVIX session.");
      return response.json();
    })
    .then(function (data) { currentUser = data.user; return currentUser; });
  window.FinovixAuth = {
    ready: ready,
    user: function () { return currentUser; },
    logout: async function () {
      try { await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: "{}" }); } catch (e) {}
      location.replace("login.html");
    },
  };
})();
