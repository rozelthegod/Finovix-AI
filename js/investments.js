let stockChartInstance = null;
let activeStockSymbol = "RELIANCE";
let activeStockRange = "1M";

const POPULAR_STOCKS = [
  { label: "Reliance", symbol: "RELIANCE" },
  { label: "TCS", symbol: "TCS" },
  { label: "HDFC", symbol: "HDFCBANK" },
  { label: "Infosys", symbol: "INFY" },
  { label: "Nifty 50", symbol: "^NSEI" },
];

const STOCK_RANGES = ["1D", "1W", "1M", "3M", "6M", "1Y"];

function buildStockCardInnerHtml() {
  return (
    '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-bottom:10px;">' +
      '<div>' +
        '<div style="display:flex;align-items:center;gap:6px;">' +
          '<strong id="stock-symbol-title">' + esc(activeStockSymbol) + '</strong>' +
          '<small id="stock-exchange-badge">NSE</small>' +
        '</div>' +
        '<div style="display:flex;align-items:baseline;gap:8px;margin-top:2px;">' +
          '<strong id="stock-live-price" style="font-size:1.3rem;">Loading…</strong>' +
          '<span id="stock-live-change" style="font-size:0.82rem;font-weight:600;"></span>' +
        '</div>' +
      '</div>' +
      '<form id="stock-search-form" style="display:flex;gap:6px;align-items:center;">' +
        '<input id="stock-search-input" type="text" placeholder="Symbol (e.g. TCS)" value="' + esc(activeStockSymbol) + '" style="width:115px;padding:6px 8px;font-size:0.82rem;" />' +
        '<button type="submit" class="primary" style="padding:6px 10px;font-size:0.82rem;">Go</button>' +
      '</form>' +
    '</div>' +
    '<div id="stock-chips" style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:10px;">' +
      POPULAR_STOCKS.map(
        (s) =>
          '<button type="button" data-symbol="' + esc(s.symbol) + '" class="' +
          (s.symbol === activeStockSymbol ? "primary" : "") +
          '" style="padding:4px 9px;font-size:0.76rem;">' + esc(s.label) + '</button>'
      ).join("") +
    '</div>' +
    '<div style="position:relative;height:215px;width:100%;margin:6px 0 10px;">' +
      '<canvas id="stock-chart-canvas"></canvas>' +
    '</div>' +
    '<div id="stock-ranges" style="display:flex;justify-content:space-between;gap:4px;">' +
      STOCK_RANGES.map(
        (tf) =>
          '<button type="button" data-range="' + tf + '" class="' +
          (tf === activeStockRange ? "primary" : "") +
          '" style="flex:1;padding:4px 0;font-size:0.76rem;">' + tf + '</button>'
      ).join("") +
    '</div>'
  );
}

function syncDashboardColumnHeights() {
  const stockCard = document.getElementById("dashboard-stock-card");
  const rowsEl = document.getElementById("rows");
  const leftCard = rowsEl?.closest(".card, article, section");
  if (!stockCard || !leftCard) return;

  if (window.innerWidth <= 900) {
    leftCard.style.minHeight = "";
    leftCard.style.display = "";
    leftCard.style.flexDirection = "";
    rowsEl.style.flex = "";
    rowsEl.style.display = "";
    rowsEl.style.flexDirection = "";
    rowsEl.style.justifyContent = "";
    return;
  }

  const leftTop = leftCard.getBoundingClientRect().top;
  const rightBottom = stockCard.getBoundingClientRect().bottom;
  const targetHeight = Math.round(rightBottom - leftTop);

  if (targetHeight > 200) {
    leftCard.style.display = "flex";
    leftCard.style.flexDirection = "column";
    leftCard.style.minHeight = targetHeight + "px";

    rowsEl.style.flex = "1";
    rowsEl.style.display = "flex";
    rowsEl.style.flexDirection = "column";
    rowsEl.style.justifyContent = "space-between";
  }
}

