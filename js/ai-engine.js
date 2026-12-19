function health() {
  let a = stats(current),
    ratio = a.income ? a.net / a.income : 0,
    items = limits(),
    discipline = Math.round(40 * Math.min(1, Math.max(0, ratio / 0.35))),
    saving = Math.round(
      30 *
        Math.min(
          1,
          Math.max(0, sum(db.goal, "saved") - sum(db.goal, "prior")) /
            (a.income * 0.1 || Infinity),
        ),
    ),
    budget = items.length
      ? Math.round(
          (30 * items.filter((x) => x.pct <= 100).length) / items.length,
        )
      : 0,
    total = discipline + saving + budget;
  return {
    total,
    discipline,
    saving,
    budget,
    rating:
      total >= 80 ? "Excellent" : total >= 60 ? "Good" : "Needs attention",
    tip:
      budget < 30
        ? "Review category limits."
        : saving < 30
          ? "Build your goal contributions."
          : "Keep your spending within plan.",
  };
}
function comparison() {
  let a = stats(current),
    b = stats(month(-1)),
    diff = a.spent - b.spent;
  return (
    "<p>This month to date vs last full month · " +
    money(Math.abs(diff)) +
    (diff > 0 ? " more" : diff < 0 ? " less" : " change") +
    ".</p>" +
    a.by
      .map((x) => {
        let delta = x.amount - b.by.find((y) => y.name === x.name).amount;
        return delta > 0 ? line(x.name, "+" + money(delta)) : "";
      })
      .join("")
  );
}
function advice() {
  let a = stats(current),
    top = a.by.find(
      (x) =>
        ["Food", "Shopping", "Entertainment", "Others"].includes(x.name) &&
        x.amount,
    );
  return top
    ? "Reducing " +
        top.name.toLowerCase() +
        " spending by 15% could free up <b>" +
        money(top.amount * 0.15) +
        "</b> this month."
    : "Track discretionary expenses to see potential savings.";
}
function alerts() {
  let result = limits()
    .filter((x) => x.level)
    .map(
      (x) =>
        x.category +
        " reached the " +
        x.level +
        "% threshold. " +
        (x.used > x.amount
          ? "Over by " + money(x.used - x.amount)
          : money(x.amount - x.used) + " left."),
    );
  let history = stats(month(-1)).out;
  for (let x of stats(current).out) {
    let peers = history.filter((y) => y.category === x.category);
    if (peers.length && x.amount > (2 * sum(peers)) / peers.length)
      result.push(
        esc(x.title) +
          " exceeds twice last month’s category average per expense.",
      );
  }
  let seen = new Set();
  for (let x of db.tx
    .filter((x) => x.repeat && x.type === "Expense")
    .sort((a, b) => b.date.localeCompare(a.date))) {
    if (seen.has(x.title)) continue;
    seen.add(x.title);
    let day = Number(x.date.slice(-2)),
      next = (n) =>
        new Date(
          now.getFullYear(),
          now.getMonth() + n,
          Math.min(
            day,
            new Date(now.getFullYear(), now.getMonth() + n + 1, 0).getDate(),
          ),
        ),
      due = next(0);
    if (iso(due) < today || iso(due) <= x.date) due = next(1);
    result.push(
      esc(x.title) + " · Expected " + iso(due) + " · " + money(x.amount),
    );
  }
  return result;
}
function alertCard() {
  return card(
    "Smart alerts",
    [...alerts(), advice()]
      .map((x) => '<div class="item">' + x + "</div>")
      .join(""),
  );
}
const questions = [
  "Where did my money go this month?",
  "Which category costs me the most?",
  "How much can I save?",
  "Where am I overspending?",
  "Compare my spending with last month",
  "Why did I spend more this month?",
  "How much will I have at the end of this month?",
  "Give me a monthly financial summary.",
  "Will I have a cash shortfall in the next 30 days?",
  "Can I afford a 5,000 purchase tomorrow?",
];
const chatExamples = [
  "फिक्स्ड डिपॉज़िट और रिकरिंग डिपॉज़िट में क्या फ़र्क है?",
  "Agar main kal paanch hazaar rupaye kharch karun, balance kitna bachega?",
];
const financeExamples = [
  "What’s the difference between an ETF and a mutual fund?",
  "Credit card ka minimum due aur total due mein kya farq hai?",
  "How do I read a stock quote?",
  "What is the latest NIFTY 50 level?",
];

