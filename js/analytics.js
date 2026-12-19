const now = new Date(),
  iso = (d) =>
    [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0"),
    ].join("-"),
  today = iso(now),
  month = (n = 0) =>
    iso(new Date(now.getFullYear(), now.getMonth() + n, 1)).slice(0, 7),
  current = month(),
  cats = [
    "Food",
    "Shopping",
    "Transport",
    "Entertainment",
    "Education",
    "Healthcare",
    "Bills",
    "Others",
  ],
  sum = (a, k = "amount") =>
    Math.round(a.reduce((s, x) => s + x[k], 0) * 100) / 100,
  money = (n) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: db.currency,
      maximumFractionDigits: Number.isInteger(n) ? 0 : 2,
    }).format(n);
function stats(m = "", through = today) {
  let rows = db.tx.filter((x) => x.date.startsWith(m) && x.date <= through),
    out = rows.filter((x) => x.type === "Expense"),
    income = sum(rows.filter((x) => x.type === "Income")),
    spent = sum(out);
  return {
    income,
    spent,
    net: income - spent,
    out,
    by: cats
      .map((name) => ({
        name,
        amount: sum(out.filter((x) => x.category === name)),
      }))
      .sort((a, b) => b.amount - a.amount),
  };
}
function card(title, content, action = "") {
  return (
    '<article><div class="row"><h2>' +
    title +
    "</h2>" +
    action +
    "</div>" +
    content +
    "</article>"
  );
}
function canvas(id) {
  return '<div class="plot"><canvas id="' + id + '"></canvas></div>';
}
function cashChart() {
  return card(
    "Cash flow",
    '<div class="legend"><i></i> Income &nbsp; <i></i> Expenses</div>' +
      canvas("cash"),
    '<select aria-label="Chart range" id="range">' +
      [3, 6, 12]
        .map(
          (n) =>
            '<option value="' +
            n +
            '" ' +
            (span === n ? "selected" : "") +
            ">Last " +
            n +
            " months</option>",
        )
        .join("") +
      "</select>",
  );
}
function scoreCard() {
  let s = health();
  return card(
    "Financial health",
    '<div class="gauge"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="51"/><circle pathLength="100" stroke-dasharray="' +
      s.total +
      ' 100" cx="60" cy="60" r="51"/></svg><div><strong>' +
      s.total +
      "</strong><small>out of 100</small></div></div><center><b>" +
      s.rating +
      "</b><p>" +
      s.tip +
      "</p></center>",
    btn("ⓘ", "score", "plain", "Explain score"),
  );
}
function dashboard() {
  let a = stats(current),
    b = stats(month(-1)),
    balance = stats().net,
    saved = sum(db.goal, "saved");
  return (
    '<section class="metrics">' +
    ["Total balance", "Monthly income", "Monthly expenses", "Total savings"]
      .map((t, i) => {
        let n = [balance, a.income, a.spent, saved][i],
          old = [balance - a.net, b.income, b.spent, sum(db.goal, "prior")][i],
          delta = old ? ((n - old) * 100) / Math.abs(old) : null;
        return (
          '<article style="--c:var(--' +
          ["p", "g", "o", "blue"][i] +
          ')"><div class="actions"><span class="tile">' +
          icon([2, 15, 16, 5][i]) +
          "</span>" +
          t +
          "</div><strong>" +
          money(n) +
          '</strong><small><em class="' +
          (n < old !== (i === 2) ? "bad" : "") +
          '">' +
          (delta === null
            ? "—"
            : (delta >= 0 ? "↗ " : "↘ ") + Math.abs(delta).toFixed(1) + "%") +
          '</em> vs last month</small><div class="spark"><canvas id="s' +
          i +
          '"></canvas></div></article>'
        );
      })
      .join("") +
    '</section><section class="split"><div>' +
    cashChart() +
    card(
      "Recent transactions",
      ledger(true),
      btn("View all →", "go1", "link"),
    ) +
    "</div><div>" +
    card(
      "30-day cash flow forecast",
      "<p>" + forecastSummary(forecastComparison(null).baseline) + "</p>",
      btn("Open forecast", "go" + forecastPage, "link"),
    ) +
    copilotCard() +
    "</div></section>"
  );
}
function analytics() {
  return (
    cashChart() +
    '<section class="pair">' +
    card(
      "Spending by category",
      canvas("donut") +
        stats(filterMonth)
          .by.map((x) => line(x.name, money(x.amount)))
          .join(""),
      '<input aria-label="Analysis month" id="period" type="month" value="' +
        filterMonth +
        '">',
    ) +
    card("Monthly spending", canvas("trend") + comparison()) +
    "</section>"
  );
}
function line(a, b) {
  return '<div class="row item"><div>' + a + "</div><div>" + b + "</div></div>";
}
