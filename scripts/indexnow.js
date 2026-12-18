const urls = [
  "https://acfun233333-boop.github.io/2027-new-year-bingo/",
  "https://acfun233333-boop.github.io/2027-new-year-bingo/es/",
  "https://acfun233333-boop.github.io/2027-new-year-bingo/pt/",
  "https://acfun233333-boop.github.io/2027-new-year-bingo/zh/",
  "https://acfun233333-boop.github.io/2027-new-year-bingo/funny-2027-bingo-ideas.html",
  "https://acfun233333-boop.github.io/2027-new-year-bingo/aesthetic-2027-vision-board-bingo.html",
  "https://acfun233333-boop.github.io/2027-new-year-bingo/2027-predictions-bingo-template.html",
  "https://acfun233333-boop.github.io/2027-new-year-bingo/couples-friends-2027-bingo.html",
  "https://acfun233333-boop.github.io/2027-new-year-bingo/about.html",
  "https://acfun233333-boop.github.io/2027-new-year-bingo/privacy.html"
];
fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({
    host: "acfun233333-boop.github.io",
    key: "f4c8a9e2b7d14036958e2a1c6f3b0d94",
    keyLocation: "https://acfun233333-boop.github.io/2027-new-year-bingo/f4c8a9e2b7d14036958e2a1c6f3b0d94.txt",
    urlList: urls
  })
}).then(r => console.log("2027-new-year-bingo IndexNow HTTP", r.status));