let copilotHistory = [];
let includeFinovixSummary = false;
let netflixBilling = null;
let spendingFollowUp = null;

function marketQuoteReply(question) {
  const q = question.toLowerCase();
  const nifty = /\b(?:nifty(?:\s*50)?|bank\s*nifty)\b|निफ्टी/.test(q);
  const bse = /\b(?:bse|sensex)\b|सेंसेक्स/.test(q);
  const usMarket = /\b(?:nasdaq|nyse|dow jones|s&p\s*500|u\.?s\.? stock)\b/.test(q);
  const equity = /\b(?:stocks?|share prices?|equity|nse|market index|ticker|share market)\b|शेयर|भाव/.test(q);
  const timeSensitive = /\b(?:latest|current|now|today|live|right now|closing price|last close|aaj|abhi)\b|आज|अभी|ताज़ा|ताजा/.test(q);
  const directQuote = /\b(?:stock price|share price|stock quote|trading at)\b|शेयर का भाव/.test(q);
  const educational = /^(?:how (?:do|does|can|should|to)|what does|why (?:do|does)|explain|define)\b/.test(q);
  if (educational || (!(nifty || bse || usMarket || equity) || !(timeSensitive || directQuote)))
    return null;

  const language = detectCopilotLanguage(q);
  const copy = language === "hi"
    ? "FINOVIX में लाइव मार्केट फ़ीड नहीं है, इसलिए मैं मौजूदा भाव की पुष्टि नहीं कर सकता। नीचे दिए स्रोत पर भाव का समय देखें। अगर आप भाव यहाँ भेजें, तो मैं उसे समझा सकता हूँ।"
    : language === "hinglish"
      ? "FINOVIX mein live market feed nahi hai, isliye main current quote verify nahi kar sakta. Neeche diye source par quote ka time check karo. Quote yahan paste karoge to main use samjha sakta hoon."
      : "FINOVIX doesn’t have a live market feed, so I can’t verify the current quote. Check the quote’s timestamp at the source below. If you paste the quote here, I can help interpret it.";
  const sources = [];
  if (nifty) sources.push(["NSE Index Watch", "https://www.nseindia.in/market-data/live-market-indices"]);
  if (bse) sources.push(["BSE market data portal", "https://marketdata.bseindia.com/"]);
  if (usMarket || !sources.length) sources.push(["Nasdaq Market Activity", "https://www.nasdaq.com/market-activity"]);
  if (!nifty && !bse && !usMarket)
    sources.unshift(["NSE Equity Market Watch", "https://www.nseindia.in/market-data/live-equity-market"]);

  return '<p class="reply-copy">' + esc(copy) + '</p><div class="actions">' +
    sources.map(([name, url]) => '<a href="' + url +
      '" target="_blank" rel="noopener noreferrer">' + name + "</a>").join("") + "</div>";
}

function spendingPeriods(fullPreviousMonth = false) {
  const endOfPreviousMonth = new Date(now.getFullYear(), now.getMonth(), 0);
  const compareDay = Math.min(now.getDate(), endOfPreviousMonth.getDate());
  const currentEnd = fullPreviousMonth ? today :
    iso(new Date(now.getFullYear(), now.getMonth(), compareDay));
  const previousEnd = fullPreviousMonth ? iso(endOfPreviousMonth) :
    iso(new Date(now.getFullYear(), now.getMonth() - 1, compareDay));
  return {
    currentEnd,
    previousEnd,
    current: stats(current, currentEnd),
    previous: stats(month(-1), previousEnd),
  };
}

function spendingDateRange(end, locale) {
  const formatter = new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", year: "numeric" });
  return formatter.formatRange(new Date(end.slice(0, 7) + "-01T12:00"), new Date(end + "T12:00"));
}

function spendingChange(value) {
  const cents = Math.round(value * 100);
  return (cents > 0 ? "+" : cents < 0 ? "−" : "") + money(Math.abs(cents) / 100);
}

