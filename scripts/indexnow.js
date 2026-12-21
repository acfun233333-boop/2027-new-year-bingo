const BASE = "https://acfun233333-boop.github.io/2027-new-year-bingo/";
const KEY = "f4c8a9e2b7d14036958e2a1c6f3b0d94";
const PATHS = [
  "", "es/", "pt/", "zh/",
  "funny-2027-bingo-ideas.html", "aesthetic-2027-vision-board-bingo.html",
  "2027-predictions-bingo-template.html", "couples-friends-2027-bingo.html",
  "about.html", "privacy.html"
];

fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: "acfun233333-boop.github.io", key: KEY, keyLocation: BASE + KEY + ".txt", urlList: PATHS.map((p) => BASE + p) })
}).then((r) => console.log("2027-new-year-bingo IndexNow HTTP", r.status))
  .catch((err) => { console.error("IndexNow failed:", err); process.exitCode = 1; });