function mountDashboardStockCard() {
  if (document.getElementById("dashboard-stock-card")) {
    initStockGraph().then(syncDashboardColumnHeights);
    return;
  }

  const quickAskForm = document.getElementById("quick-ask");
  const anchorCard =
    quickAskForm?.closest(".card, article, section") || quickAskForm?.parentElement;
  const targetParent = anchorCard ? null : document.getElementById("view");

  if (!anchorCard && !targetParent) return;

  const wrapper = document.createElement("div");
  wrapper.innerHTML = card("Market candles", buildStockCardInnerHtml());
  const stockCard = wrapper.firstElementChild;
  stockCard.id = "dashboard-stock-card";
  stockCard.style.marginTop = "16px";

  if (anchorCard) {
    anchorCard.insertAdjacentElement("afterend", stockCard);
  } else {
    targetParent.appendChild(stockCard);
  }

  if (typeof ResizeObserver !== "undefined") {
    const observer = new ResizeObserver(() => syncDashboardColumnHeights());
    observer.observe(stockCard);
  }
  window.addEventListener("resize", syncDashboardColumnHeights);

  initStockGraph().then(syncDashboardColumnHeights);
}

function investments() {
  let cost = sum(db.asset),
    value = sum(db.asset, "value"),
    groups = [...new Set(db.asset.map((x) => x.category))];

  return (
    card("Market candles", buildStockCardInnerHtml()) +
    card(
      "Manual portfolio",
      "<strong>" +
        money(value) +
        "</strong><p>Invested " +
        money(cost) +
        " · Gain / loss " +
        money(value - cost) +
        " · Return " +
        (cost ? (((value - cost) / cost) * 100).toFixed(2) + "%" : "—") +
        "</p>" +
        groups
          .map((k) => {
            let n = sum(
              db.asset.filter((x) => x.category === k),
              "value",
            );
            return (
              line(esc(k), (value ? (n / value) * 100 : 0).toFixed(1) + "%") +
              progress(n, value)
            );
          })
          .join(""),
    ) +
    card(
      "Holdings",
      db.asset
        .map((x, i) =>
          line(
            esc(x.title) +
              "<small>" +
              esc(x.category) +
              " · " +
              x.date +
              "</small>",
            '<div class="actions">' +
              money(x.amount) +
              " → " +
              money(x.value) +
              btn("Edit", "asset:" + i, "link") +
              "</div>",
          ),
        )
        .join("") +
        "<p>Values are entered manually and tracked separately from cash.</p>",
    )
  );
}