function transactionChanges(periods) {
  const grouped = new Map();
  for (const side of ["current", "previous"]) {
    for (const tx of periods[side].out) {
      const key = JSON.stringify([tx.category, tx.title.trim().toLowerCase()]);
      if (!grouped.has(key))
        grouped.set(key, { name: tx.title, category: tx.category, current: [], previous: [] });
      grouped.get(key)[side].push(tx);
    }
  }
  return [...grouped.values()].map((group) => {
    const currentTotal = sum(group.current);
    const previousTotal = sum(group.previous);
    return { ...group, currentTotal, previousTotal, difference: Math.round((currentTotal - previousTotal) * 100) };
  });
}

function transactionChangeReply(periods, language) {
  const locale = language === "hi" ? "hi-IN" : "en-IN";
  const net = Math.round((periods.current.spent - periods.previous.spent) * 100);
  const direction = net < 0 ? -1 : 1;
  const copy = language === "hi"
    ? { change: "कुल खर्च में बदलाव", up: "जिन लेन-देन में खर्च सबसे ज़्यादा बढ़ा", down: "जिन लेन-देन में खर्च सबसे ज़्यादा घटा", entries: "इस अवधि की प्रविष्टियाँ", previous: "पिछली अवधि की प्रविष्टियाँ", more: "और", other: "बाकी लेन-देन का कुल बदलाव", none: "दर्ज लेन-देन में खर्च का कोई बदलाव नहीं मिला।" }
    : language === "hinglish"
      ? { change: "Total kharch mein badlav", up: "Jin transactions par kharch sabse zyada badha", down: "Jin transactions par kharch sabse zyada ghata", entries: "Is period ki entries", previous: "Pichhle period ki entries", more: "aur", other: "Baaki transactions ka net badlav", none: "Recorded transactions mein kharch ka koi badlav nahi mila." }
      : { change: "Net change in recorded expenses", up: "Transactions with the biggest increases", down: "Transactions with the biggest decreases", entries: "This period’s entries", previous: "Previous period’s entries", more: "more", other: "Net change from other transactions", none: "The recorded transactions show no spending changes." };
  const groups = transactionChanges(periods);
  const changed = groups.filter(({ difference }) => difference);
  const top = changed.filter(({ difference }) => difference * direction > 0)
    .sort((a, b) => (b.difference - a.difference) * direction).slice(0, 5);
  const dateFormat = new Intl.DateTimeFormat(locale, { month: "short", day: "numeric" });
  const entries = (rows) => {
    const shown = [...rows].sort((a, b) => b.amount - a.amount).slice(0, 3);
    return shown.map(({ date, amount }) => dateFormat.format(new Date(date + "T12:00")) +
      " · " + money(amount)).concat(rows.length > shown.length ? [
      "+" + (rows.length - shown.length) + " " + copy.more,
    ] : []).join(", ");
  };
  const rest = net - top.reduce((sum, group) => sum + group.difference, 0);
  return [
    spendingDateRange(periods.currentEnd, locale) + " · " + money(periods.current.spent),
    spendingDateRange(periods.previousEnd, locale) + " · " + money(periods.previous.spent),
    copy.change + " · " + spendingChange(net / 100),
    ...(top.length ? ["", direction > 0 ? copy.up : copy.down, ...top.flatMap((group) => {
      const rows = direction > 0 ? group.current : group.previous;
      return [
        group.name + " (" + group.category + ") · " + money(group.previousTotal) +
          " → " + money(group.currentTotal) + " (" + spendingChange(group.difference / 100) + ")",
        (direction > 0 ? copy.entries : copy.previous) + " · " + entries(rows),
      ];
    })] : ["", copy.none]),
    ...(rest ? ["", copy.other + " · " + spendingChange(rest / 100)] : []),
  ].join("\n");
}

