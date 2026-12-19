let span = 6,
  filterMonth = current,
  plots = [];
function draw() {
  const css = (k) =>
      getComputedStyle(document.documentElement)
        .getPropertyValue("--" + k)
        .trim(),
    months = Array.from({ length: span }, (_, i) => month(i - span + 1)),
    series = months.map((m) => stats(m));
  function plot(id, labels, sets, ring = false) {
    let el = $("#" + id);
    if (!el) return;
    let tiny = id.startsWith("s"),
      projection = id === "forecast",
      light = document.documentElement.classList.contains("light");
    let datasets = sets.map(([data, color]) => {
      let stroke = css(color),
        fill = el
          .getContext("2d")
          .createLinearGradient(0, 0, 0, tiny ? 43 : 235);
      fill.addColorStop(0, stroke + "65");
      fill.addColorStop(1, stroke + "00");
      return {
        data,
        borderColor: ring ? css("card") : stroke,
        backgroundColor: ring
          ? ["p", "o", "blue", "g", "r"]
              .map(css)
              .concat(["#d8ab63", "#739691", "#94629e"])
          : fill,
        fill: !light && !projection,
        tension: projection ? 0 : light ? 0.1 : 0.38,
        stepped: projection ? "before" : false,
        borderDash: projection && color === "blue" ? [6, 4] : [],
        borderWidth: tiny ? 1.7 : 2.7,
        pointRadius: 0,
        pointHoverRadius: 4,
      };
    });
    plots.push(
      new Chart(el, {
        type: ring ? "doughnut" : "line",
        data: { labels, datasets },
        options: {
          animation: matchMedia("(prefers-reduced-motion: reduce)").matches
            ? false
            : { duration: 550 },
          maintainAspectRatio: false,
          interaction: { mode: ring ? "nearest" : "index", intersect: ring },
          plugins: {
            legend: { display: false },
            tooltip: {
              enabled: !tiny,
              callbacks: {
                label: (c) =>
                  (id === "cash"
                    ? ["Income ", "Expenses "][c.datasetIndex]
                    : projection ? ["Current plan ", "What-if "][c.datasetIndex] : "") + money(c.raw),
              },
            },
          },
          scales: ring
            ? {}
            : {
                x: {
                  display: !tiny,
                  grid: { display: false },
                  ticks: { color: css("mut"), ...(projection ? { maxTicksLimit: 8 } : {}) },
                },
                y: {
                  display: !tiny,
                  beginAtZero: true,
                  border: { display: false, dash: [4, 5] },
                  grid: { color: projection
                    ? ({ tick }) => tick.value === 0 ? css("mut") : css("line")
                    : css("line") },
                  ticks: {
                    maxTicksLimit: 6,
                    color: css("mut"),
                    callback: (n) => (Math.abs(n) >= 1000 ? n / 1000 + "k" : n),
                  },
                },
              },
        },
      }),
    );
  }
  let labels = months.map((m) =>
      new Date(m + "-01T12:00").toLocaleString("en", { month: "short" }),
    ),
    income = series.map((x) => x.income),
    expense = series.map((x) => x.spent),
    by = stats(filterMonth).by;
  plot("cash", labels, [
    [income, "p"],
    [expense, "o"],
  ]);
  plot("trend", labels, [[expense, "p"]]);
  if ($("#forecast")) {
    const { baseline, simulated } = forecastComparison();
    const sets = [[baseline.days.map((day) => day.balance), "p"]];
    if (simulated) sets.push([simulated.days.map((day) => day.balance), "blue"]);
    plot("forecast", baseline.days.map((day) => forecastLabel(day.date)), sets);
  }
  plot(
    "donut",
    by.map((x) => x.name),
    [[by.map((x) => x.amount), "p"]],
    true,
  );
  let list = [...db.tx].sort((a, b) => a.date.localeCompare(b.date)),
    flow = 0;
  [
    list
      .map((x) => (flow += x.amount * (x.type === "Income" ? 1 : -1)))
      .slice(-22),
    income,
    expense,
    db.goal.map((x) => x.saved),
  ].forEach((d, i) =>
    plot(
      "s" + i,
      d.map((_, j) => j),
      [[d, ["p", "g", "o", "blue"][i]]],
    ),
  );
}
