let filters = {};
function options(list, v) {
  return list
    .map(
      (t) =>
        "<option " + (v === t ? "selected" : "") + ">" + esc(t) + "</option>",
    )
    .join("");
}
function filtered(short = false) {
  let rows = db.tx
    .map((x, i) => ({ ...x, i }))
    .filter(
      (x) =>
        (x.title + " " + x.category)
          .toLowerCase()
          .includes((filters.q || "").toLowerCase()) &&
        (!filters.cat || x.category === filters.cat) &&
        (!filters.type || x.type === filters.type) &&
        (!filters.from || x.date >= filters.from) &&
        (!filters.to || x.date <= filters.to),
    );
  rows.sort((a, b) =>
    filters.sort === "Largest"
      ? b.amount - a.amount
      : filters.sort === "Oldest"
        ? a.date.localeCompare(b.date)
        : b.date.localeCompare(a.date) || b.i - a.i,
  );
  return short ? rows.slice(0, 5) : rows;
}
function rows(short) {
  return (
    filtered(short)
      .map((x) => {
        let inc = x.type === "Income";
        return (
          '<button class="entry" data-act="tx:' +
          x.i +
          '"><span class="tile" style="--c:var(--' +
          (inc ? "g" : "o") +
          ')">' +
          icon(inc ? 15 : 16) +
          "</span><span>" +
          esc(x.title) +
          "<small>" +
          esc(x.category) +
          "</small></span><small>" +
          x.date +
          '</small><span class="' +
          (inc ? "positive" : "") +
          '">' +
          (inc ? "+" : "−") +
          money(x.amount) +
          "</span></button>"
        );
      })
      .join("") || "<p>No matching transactions</p>"
  );
}
function ledger(short = false) {
  return (
    '<div class="actions filters"><input data-filter="q" placeholder="Search transactions" aria-label="Search transactions" value="' +
    esc(filters.q || "") +
    '">' +
    [
      [
        "cat",
        "All categories",
        [...new Set([...cats, ...db.tx.map((x) => x.category)])],
      ],
      ["type", "All types", types],
      ["sort", "", ["Newest", "Oldest", "Largest"]],
    ]
      .map(
        ([k, l, a]) =>
          '<select aria-label="' +
          k +
          '" data-filter="' +
          k +
          '">' +
          (l ? '<option value="">' + l + "</option>" : "") +
          options(a, filters[k]) +
          "</select>",
      )
      .join("") +
    (short
      ? ""
      : ["from", "to"]
          .map(
            (k) =>
              "<label>" +
              k +
              '<input type="date" data-filter="' +
              k +
              '" value="' +
              (filters[k] || "") +
              '"></label>',
          )
          .join("") + btn("Clear", "clear")) +
    '</div><div id="rows">' +
    rows(short) +
    "</div>"
  );
}
function transactions() {
  return card(
    "Transaction history",
    ledger(),
    '<div class="actions">' +
      btn("Import CSV", "csv") +
      btn("Export CSV", "export") +
      "</div>",
  );
}
const columns = ["title", "amount", "type", "category", "date", "repeat"];
function exportCSV() {
  download(
    "transactions.csv",
    [
      columns.join(","),
      ...filtered().map((x) =>
        columns
          .map(
            (k) =>
              '"' +
              String(x[k])
                .replace(/^[=+@-]/, "'$&")
                .replaceAll('"', '""') +
              '"',
          )
          .join(","),
      ),
    ].join("\r\n"),
  );
}
function parseCSV(raw) {
  // Parse quoted fields (including commas and newlines) and tolerate Windows,
  // Unix, and old Mac line endings. Spreadsheet exports often include a BOM.
  raw = raw.replace(/^\uFEFF/, "");
  let table = [], row = [], cell = "", quoted = false;
  for (let i = 0; i < raw.length; i++) {
    let ch = raw[i];
    if (quoted) {
      if (ch === '"' && raw[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\r" || ch === "\n") {
      row.push(cell); cell = "";
      if (row.some((value) => value.trim())) table.push(row);
      row = [];
      if (ch === "\r" && raw[i + 1] === "\n") i++;
    } else cell += ch;
  }
  if (quoted) throw Error("CSV has an unclosed quoted field");
  if (cell || row.length) { row.push(cell); if (row.some((value) => value.trim())) table.push(row); }
  if (table.length < 2) throw Error("CSV must include a header and at least one transaction");

  const head = table[0].map((value) => value.trim().toLowerCase());
  const positions = Object.fromEntries(columns.map((name) => [name, head.indexOf(name)]));
  if (columns.some((name) => positions[name] < 0))
    throw Error("Required columns: " + columns.join(", "));

  return table.slice(1).map((cells, index) => {
    if (cells.length !== head.length)
      throw Error("Row " + (index + 2) + " has " + cells.length + " columns; expected " + head.length);
    let x = Object.fromEntries(columns.map((name) => [name, cells[positions[name]].trim()]));
    x.amount = Number(x.amount.replace(/,/g, ""));
    if (!Number.isFinite(x.amount) || x.amount <= 0)
      throw Error("Row " + (index + 2) + " has an invalid amount");
    if (!/^(income|expense)$/i.test(x.type))
      throw Error("Row " + (index + 2) + " type must be Income or Expense");
    x.type = x.type[0].toUpperCase() + x.type.slice(1).toLowerCase();
    if (!/^(true|false)$/i.test(x.repeat))
      throw Error("Row " + (index + 2) + " repeat must be true or false");
    x.repeat = x.repeat.toLowerCase() === "true";
    if (!validText(x.title) || !validText(x.category))
      throw Error("Row " + (index + 2) + " needs a title and category");
    if (!dateOK(x.date))
      throw Error("Row " + (index + 2) + " date must be valid and no later than today");
    return x;
  });
}