function personalSpendingReply(question) {
  const q = question.toLowerCase();
  const mentionsPrior = /\b(?:last|previous) (?:full )?month\b|\b(?:pichhle|pichle|pichhla|pichla) (?:mahine|mahina|month)\b|पिछले महीने|पिछला महीना/.test(q);
  const compares = /\b(compare|comparison|difference|diffrence|delta|vs|versus|more|less|change|now|this month)\b|\b(farq|farak|zyada|kam|abhi|mukabale)\b|अंतर|फ़र्क|फर्क|तुलना|इस महीने/.test(q);
  const spendingTopic = /\b(spend\w*|spent|expenses?|usage|budgets?|outgoings?)\b|\b(kharch|kharche)\b|खर्च|बजट/.test(q);
  const personal = /\b(i|my|mine|me|our|we|mera|meri|mere|mujhe|hamara|maine)\b|मैं|मेरा|मेरी|मेरे|मुझे|हमारा/.test(q);
  const overspending = /\b(?:where|how much|am i|i am|i'm|did i|have i|my)\b.*\boverspend\w*\b|\b(?:am i|my|which|what categories)\b.*\b(?:over budget|over the limit|exceeded|overspent)\b|\b(?:kahan|kis)\b.*\b(?:zyada kharch|budget se zyada)\b|(?:कहाँ|कहां|किस).*?(?:ज़्यादा खर्च|ज्यादा खर्च|बजट से ऊपर)/.test(q);
  const language = detectCopilotLanguage(q, spendingFollowUp?.language || "match");
  const locale = language === "hi" ? "hi-IN" : "en-IN";
  const fullPreviousMonth = /\b(?:last|previous) full month\b/.test(q);
  const asksWhy = /\b(why|caus\w*|driv\w*|explain)\b|\b(kyun|kyon|wajah)\b|क्यों|वजह|कारण/.test(q);
  const asksTransactions = /\b(transactions?|charges?|purchases?)\b|लेन[- ]देन/.test(q);
  const mentionsChange = /\b(increase\w*|decreas\w*|more|less|difference|change|higher|lower)\b|\b(zyada|kam|badha|ghata|farq)\b|बढ़|घट|ज़्यादा|कम/.test(q);
  const shortWhy = /^(?:(?:and )?why|what caused (?:it|that|the change)|kyun|kyon|क्यों)[?!. ]*$/.test(q);
  const transactionFollowUp = asksTransactions &&
    (/\b(?:caused|drove|behind|contributed to) (?:it|that|the (?:increase|decrease|change|difference))\b/.test(q) ||
      /^(?:(?:show|list) (?:me )?(?:the )?|(?:which|what) )?(?:transactions|charges|purchases)[?!. ]*$/.test(q));
  if ((personal && asksWhy && mentionsChange && (spendingTopic || asksTransactions)) ||
      (spendingFollowUp && (shortWhy || transactionFollowUp))) {
    const matchesDays = /\b(?:same day|same dates|month to date)\b/.test(q);
    const compareFullMonth = fullPreviousMonth || (!matchesDays && Boolean(spendingFollowUp?.fullPreviousMonth));
    spendingFollowUp = { fullPreviousMonth: compareFullMonth, language };
    return transactionChangeReply(spendingPeriods(compareFullMonth), language);
  }

  const comparisonShorthand = /^(?:compare (?:spending|expenses?|expense usage)|(?:difference|diffrence) between (?:last|previous) (?:full )?month (?:spending|expenses|usage))\b|^(?:pichhle|pichle) mahine ke mukabale\b|^पिछले महीने के मुकाबले/.test(q);
  if (mentionsPrior && compares && spendingTopic && (personal || comparisonShorthand)) {
    spendingFollowUp = { fullPreviousMonth, language };
    const periods = spendingPeriods(fullPreviousMonth);
    const monthToDate = stats(current).spent;
    const delta = periods.current.spent - periods.previous.spent;
    const categories = periods.current.by.map(({ name, amount }) => {
      const previous = periods.previous.by.find((entry) => entry.name === name).amount;
      return { name, amount, previous, delta: Math.round((amount - previous) * 100) };
    }).filter((entry) => entry.delta)
      .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta)).slice(0, 3);
    const copy = language === "hi"
      ? { periods: "दर्ज खर्च", delta: "अंतर (इस महीने का खर्च घटा पिछले महीने का खर्च)", categories: "जिन श्रेणियों में सबसे ज़्यादा बदलाव हुआ", today: "आज तक का कुल खर्च", empty: "इन दोनों अवधियों में कोई खर्च दर्ज नहीं है।" }
      : language === "hinglish"
        ? { periods: "Recorded kharch", delta: "Farq (is mahine ka kharch minus pichhle mahine ka kharch)", categories: "Jin categories mein sabse zyada badlav hua", today: "Aaj tak ka total kharch", empty: "Dono periods mein koi kharch record nahi hua." }
        : { periods: "Recorded expenses", delta: "Difference (this month minus last month)", categories: "Biggest category changes", today: "Full month-to-date spending", empty: "There are no recorded expenses in either period." };
    return [
      copy.periods,
      spendingDateRange(periods.currentEnd, locale) + " · " + money(periods.current.spent),
      spendingDateRange(periods.previousEnd, locale) + " · " + money(periods.previous.spent),
      copy.delta + " · " + spendingChange(delta),
      ...(categories.length ? ["", copy.categories, ...categories.map((entry) =>
        entry.name + " · " + money(entry.previous) + " → " + money(entry.amount) +
        " (" + spendingChange(entry.delta / 100) + ")",
      )] : []),
      ...(periods.currentEnd !== today ? ["", copy.today + " · " + money(monthToDate)] : []),
      ...(!periods.current.spent && !periods.previous.spent ? ["", copy.empty] : []),
    ].join("\n");
  }

  spendingFollowUp = null;
  const budgetShorthand = /^(?:which|what) categories (?:are|went) over budget\b/.test(q);
  if (!overspending || mentionsPrior || (!personal && !budgetShorthand)) return null;
  const tracked = limits();
  const over = tracked.filter(({ used, amount }) => Math.round((used - amount) * 100) > 0)
    .sort((a, b) => (b.used - b.amount) - (a.used - a.amount));
  const monthName = now.toLocaleDateString(locale, { month: "long", year: "numeric" });
  const copy = language === "hi"
    ? { over: "बजट से ऊपर", spent: "खर्च", limit: "बजट", extra: "बजट से अधिक", none: "जिन श्रेणियों का बजट तय है, उनमें कोई भी बजट से ऊपर नहीं है।", untracked: "इन श्रेणियों में खर्च हुआ है और उनका बजट तय नहीं है", empty: "किसी श्रेणी का बजट तय नहीं है।" }
    : language === "hinglish"
      ? { over: "Budget se zyada", spent: "kharch", limit: "budget", extra: "budget se zyada", none: "Jin categories ka budget set hai, unmein koi bhi limit ke upar nahi hai.", untracked: "In categories mein kharch hua hai aur budget set nahi hai", empty: "Abhi kisi category ka budget set nahi hai." }
      : { over: "Over budget", spent: "spent", limit: "budget", extra: "over budget", none: "None of your budgeted categories are over their limits.", untracked: "Categories with spending and no budget", empty: "You don’t have any category budgets set." };
  const untracked = stats(current).by.filter(({ name, amount }) =>
    amount && !tracked.some(({ category }) => category === name),
  );
  return [
    monthName,
    ...(over.length ? [copy.over, ...over.map(({ category, used, amount }) =>
      category + " · " + money(used) + " " + copy.spent + " / " + money(amount) + " " + copy.limit +
      " · " + money(Math.round((used - amount) * 100) / 100) + " " + copy.extra,
    )] : [tracked.length ? copy.none : copy.empty]),
    ...(untracked.length ? ["", copy.untracked, ...untracked.map(({ name, amount }) =>
      name + " · " + money(amount),
    )] : []),
  ].join("\n");
}

