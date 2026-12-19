const names = {
  tx: "transaction",
  budget: "budget",
  asset: "investment",
  goal: "goal",
  add: "contribution",
  profile: "profile",
  settings: "settings",
  plan: "expected payment",
};
let timer, pendingQuestion = "";
function toast(t) {
  $("#toast").textContent = t;
  clearTimeout(timer);
  timer = setTimeout(() => ($("#toast").textContent = ""), 3200);
}
function render() {
  plots.forEach((p) => p.destroy());
  plots = [];
  shell();
  let kind = page === forecastPage
    ? "plan"
    : ["tx", "tx", "budget", null, null, "goal", "asset"][page];
  const pageAction = page !== 0 && kind && (kind !== "budget" || db.budget.length < 8)
    ? '<div class="page-toolbar">' +
      btn(icon(14) + "Add " + names[kind], kind, "primary") +
      "</div>"
    : "";
  $("#view").innerHTML =
    pageAction +
    [
      dashboard,
      transactions,
      budgetCard,
      analytics,
      copilot,
      goals,
      investments,
      alertCard,
      settings,
      profile,
      forecastView,
    ][page]();
  draw();
  if (page === 0 && typeof mountDashboardStockCard === "function") {
    mountDashboardStockCard();
  }
  if (page === 6 && typeof initStockGraph === "function") {
    initStockGraph();
  }
  if (page === 4 && pendingQuestion) {
    const question = pendingQuestion;
    pendingQuestion = "";
    setTimeout(() => ask(question, true), 0);
  }
}
function settings() {
  return (
    card(
      "Preferences",
      line("Theme · " + db.theme, btn("Change", "theme")) +
        line("Currency · " + db.currency, btn("Change", "settings")) +
        "<p>Changing currency relabels amounts without conversion.</p>",
    ) +
    card(
      "Cloud workspace",
      '<p>Your financial records are saved to your signed-in FINOVIX account in MongoDB. Export a backup before deleting your account or leaving the service.</p><br><div class="actions">' +
        btn("Export JSON", "backup") +
        btn("Import JSON", "restore") +
        btn("Reset demo data", "reset") +
        btn("Start empty", "empty", "bad") +
        "</div>",
    ) +
    card(
      "Install FINOVIX",
      '<p>In Chrome on Android, open the browser menu and choose Install app or Add to Home screen. The app shell can be cached, but cloud financial records, market data and Gemini require an internet connection.</p>' +
        '<p id="finovix-offline-ready">The app shell is cached. Sign in and connect to the internet to load your cloud records.</p>' +
        '<button type="button" class="primary" id="install-finovix">Install app</button>',
    )
  );
}
function profile() {
  return card(
    esc(db.name),
    "<p>Your Money. Your Intelligence. Your Future.</p><br>" +
      btn("Edit profile", "profile", "primary"),
  );
}
function change(fn) {
  let d = structuredClone(db);
  fn(d);
  save(d);
  modal.close();
  messages = [];
  copilotHistory = [];
  netflixBilling = null;
  spendingFollowUp = null;
  scenario = null;
  render();
  toast("Changes saved");
}
function confirmAction(title, fn) {
  popup(
    title,
    "<p>This will replace or remove stored records.</p><br>" +
      btn("Confirm", "confirm", "primary"),
  );
  $("[data-act=confirm]").onclick = () => change(fn);
}
function edit(k, i) {
  let d = db[k]?.[i] || {},
    existing = i !== undefined && k !== "add",
    fields = "";
  function field(key, label, value = "", type = "text", min = 0.01) {
    fields +=
      "<label>" +
      label +
      (Array.isArray(type)
        ? '<select name="' + key + '">' + options(type, value) + "</select>"
        : '<input required name="' +
          key +
          '" type="' +
          type +
          '" value="' +
          esc(value) +
          '" ' +
          (type === "number"
            ? 'step=".01" min="' + min + '" max="1000000000000"'
            : type === "date"
              ? (k === "plan" ? 'min="' : 'max="') + today + '"'
              : 'maxlength="90" pattern=".*\\S.*"') +
          ">") +
      "</label>";
  }
  if (k === "profile") field("name", "Full name", db.name);
  else if (k === "settings")
    field("currency", "Display currency", db.currency, currencies);
  else {
    if (!["budget", "add"].includes(k)) field("title", "Name", d.title);
    field(
      "amount",
      k === "goal" ? "Target" : k === "asset" ? "Invested" : "Amount",
      d.amount,
      "number",
    );
    if (k === "tx") field("type", "Type", d.type, ["Expense", "Income"]);
    if (k === "plan") {
      field("type", "Type", d.type, ["Expense", "Income"]);
      field("date", "Expected date", d.date || today, "date");
    }
    if (k === "budget")
      field(
        "category",
        "Category",
        d.category,
        cats.filter(
          (c) => !db.budget.some((x, j) => j !== i && x.category === c),
        ),
      );
    if (k === "tx" || k === "asset") {
      field(
        "category",
        "Category",
        d.category,
        k === "asset"
          ? "text"
          : [
              ...new Set(
                [...cats, "Salary", "Freelance", "Interest", d.category].filter(
                  Boolean,
                ),
              ),
            ],
      );
      field("date", "Date", d.date || today, "date");
    }
    if (k === "tx")
      fields +=
        '<label>Monthly payment reminder<input name="repeat" type="checkbox" ' +
        (d.repeat ? "checked" : "") +
        "></label>";
    if (k === "asset") field("value", "Estimated value", d.value, "number", 0);
    if (k === "goal") {
      field("saved", "Saved", d.saved || 0, "number", 0);
      field("pace", "Planned monthly contribution", d.pace, "number");
    }
  }
  popup(
    (existing || ["profile", "settings"].includes(k) ? "Edit " : "Add ") +
      names[k],
    '<form id="editor">' +
      fields +
      '<p class="bad" role="alert"></p><div class="row"><button class="primary">Save</button>' +
      (existing ? btn("Delete", "remove", "bad") : "") +
      "</div></form>",
  );
  let form = $("#editor");
  if (k === "tx") {
    let update = () => {
      let income = form.elements.type.value === "Income",
        cat = form.elements.category;
      cat.innerHTML = options(
        income
          ? [
              ...new Set(
                [
                  "Salary",
                  "Freelance",
                  "Interest",
                  "Others",
                  d.category,
                ].filter(Boolean),
              ),
            ]
          : cats,
        d.category,
      );
      form.elements.repeat.disabled = income;
    };
    form.elements.type.onchange = update;
    update();
  }
  if (existing)
    $("[data-act=remove]").onclick = () =>
      confirmAction("Delete " + names[k] + "?", (data) => data[k].splice(i, 1));
  form.onsubmit = (e) => {
    e.preventDefault();
    let obj = Object.fromEntries(
      [...form.elements]
        .filter((x) => x.name)
        .map((x) => [
          x.name,
          x.type === "number"
            ? x.valueAsNumber
            : x.type === "checkbox"
              ? x.checked && !x.disabled
              : x.value.trim(),
        ]),
    );
    try {
      change((data) => {
        if (k === "add") {
          let g = data.goal[i];
          g.saved = +(g.saved + obj.amount).toFixed(2);
        } else if (["profile", "settings"].includes(k))
          Object.assign(data, obj);
        else {
          if (k === "goal") obj.prior = d.prior ?? obj.saved;
          data[k][i ?? data[k].length] = obj;
        }
      });
    } catch (err) {
      form.querySelector("p").textContent = err.message;
    }
  };
}
function upload(csv) {
  popup(
    csv ? "Append CSV" : "Replace with JSON backup",
    "<p>" +
      (csv
        ? "Columns in order · " + columns.join(",")
        : "Existing data will be replaced.") +
      '</p><label>Choose file<input id="file" type="file" accept="' +
      (csv ? ".csv" : ".json") +
      '"></label><p id="error" role="alert"></p>',
  );
  $("#file").onchange = async (e) => {
    try {
      let raw = await e.target.files[0].text(),
        next = csv
          ? { ...db, tx: db.tx.concat(parseCSV(raw)) }
          : JSON.parse(raw);
      if (!valid(next)) throw Error("Invalid records");
      confirmAction(
        "Import " + next.tx.length + " total transactions?",
        (data) => Object.assign(data, { plan: [] }, next),
      );
    } catch (err) {
      $("#error").textContent = err.message || "Could not read this CSV file.";
    }
  };
}
function search() {
  popup(
    "Search FINOVIX",
    '<label>Pages and records<input id="query" autofocus></label><div id="results"></div>',
  );
  let list = pages.map((t, i) => [t, "go" + i]);
  for (let k of ["tx", "goal", "budget", "asset", "plan"])
    db[k].forEach((x, i) =>
      list.push([
        [x.title, x.category, x.amount, x.date].filter(Boolean).join(" · "),
        k + ":" + i,
      ]),
    );
  $("#query").oninput = () =>
    ($("#results").innerHTML =
      list
        .filter(([t]) =>
          t.toLowerCase().includes($("#query").value.toLowerCase()),
        )
        .slice(0, 30)
        .map(([t, a]) => btn(esc(t), a, "plain"))
        .join("") || "No matches");
  $("#query").oninput();
}
async function ask(question, useGemini = false) {
  const q = question.trim();
  if (!q) return;
  const history = messages;
  const turn = history.length;
  const chat = $("#chat");
  const bubble = '<div class="bubble">' + esc(q) + "</div>";
  const pending = '<p class="typing" data-turn="' + turn + '">Analysing…</p>';
  history.push(bubble + pending);
  chat.insertAdjacentHTML("beforeend", history[turn]);
  chat.lastElementChild.scrollIntoView({ block: "nearest" });

  let response;
  const conversation = copilotHistory;
  const currentTurn = { question: q };
  try {
    const localReply = personalSpendingReply(q) || (useGemini ? netflixAffordabilityReply(q) : null);
    const marketReply = useGemini && !localReply ? marketQuoteReply(q) : null;
    if (localReply) {
      response = '<p class="reply-copy">' + esc(localReply) + "</p>";
    } else if (marketReply) {
      response = marketReply;
    } else if (useGemini) {
      const priorTurns = conversation.slice();
      conversation.push(currentTurn);
      currentTurn.reply = await requestCopilotAnswer(q, priorTurns);
      response = '<p class="reply-copy">' + esc(currentTurn.reply) + "</p>";
    } else {
      response = answer(q);
    }
  } catch (error) {
    const language = detectCopilotLanguage(q);
    if (navigator.onLine === false) {
      response = language === "hi" ? "आप ऑफ़लाइन हैं। आपके FINOVIX रिकॉर्ड उपलब्ध हैं। Gemini से पूछने के लिए इंटरनेट से कनेक्ट करें।"
        : language === "hinglish" ? "Aap offline hain. FINOVIX records available hain. Gemini se poochhne ke liye connect karein."
        : "You’re offline. Your FINOVIX records are still available. Reconnect to ask Gemini.";
    } else if (error.message === "gemini_not_configured") {
      response = language === "hi" ? "Gemini अभी सेट अप नहीं है। सर्वर की .env फ़ाइल में GEMINI_API_KEY जोड़ें और सर्वर फिर से शुरू करें।"
        : language === "hinglish" ? "Gemini abhi setup nahi hai. Server ki .env file mein GEMINI_API_KEY add karo aur server restart karo."
        : "Gemini isn’t configured yet. Set GEMINI_API_KEY in the server’s .env file and restart FINOVIX.";
    } else if (language === "hi") response = "Gemini अभी उपलब्ध नहीं है। कृपया थोड़ी देर बाद फिर कोशिश करें।";
    else if (language === "hinglish") response = "Gemini abhi available nahi hai. Thodi der baad phir try karo.";
    else {
      const localForecast = forecastAnswer(q);
      response = "Gemini is unavailable. You can try an English shortcut" +
        (localForecast ? " or use this local forecast.<br>" + localForecast : ".");
    }
  }
  if (messages !== history) return;
  const reply = '<div class="reply">' + response + "</div>";
  history[turn] = bubble + reply;
  const placeholder = $('#chat [data-turn="' + turn + '"]');
  if (placeholder) placeholder.outerHTML = reply;
}
document.addEventListener("click", (e) => {
  const account = $(".account");
  if (account && !account.contains(e.target)) {
    account.classList.remove("open");
    $("[data-act=user]")?.setAttribute("aria-expanded", "false");
    if (account.contains(document.activeElement)) document.activeElement.blur();
  }
  let button = e.target.closest("[data-act]");
  if (!button) return;
  let [a, n] = button.dataset.act.split(":"),
    i = n === undefined ? undefined : Number(n);
  if (a === "logout") {
    window.FinovixAuth.logout();
    return;
  }
  if (a !== "user") {
    const account = $(".account");
    if (account) {
      account.classList.remove("open");
      $("[data-act=user]")?.setAttribute("aria-expanded", "false");
      if (account.contains(document.activeElement)) document.activeElement.blur();
    }
  }
  if (Object.hasOwn(names, a)) return edit(a, i);
  if (a.startsWith("go")) {
    modal.close();
    location.hash = a.slice(2);
    return;
  }
  switch (a) {
    case "close":
      modal.close();
      break;
    case "menu":
      document.body.classList.toggle("fold");
      break;
    case "theme":
      change((d) => {
        d.theme = document.documentElement.classList.contains("light")
          ? "Dark"
          : "Light";
      });
      break;
    case "user": {
      const account = $(".account");
      const open = account.classList.toggle("open");
      button.setAttribute("aria-expanded", String(open));
      if (!open) button.blur();
      break;
    }
    case "search":
      search();
      break;
    case "ask":
      ask(questions[i]);
      break;
    case "ask-gemini":
      ask(chatExamples[i], true);
      break;
    case "ask-finance":
      ask(financeExamples[i], true);
      break;
    case "forecast-example":
      scenario = forecastSuggestion();
      if (page === forecastPage) {
        render();
        $("#forecast-result").focus();
      } else location.hash = forecastPage;
      break;
    case "forecast-clear":
      scenario = null;
      render();
      $("#scenario-form").elements.payment.focus();
      break;
    case "clear":
      filters = {};
      render();
      break;
    case "export":
      exportCSV();
      break;
    case "csv":
    case "restore":
      upload(a === "csv");
      break;
    case "backup":
      download("finovix.json", JSON.stringify(db));
      break;
    case "reset":
    case "empty":
      confirmAction(
        a === "reset" ? "Restore demo data?" : "Clear financial records?",
        (d) => {
          if (a === "reset") Object.assign(d, demo(), { theme: db.theme });
          else for (let k of ["tx", "asset", "goal", "budget", "plan"]) d[k] = [];
        },
      );
      break;
    case "score": {
      let s = health();
      popup(
        "Financial health · " + s.total + "/100",
        line("Spending discipline", s.discipline + "/40") +
          "Net income retained this month, full points at 35%." +
          line("Savings behaviour", s.saving + "/30") +
          "Net goal contributions this month, full points at 10% of income." +
          line("Budget performance", s.budget + "/30") +
          "Share of active limits respected. Missing income or limits score zero in the corresponding components. Each component is rounded and capped.<br><br>" +
          s.tip +
          " Illustrative score only.",
      );
      break;
    }
  }
});
document.addEventListener("input", ({ target: t }) => {
  if (t.dataset.filter) {
    filters[t.dataset.filter] = t.value;
    $("#rows").innerHTML = rows(page === 0);
  }
});
document.addEventListener("change", ({ target: t }) => {
  if (t.id === "copilot-summary") {
    includeFinovixSummary = t.checked;
    copilotHistory = [];
  }
  if (t.id === "scenario-payment") syncScenarioForm(t.form);
  if (t.id === "range") {
    span = +t.value;
    render();
  }
  if (t.id === "period" && t.value) {
    filterMonth = t.value;
    render();
  }
});
document.addEventListener("submit", (e) => {
  if (e.target.id === "quick-ask") {
    e.preventDefault();
    const question = e.target.elements.question.value.trim();
    if (question) {
      pendingQuestion = question;
      location.hash = "4";
    }
  }
  if (e.target.id === "scenario-form") {
    e.preventDefault();
    applyScenario(e.target);
  }
  if (e.target.id === "ask") {
    e.preventDefault();
    ask(e.target.elements[0].value, true);
    e.target.reset();
  }
});
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "k") {
    e.preventDefault();
    if (!modal.open) search();
  }
});
function route() {
  page = pages[+location.hash.slice(1)] ? +location.hash.slice(1) : 0;
  filters = {};
  if (innerWidth <= 1000) document.body.classList.remove("fold");
  render();
  scrollTo(0, 0);
}
window.onhashchange = route;
systemTheme.onchange = () => {
  if (db.theme === "System") render();
};
window.addEventListener("finovix-cloud-sync-error", () => {
  toast("Cloud save failed. Check your connection before leaving this page.");
});
cloudStateReady.then(() => {
  route();
  if (loadError) toast("Some older browser data could not be imported. Check your records.");
}).catch((error) => {
  console.error(error);
  const view = $("#view");
  if (view) view.innerHTML = '<article><h2>Could not open your FINOVIX workspace</h2><p>' + esc(error.message || "Check your connection and sign in again.") + '</p><button class="primary" onclick="location.reload()">Retry</button></article>';
});
