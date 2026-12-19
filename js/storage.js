const key = "finovix.v2",
  types = ["Income", "Expense"],
  currencies = ["INR", "USD", "EUR", "GBP"],
  themes = ["Dark", "Light", "System"];
function demo() {
  let tx = [];
  for (let i = -11; i <= 0; i++) {
    let factor = [
      0.78, 0.91, 0.8, 0.99, 0.88, 1.03, 0.82, 1.06, 0.93, 1.15, 0.94, 1,
    ][i + 11];
    function add(
      title,
      category,
      amount,
      day,
      type = "Expense",
      repeat = false,
    ) {
      tx.push({
        title,
        category,
        amount,
        date:
          month(i) +
          "-" +
          String(Math.min(day, i ? 28 : now.getDate())).padStart(2, "0"),
        type,
        repeat,
      });
    }
    add("Studio salary", "Salary", Math.round(78000 * factor), 1, "Income");
    add(
      "Freelance design",
      "Freelance",
      Math.round(14500 * factor),
      10,
      "Income",
    );
    [
      "Apartment rent",
      "Metro pass",
      "Coursera",
      "Netflix",
      "Apollo Pharmacy",
      "Amazon",
      "Electricity",
      "Uber",
      "Zomato",
      "Weekend brunch",
      "Myntra",
      "Spotify",
      "Swiggy",
    ].forEach((t, j) =>
      add(
        t,
        cats[[6, 2, 4, 3, 5, 1, 6, 2, 0, 0, 1, 3, 0][j]],
        Math.round(
          [
            18000, 1400, 2400, 649, 960, 4360, 2350, 480, 850, 1920, 3290, 119,
            620,
          ][j] * (i ? 2 - factor + 0.08 * Math.sin(j + i) : 1),
        ),
        j + 2,
        "Expense",
        [0, 3, 11].includes(j),
      ),
    );
  }
  tx.push({
    title: "Transfer to separate savings account",
    category: "Others",
    amount: sum(tx.filter((x) => x.type === "Income")) -
      sum(tx.filter((x) => x.type === "Expense")) - 12000,
    date: today,
    type: "Expense",
    repeat: false,
  });
  return {
    theme: "Dark",
    currency: "INR",
    name: "Arjun Mehta",
    tx,
    plan: [
      { title: "Laptop deposit", amount: 5000, type: "Expense", date: forecastDate(2) },
      { title: "Rent payment", amount: 9000, type: "Expense", date: forecastDate(4) },
      { title: "Payday", amount: 78000, type: "Income", date: forecastDate(8) },
    ],
    budget: cats.map((category, i) => ({
      category,
      amount: [4000, 8500, 4000, 2100, 5000, 3000, 26000, 2000][i],
    })),
    goal: ["Vacation", "Laptop", "Education", "Emergency fund"].map(
      (title, i) => ({
        title,
        amount: [40000, 98000, 85000, 160000][i],
        saved: [16500, 54200, 32000, 82500][i],
        prior: [14000, 51000, 30000, 78000][i],
        pace: 3000,
      }),
    ),
    asset: [
      {
        title: "Index fund",
        category: "Equity",
        date: month(-6) + "-01",
        amount: 80000,
        value: 86400,
      },
      {
        title: "Gold",
        category: "Commodity",
        date: month(-4) + "-01",
        amount: 35000,
        value: 36700,
      },
    ],
    period: current,
  };
}
const validText = (x) => typeof x === "string" && x.trim() && x.length <= 90,
  positive = (x) =>
    Number.isFinite(x) &&
    x >= 0.01 &&
    x <= 1e12 &&
    Math.abs(x * 100 - Math.round(x * 100)) < 0.02,
  calendarDate = (x) =>
    typeof x === "string" &&
    /^\d{4}-\d\d-\d\d$/.test(x) &&
    iso(new Date(x + "T12:00")) === x,
  dateOK = (x) => calendarDate(x) && x <= today;