function localizedNetflixReply(language, issue, details = {}) {
  const { date, amount, before, after, shortfall, prior } = details;
  const currency = db.currency;
  const copy = language === "hi" ? {
    both: `Netflix प्लान की कीमत ${currency} में कितनी है और पहली बिलिंग किस तारीख को होगी? तारीख के लिए आज, कल या YYYY-MM-DD लिखें।`,
    price: `Netflix प्लान की कीमत ${currency} में कितनी है?`,
    currency: `आपके FINOVIX का हिसाब ${currency} में है। कृपया प्लान की कीमत इसी मुद्रा में बताएं।`,
    date: "पहली बिलिंग किस तारीख को होगी? अगले 30 दिनों की कोई तारीख बताएं।",
    balance: `${date} को ${amount} का Netflix शुल्क लगने पर दिन के अंत में अनुमानित बैलेंस ${after} होगा। शुल्क के बिना यह ${before} होगा।`,
    shortfall: (day, gap) => `बिलिंग की तारीख से आगे पहली कमी ${day} को ${gap} की होगी।`,
    covered: "बिलिंग की तारीख से 30 दिन के अनुमान की समाप्ति तक बैलेंस शून्य या उससे ऊपर रहेगा।",
    prior: `मौजूदा योजना में Netflix शुल्क से पहले ही ${prior} को कमी दिख रही है।`,
    scope: "इसमें Netflix का पहला शुल्क शामिल है।",
  } : {
    both: `Netflix plan ki price ${currency} mein kitni hai, aur first billing date kya hai? Date ke liye aaj, kal ya YYYY-MM-DD likho.`,
    price: `Netflix plan ki price ${currency} mein kitni hai?`,
    currency: `Aapka FINOVIX forecast ${currency} mein hai. Plan ki price isi currency mein batao.`,
    date: "First billing date kya hai? Agle 30 din mein se koi date batao.",
    balance: `${date} ko ${amount} ka Netflix charge lagne par end-of-day balance ${after} hoga. Charge ke bina balance ${before} hoga.`,
    shortfall: (day, gap) => `Billing date ke baad pehli kami ${day} ko ${gap} ki dikhti hai.`,
    covered: "Billing date se 30 din ke forecast ke end tak balance zero ya usse upar rahega.",
    prior: `Current plan mein Netflix charge se pehle hi ${prior} ko kami dikh rahi hai.`,
    scope: "Ismein Netflix ka pehla charge include hai.",
  };
  if (issue !== "result") return copy[issue];
  return [copy.balance, shortfall ? copy.shortfall(...shortfall) : copy.covered,
    prior ? copy.prior : "", copy.scope].filter(Boolean).join(" ");
}

