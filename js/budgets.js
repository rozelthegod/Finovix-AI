function progress(value, total) {
  let pct = total ? (value / total) * 100 : 0;
  return (
    '<div class="track"><div style="width:' +
    Math.min(100, pct) +
    '%"></div></div>'
  );
}
function limits() {
  let a = stats(current);
  return db.budget
    .map((x, i) => {
      let used = a.by.find((y) => y.name === x.category).amount,
        pct = (used / x.amount) * 100;
      return { ...x, i, used, pct, level: [100, 90, 75].find((n) => pct >= n) };
    })
    .sort((a, b) => b.pct - a.pct);
}
function budgetCard() {
  return card(
    "Monthly budgets",
    "<p>Limits renew each month.</p>" +
      limits()
        .map(
          (x) =>
            '<div class="item" style="--c:var(--' +
            (x.pct >= 90 ? "r" : x.level ? "o" : "p") +
            ')"><div class="row"><b>' +
            x.category +
            "</b>" +
            money(x.used) +
            " / " +
            money(x.amount) +
            btn("Edit", "budget:" + x.i, "link") +
            "</div>" +
            progress(x.used, x.amount) +
            "<small>" +
            Math.floor(x.pct) +
            "% used · " +
            money(Math.abs(x.amount - x.used)) +
            (x.pct > 100 ? " over" : " remaining") +
            (x.level ? " · " + x.level + "% threshold reached" : "") +
            "</small></div>",
        )
        .join(""),
    db.budget.length < 8 ? btn("+ Add budget", "budget", "link") : "",
  );
}
