const $ = (s) => document.querySelector(s),
  esc = (v) =>
    String(v).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
const paths = [
  "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  "M3 7h18l-4-4M21 17H3l4 4",
  "M3 7V5q0-2 2-2h13v4M3 7h18v14H3zM21 12h-6v4h6",
  "M4 20v-7m7 7V4m7 16V9",
  "M10 3Q9 11 2 12q7 1 8 9 2-8 9-9-7-1-9-9M19 2v6m-3-3h6",
  "M21 12a9 9 0 1 1-9-9M16 12a4 4 0 1 1-4-4M12 12l9-9m-5 0v5h5",
  "M2 18l7-8 4 4 9-10m-7 0h7v7",
  "M4 17h16l-2-4V9a6 6 0 0 0-12 0v4zM10 21h4",
  "M3 6h18M3 17h18M8 3v6m8 5v6",
  "M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0",
  "M3 5h18M3 12h18M3 19h18",
  "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6",
  "M21 14A10 10 0 0 1 10 3a9 9 0 1 0 11 11",
  "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2",
  "M12 4v16M4 12h16",
  "M5 5l14 14M19 6v13H6",
  "M5 19L19 5H6m13 0v13",
  "M5 9l7 7 7-7",
  "M4 5h16v12H4zM12 17v4M8 21h8",
];
function icon(i) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    paths[i] +
    '"/></svg>'
  );
}
function btn(t, a, c = "", label = "") {
  return (
    '<button type="button" class="' +
    c +
    '" data-act="' +
    a +
    '" ' +
    (label ? 'aria-label="' + label + '"' : "") +
    ">" +
    t +
    "</button>"
  );
}
const modal = $("dialog");
function popup(title, body) {
  modal.innerHTML =
    '<div class="row"><h2>' +
    title +
    "</h2>" +
    btn("×", "close", "plain", "Close") +
    "</div>" +
    body;
  modal.showModal();
}