function netflixChargeIn(question) {
  const explicit = question.match(/(₹|\$|€|£|\b(?:inr|usd|eur|gbp|rs\.?|rupees)\s*)\s*(\d+(?:,\d+)*(?:\.\d+)?)(?![\w-]|[.,]\d)/i);
  if (explicit) {
    const label = explicit[1].trim().toUpperCase();
    const currencies = { "₹": "INR", "$": "USD", "€": "EUR", "£": "GBP", RS: "INR", "RS.": "INR", RUPEES: "INR" };
    return { amount: Number(explicit[2].replaceAll(",", "")), currency: currencies[label] || label };
  }
  const plain = question.match(/(?:^|\b(?:price|costs?|for)(?:\s+is)?\s+)(\d+(?:,\d{3})*(?:\.\d+)?)(?=\s*(?:$|[,.?!](?!\d)|on\b|and\b|today\b|tomorrow\b|per month\b|\/month\b))/i);
  return plain ? { amount: Number(plain[1].replaceAll(",", "")), currency: db.currency } : null;
}

function netflixAffordabilityReply(question) {
  const asksAboutNetflix = /\bnetflix\b|नेटफ्लिक्स|नेटफ़्लिक्स/i.test(question) &&
    (/\b(buy|afford|subscribe|pay|purchase|budget|subscription|sakta|sakti|kharid|loon)\b/i.test(question) ||
      /खरीद|सकता|सकती|लेना|सब्सक्रिप्शन|अफ़ोर्ड/.test(question));
  if (!asksAboutNetflix && !netflixBilling) return null;

  const billingText = question.replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - 0x0966))
    .replace(/(?:आज|\baaj\b)/gi, "today").replace(/(?:कल|\bkal\b)/gi, "tomorrow");
  const charge = netflixChargeIn(billingText);
  const date = purchaseDateIn(billingText);
  if (!asksAboutNetflix && !charge && date === null) return null;
  if (asksAboutNetflix && !netflixBilling) netflixBilling = {};
  const language = detectCopilotLanguage(question, netflixBilling.language || "en");
  netflixBilling.language = language;
  const translate = language === "hi" || language === "hinglish";

  if (date !== null) netflixBilling.date = date;
  if (charge) netflixBilling.charge = charge;
  const { charge: price, date: billingDate } = netflixBilling;
  if (price && price.currency !== db.currency)
    return translate ? localizedNetflixReply(language, "currency") :
      "Your FINOVIX summary uses " + db.currency + ". What is the Netflix plan price in " + db.currency + "?";
  const validPrice = positive(price?.amount);
  const validDate = inForecast(billingDate);
  if (!validPrice && !validDate)
    return translate ? localizedNetflixReply(language, "both") :
      "What is the Netflix plan price in " + db.currency + ", and when is the first billing date? " +
      "I’ll check both against your FINOVIX cash-flow forecast. For the date, you can use today, tomorrow, or YYYY-MM-DD.";
  if (!validPrice) return translate ? localizedNetflixReply(language, "price") :
    "What is the Netflix plan price in " + db.currency + "?";
  if (!validDate) return translate ? localizedNetflixReply(language, "date") :
    "What is the first billing date? Enter a date within the next 30 days, such as tomorrow or YYYY-MM-DD.";

  netflixBilling = null;
  const { baseline, simulated } = forecastComparison({ amount: price.amount, date: billingDate });
  const billingDay = simulated.days.find((day) => day.date === billingDate);
  const plannedBalance = baseline.days.find((day) => day.date === billingDate).balance;
  const shortfall = simulated.days.find((day) => day.date >= billingDate && day.balance < 0);
  const priorShortfall = baseline.firstShortfall?.date < billingDate;
  if (translate) {
    const formatDate = language === "hi"
      ? (value) => new Date(value + "T12:00").toLocaleDateString("hi-IN", { day: "numeric", month: "short" })
      : forecastLabel;
    return localizedNetflixReply(language, "result", {
      date: formatDate(billingDate), amount: money(price.amount),
      before: money(plannedBalance), after: money(billingDay.balance),
      shortfall: shortfall ? [formatDate(shortfall.date), money(-shortfall.balance)] : null,
      prior: priorShortfall ? formatDate(baseline.firstShortfall.date) : null,
    });
  }
  return "With a " + money(price.amount) + " Netflix charge on " +
    forecastLabel(billingDate) + ", your projected end-of-day balance on that date is " +
    money(billingDay.balance) + ", compared with " + money(plannedBalance) +
    " without the charge. " +
    (shortfall
      ? "From the billing date onward, the forecast first goes below zero on " + forecastLabel(shortfall.date) +
        ", by " + money(-shortfall.balance) + ". "
      : "Your forecast stays at or above zero from the billing date through the end of the 30-day window. ") +
    (priorShortfall ? "Your current plan already shows a shortfall on " +
      forecastLabel(baseline.firstShortfall.date) + ", before the Netflix charge. " : "") +
    "This includes the first Netflix charge.";
}

