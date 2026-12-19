const pages = [
    "Dashboard",
    "Transactions",
    "My Plans",
    "Spending Analytics",
    "FinoChat",
    "Savings Goals",
    "Investment Insights",
    "Notifications",
    "Settings",
    "Profile",
    "Cash Flow Forecast",
  ],
  systemTheme = matchMedia("(prefers-color-scheme: light)");
let page = 0;
function shell() {
  let light =
    db.theme === "Light" || (db.theme === "System" && systemTheme.matches);
  document.documentElement.classList.toggle("light", light);
  document.body.dataset.page = String(page);

  // Keep the primary sidebar focused on the five destinations shown in the reference UI.
  const primary = [0, 2, 4, 5, 6];
  $("nav").innerHTML = primary
    .map((i) =>
      '<a class="' +
      (page === i ? "active" : "") +
      '" href="#' +
      i +
      '">' +
      (i === 2
        ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 3v18M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>'
        : i === 4
          ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-4-.9L3 21l1.9-5.5a9 9 0 0 1-.9-4A8.5 8.5 0 0 1 12.5 3H13a8.5 8.5 0 0 1 8 8.5Z"/></svg>'
          : i === 5
            ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>'
            : icon(i)) +
      pages[i] +
      "</a>",
    )
    .join("");

  const dateText = now.toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const initials = db.name
    .split(/ +/)
    .map((x) => x[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  $("header").innerHTML =
    btn(icon(10), "menu", "plain mobile-menu", "Toggle navigation") +
    '<div class="page-heading"><h1>' +
    pages[page] +
    "</h1><p>" +
    dateText +
    '</p></div><div class="header-actions">' +
    btn(
      icon(light ? 12 : 13),
      "theme",
      "plain header-icon theme-control",
      "Toggle theme",
    ) +
    btn(
      icon(7),
      "go7",
      "plain header-icon notification-control " + (alerts().length ? "dot" : ""),
      "Notifications",
    ) +
    '<div class="account"><button type="button" class="plain user-trigger" data-act="user" aria-expanded="false" aria-haspopup="true">' +
    '<span class="avatar">' +
    esc(initials) +
    '</span><span class="user-meta"><b>' +
    esc(db.name) +
    "</b><small>Demo Workspace</small></span>" +
    icon(17) +
    '</button><div id="account-links" class="account-links" role="menu">' +
    btn(icon(9) + "Profile", "go9", "dropdown-item", "Profile") +
    btn(icon(11) + "Search", "search", "dropdown-item", "Search") +
    btn(icon(1) + "Transactions", "go1", "dropdown-item", "Transactions") +
    btn(icon(3) + "Spending Analytics", "go3", "dropdown-item", "Spending Analytics") +
    btn(icon(3) + "Cash Flow Forecast", "go10", "dropdown-item", "Cash Flow Forecast") +
    btn(icon(8) + "Settings", "go8", "dropdown-item", "Settings") +
    btn(icon(15) + "Sign out", "logout", "dropdown-item", "Sign out") +
    "</div></div></div>";
}
$("nav").addEventListener("click", (e) => {
  if (innerWidth <= 1000 && e.target.closest("a"))
    document.body.classList.remove("fold");
});