async function initStockGraph() {
  const canvas = document.getElementById("stock-chart-canvas");
  if (!canvas) return;

  const titleEl = document.getElementById("stock-symbol-title");
  const badgeEl = document.getElementById("stock-exchange-badge");
  const priceEl = document.getElementById("stock-live-price");
  const changeEl = document.getElementById("stock-live-change");
  const formEl = document.getElementById("stock-search-form");
  const inputEl = document.getElementById("stock-search-input");

  function syncButtons() {
    document.querySelectorAll("#stock-chips button").forEach((b) => {
      b.className = b.dataset.symbol === activeStockSymbol ? "primary" : "";
    });
    document.querySelectorAll("#stock-ranges button").forEach((b) => {
      b.className = b.dataset.range === activeStockRange ? "primary" : "";
    });
  }

  async function loadChart() {
    if (changeEl) {
      changeEl.textContent = "Updating…";
      changeEl.style.color = "";
    }
    try {
      const res = await fetch(
        `/api/stocks/candles?symbol=${encodeURIComponent(activeStockSymbol)}&range=${encodeURIComponent(activeStockRange)}`
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load stock chart");

      const candles = data.candles || [];
      const isUp = data.change >= 0;
      const headerColor = isUp ? "#1E8E5A" : "#E05252";
      const sign = isUp ? "+" : "";

      if (titleEl) titleEl.textContent = data.symbol;
      if (badgeEl) badgeEl.textContent = data.ticker.startsWith("^") ? "INDEX" : "NSE";
      if (priceEl) priceEl.textContent = `₹${data.currentPrice.toLocaleString("en-IN")}`;
      if (changeEl) {
        changeEl.textContent = `${sign}₹${data.change.toLocaleString("en-IN")} (${sign}${data.changePercent}%)`;
        changeEl.style.color = headerColor;
      }

      const labels = candles.map((c) => {
        const d = new Date(c.time);
        return activeStockRange === "1D"
          ? d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })
          : d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
      });

      // Floating bar [lowBody, highBody] for each candle
      const bodyRanges = candles.map((c) => {
        const lowBody = Math.min(c.open, c.close);
        const highBody = Math.max(c.open, c.close);
        // Ensure flat (doji) candles still render a visible horizontal tick
        return highBody === lowBody ? [lowBody, lowBody + 0.05] : [lowBody, highBody];
      });

      const candleColors = candles.map((c) =>
        c.close >= c.open ? "#1E8E5A" : "#E05252"
      );

      // Custom plugin to draw high-to-low wicks behind/through each candle body
      const wickPlugin = {
        id: "candlestickWicks",
        afterDatasetsDraw(chart) {
          const { ctx, scales } = chart;
          const meta = chart.getDatasetMeta(0);
          const yScale = scales.y;
          if (!meta || !yScale) return;

          ctx.save();
          ctx.lineWidth = 1.4;
          candles.forEach((c, idx) => {
            const bar = meta.data[idx];
            if (!bar) return;
            const yHigh = yScale.getPixelForValue(c.high);
            const yLow = yScale.getPixelForValue(c.low);
            ctx.strokeStyle = c.close >= c.open ? "#1E8E5A" : "#E05252";
            ctx.beginPath();
            ctx.moveTo(bar.x, yHigh);
            ctx.lineTo(bar.x, yLow);
            ctx.stroke();
          });
          ctx.restore();
        },
      };

      if (stockChartInstance) {
        stockChartInstance.destroy();
      }

      stockChartInstance = new Chart(canvas.getContext("2d"), {
        type: "bar",
        data: {
          labels,
          datasets: [
            {
              label: `${data.symbol} OHLC`,
              data: bodyRanges,
              backgroundColor: candleColors,
              borderColor: candleColors,
              borderWidth: 1,
              borderSkipped: false,
              barPercentage: 0.65,
              categoryPercentage: 0.85,
            },
          ],
        },
        plugins: [wickPlugin],
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: "index", intersect: false },
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: (ctx) => {
                  const c = candles[ctx.dataIndex];
                  if (!c) return "";
                  return [
                    ` Open:  ₹${c.open.toLocaleString("en-IN")}`,
                    ` High:  ₹${c.high.toLocaleString("en-IN")}`,
                    ` Low:   ₹${c.low.toLocaleString("en-IN")}`,
                    ` Close: ₹${c.close.toLocaleString("en-IN")}`,
                  ];
                },
              },
            },
          },
          scales: {
            x: {
              grid: { display: false },
              ticks: { maxTicksLimit: 5, font: { size: 10 } },
            },
            y: {
              position: "right",
              beginAtZero: false,
              grid: { color: "rgba(128, 128, 128, 0.14)" },
              ticks: {
                font: { size: 10 },
                callback: (val) => `₹${val.toLocaleString("en-IN")}`,
              },
            },
          },
        },
      });

      if (Array.isArray(plots)) {
        plots.push(stockChartInstance);
      }
    } catch (err) {
      if (priceEl) priceEl.textContent = "Unavailable";
      if (changeEl) {
        changeEl.textContent = err.message;
        changeEl.style.color = "#E05252";
      }
    }
  }

  if (formEl) {
    formEl.onsubmit = (e) => {
      e.preventDefault();
      const val = inputEl.value.trim().toUpperCase();
      if (!val) return;
      activeStockSymbol = val;
      syncButtons();
      loadChart();
    };
  }

  document.querySelectorAll("#stock-chips button").forEach((btn) => {
    btn.onclick = () => {
      activeStockSymbol = btn.dataset.symbol;
      if (inputEl) inputEl.value = activeStockSymbol;
      syncButtons();
      loadChart();
    };
  });

  document.querySelectorAll("#stock-ranges button").forEach((btn) => {
    btn.onclick = () => {
      activeStockRange = btn.dataset.range;
      syncButtons();
      loadChart();
    };
  });

  syncButtons();
  await loadChart();
}