function copilotSummary() {
  const { opening, baseline } = forecastComparison(null);
  const spending = spendingPeriods();
  return {
    currency: db.currency,
    cashBalance: opening,
    months: Array.from({ length: 6 }, (_, i) => {
      const period = month(-i);
      const { income, spent, net, by } = stats(period);
      return { period, income, spent, net, expensesByCategory: by.filter((entry) => entry.amount) };
    }),
    budgets: limits().map(({ category, used, amount }) => ({ category, used, limit: amount })),
    matchedMonthSpending: {
      thisMonth: { through: spending.currentEnd, spent: spending.current.spent },
      lastMonth: { through: spending.previousEnd, spent: spending.previous.spent },
    },
    savings: { totalSaved: sum(db.goal, "saved"), totalTarget: sum(db.goal) },
    investments: { totalCost: sum(db.asset), estimatedValue: sum(db.asset, "value") },
    forecast: baseline.days.map(({ date, balance }) => ({ date, endOfDayBalance: balance })),
  };
}

async function requestCopilotAnswer(question, priorTurns) {
  if (location.protocol === "file:") throw new Error("Server required");
  const response = await fetch("/api/copilot/gemini", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      question,
      today,
      history: priorTurns.filter((turn) => turn.reply).slice(-3).map(({ question, reply }) =>
        ({ question, reply: reply.slice(0, 1600) }),
      ),
      ...(includeFinovixSummary ? { summary: copilotSummary() } : {}),
    }),
    signal: AbortSignal.timeout(23000),
  });
  if (response.status === 503) {
    const { code } = await response.json();
    if (code === "gemini_not_configured") throw new Error(code);
  }
  if (!response.ok) throw new Error("Gemini unavailable");
  const { reply } = await response.json();
  if (typeof reply !== "string" || !reply.trim()) throw new Error("Empty Gemini response");
  return reply;
}