function valid(d) {
  return (
    d &&
    themes.includes(d.theme) &&
    currencies.includes(d.currency) &&
    validText(d.name) &&
    /^\d{4}-\d\d$/.test(d.period) &&
    ["tx", "goal", "asset", "budget"].every(
      (k) =>
        Array.isArray(d[k]) &&
        d[k].every(
          (x) =>
            positive(x.amount) &&
            (k === "budget"
              ? cats.includes(x.category)
              : validText(x.title) &&
                (k === "goal"
                  ? (positive(x.saved) || x.saved === 0) &&
                    x.saved <= x.amount &&
                    positive(x.pace) &&
                    (positive(x.prior) || x.prior === 0)
                  : dateOK(x.date) &&
                    validText(x.category) &&
                    (k === "asset"
                      ? positive(x.value) || x.value === 0
                      : types.includes(x.type) &&
                      validText(x.category) &&
                        typeof x.repeat === "boolean"))),
        ),
    ) &&
    new Set(d.budget.map((x) => x.category)).size === d.budget.length &&
    (!Object.hasOwn(d, "plan") ||
      (Array.isArray(d.plan) && d.plan.every((x) =>
        x && validText(x.title) && positive(x.amount) &&
        types.includes(x.type) && calendarDate(x.date),
      )))
  );
}
let db = demo(), loadError = false, cloudBootstrapped = false;
let cloudSaveQueue = Promise.resolve();

function makeEmptyState(name) {
  const data = demo();
  data.name = typeof name === "string" && name.trim() ? name.trim().slice(0, 90) : "FINOVIX User";
  data.tx = [];
  data.plan = [];
  data.budget = [];
  data.goal = [];
  data.asset = [];
  data.period = current;
  return data;
}

async function sendCloudState(data) {
  const response = await fetch("/api/data", {
    method: "PUT",
    credentials: "same-origin",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ data }),
  });
  if (response.status === 401) {
    location.replace("login.html");
    throw new Error("Your FINOVIX session has expired. Sign in again.");
  }
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    throw new Error(result.error || "Cloud save failed");
  }
}

const cloudStateReady = (async () => {
  const user = await window.FinovixAuth.ready;
  const response = await fetch("/api/data", { credentials: "same-origin", cache: "no-store" });
  if (response.status === 401) {
    location.replace("login.html");
    throw new Error("Sign in to open your FINOVIX workspace.");
  }
  if (!response.ok) throw new Error("Could not load your cloud financial data.");
  const result = await response.json();
  let next = result.data;

  if (next && !valid(next)) {
    loadError = true;
    throw new Error("Your saved financial data failed validation. It was not overwritten.");
  }

  if (!next) {
    // Import old browser-only records exactly once when no cloud document exists.
    let legacy = null;
    try {
      const raw = localStorage.getItem(key);
      if (raw) legacy = JSON.parse(raw);
    } catch (error) { loadError = true; }
    if (legacy && valid(legacy)) next = legacy;
    else next = user.guest ? demo() : makeEmptyState(user.name);
    if (next.period !== current) {
      next.goal.forEach((goal) => { goal.prior = goal.saved; });
      next.period = current;
    }
    next.plan ??= [];
    await sendCloudState(next);
  } else if (next.period !== current) {
    next.goal.forEach((goal) => { goal.prior = goal.saved; });
    next.period = current;
    next.plan ??= [];
    await sendCloudState(next);
  }

  db = next;
  cloudBootstrapped = true;
  try { localStorage.removeItem(key); } catch (error) {}
  return user;
})();

function save(next) {
  if (!valid(next))
    throw Error("Check names, categories, dates and amounts. Savings cannot exceed the target.");
  next.plan ??= [];
  db = next;
  if (!cloudBootstrapped) return;
  const snapshot = structuredClone(next);
  cloudSaveQueue = cloudSaveQueue
    .catch(() => {})
    .then(() => sendCloudState(snapshot))
    .catch((error) => {
      console.error("FINOVIX cloud sync failed:", error);
      window.dispatchEvent(new CustomEvent("finovix-cloud-sync-error", { detail: error.message }));
    });
}
function download(name, data) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([data], { type: "text/plain;charset=utf-8" }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