function answer(q) {
  const projection = forecastAnswer(q);
  if (projection) return projection;
  let a = stats(current),
    forecast =
      (a.spent / now.getDate()) *
      new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(),
    top = a.by[0],
    risks = limits().filter((x) => x.level),
    summary =
      "This month you earned " +
      money(a.income) +
      " and spent " +
      money(a.spent) +
      ". Net cash flow is " +
      money(a.net) +
      ". ";
  if (/end|forecast|project/i.test(q.replace(/spend/gi, "")))
    return (
      "At your average daily pace, expenses could reach " +
      money(forecast) +
      " and your balance " +
      money(stats().net + a.spent - forecast) +
      ", assuming no further income."
    );
  if (/save|saving/i.test(q)) return summary + advice();
  if (/over|budget/i.test(q))
    return (
      (a.net < 0
        ? "Expenses exceed income. "
        : "Expenses are within income. ") +
      (risks
        .map(
          (x) =>
            "Keep further " +
            x.category +
            " spending to " +
            money(Math.max(0, x.amount - x.used)) +
            ".",
        )
        .join(" ") || "No budget warnings.")
    );
  if (/most|highest|largest/i.test(q))
    return a.spent
      ? top.name + " leads at " + money(top.amount) + "."
      : "No expenses yet.";
  if (/where|categor|breakdown/i.test(q))
    return (
      summary +
      a.by
        .filter((x) => x.amount)
        .map((x) => x.name + " " + money(x.amount))
        .join(" · ")
    );
  return summary + advice() + comparison();
}
let messages = [];
function orb() {
  return '<div class="orb">' + icon(4) + "</div>";
}
function copilotCard() {
  return (
    '<article class="ai"><div class="row"><h2>' +
    icon(4) +
    " FinoChat</h2><small>Cash flow help</small></div>" +
    orb() +
    "<p>" +
    advice() +
    '</p><form id="quick-ask"><input name="question" type="text" maxlength="800" placeholder="Ask FinoChat..." aria-label="Ask FinoChat" required><button class="primary" aria-label="Send question">→</button></form>' +
    '<small class="ai-privacy">Uses the same Gemini sharing setting as <a href="#4">FinoChat</a>.</small>' +
    "</article>"
  );
}
function copilot() {
  return card(
    "FinoChat",
    orb() +
      '<p>Ask a financial question in English, हिंदी, or Hinglish. FINOVIX calculates spending comparisons locally. Gemini answers questions about budgeting, credit, investing, and the stock market.</p><br><div class="actions">' +
      questions.map((q, i) => btn(q, "ask:" + i)).join("") +
      chatExamples.map((q, i) => btn(q, "ask-gemini:" + i)).join("") +
      '</div><br><h3>General finance questions</h3><div class="actions">' +
      financeExamples.map((q, i) => btn(q, "ask-finance:" + i)).join("") +
      '</div><div id="chat" aria-live="polite">' +
      messages.join("") +
      '</div><form id="ask"><input required maxlength="800" pattern=".*\\S.*" aria-label="Ask Copilot" placeholder="Type a question or follow-up…"><button class="primary">Send</button></form>' +
      '<label class="copilot-summary"><input id="copilot-summary" type="checkbox" ' +
      (includeFinovixSummary ? "checked" : "") +
      '><span>Include my FINOVIX summary<small>When enabled, the server sends Gemini an aggregate summary from your FINOVIX account. Raw transaction records and account identifiers are not sent.</small></span></label>' +
      '<small>Gemini also receives up to three recent exchanges from this chat.</small>',
  );
}
