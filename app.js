/* Manyunyu Results Analyzer — improved parser */
const DB = "ManyunyuResultsDB",
  STORE = "uploadedFiles";
const input = document.getElementById("result-file");
const msg = document.getElementById("message"),
  saved = document.getElementById("saved"),
  count = document.getElementById("count");
let lastExtractedText = "",
  lastAnalysis = [],
  currentLanguage = "sw",
  currentTheme = "colour";
const GRADE_POINTS = { A: 1, B: 2, C: 3, D: 4, F: 5 };
const SUBJECTS = [
  {
    code: "HIST",
    name: { sw: "Historia", en: "History" },
    pattern: String.raw`HIST\s*[-–:]\s*['’]?([A-F])['’]?`,
    exclude: String.raw`HIST\s+TZ`,
  },
  {
    code: "HIST TZ",
    name: { sw: "Historia ya Tanzania", en: "History of Tanzania" },
    pattern: String.raw`HIST\s+TZ\s*[-–:]\s*['’]?([A-F])['’]?`,
  },
  {
    code: "GEO",
    name: { sw: "Jiografia", en: "Geography" },
    pattern: String.raw`GEO\s*[-–:]\s*['’]?([A-F])['’]?`,
  },
  {
    code: "KISW",
    name: { sw: "Kiswahili", en: "Kiswahili" },
    pattern: String.raw`KISW\s*[-–:]\s*['’]?([A-F])['’]?`,
  },
  {
    code: "ENGL",
    name: { sw: "Kiingereza", en: "English" },
    pattern: String.raw`ENGL\s*[-–:]\s*['’]?([A-F])['’]?`,
  },
  {
    code: "LIT ENG",
    name: { sw: "Fasihi ya Kiingereza", en: "Literature in English" },
    pattern: String.raw`LIT\s+ENG\s*[-–:]\s*['’]?([A-F])['’]?`,
  },
  {
    code: "CIV",
    name: { sw: "Uraia", en: "Civics" },
    pattern: String.raw`CIV\s*[-–:]\s*['’]?([A-F])['’]?`,
  },
  {
    code: "CHEM",
    name: { sw: "Kemia", en: "Chemistry" },
    pattern: String.raw`CHEM\s*[-–:]\s*['’]?([A-F])['’]?`,
  },
  {
    code: "BIO",
    name: { sw: "Biolojia", en: "Biology" },
    pattern: String.raw`BIO\s*[-–:]\s*['’]?([A-F])['’]?`,
  },
  {
    code: "MATH",
    name: { sw: "Hisabati", en: "Mathematics" },
    pattern: String.raw`(?:B\s*\/\s*)?MATH\s*[-–:]\s*['’]?([A-F])['’]?`,
  },
  {
    code: "PHY",
    name: { sw: "Fizikia", en: "Physics" },
    pattern: String.raw`PHY\s*[-–:]\s*['’]?([A-F])['’]?`,
  },
  {
    code: "B/STUDIES",
    name: { sw: "Masomo ya Biashara", en: "Business Studies" },
    pattern: String.raw`B\s*\/\s*STUDIES\s*[-–:]\s*['’]?([A-F])['’]?`,
  },
  {
    code: "FAS",
    name: { sw: "Fasihi", en: "Literature" },
    pattern: String.raw`FAS\s*[-–:]\s*['’]?([A-F])['’]?`,
  },
  {
    code: "LING",
    name: { sw: "Linguistics", en: "Linguistics" },
    pattern: String.raw`LING\s*[-–:]\s*['’]?([A-F])['’]?`,
  },
];
const COMBINATIONS = {
  PCB: ["PHY", "CHEM", "BIO"],
  HKL: ["HIST", "KISW", "ENGL"],
  HGK: ["HIST", "GEO", "KISW"],
  HGFa: ["HIST", "GEO", "FAS"],
  HGLi: ["HIST", "GEO", "LING"],
  HGL: ["HIST", "GEO", "ENGL"],
};
const WORDS = {
  sw: {
    read: "Soma PDF",
    del: "Futa",
    analyze: "Chambua madaraja",
    none: "Hakuna somo lenye madaraja yaliyotambuliwa kwenye PDF hii.",
    gpa: "GPA na upangaji wa masomo",
    ranknote:
      "Masomo yamepangwa kuanzia GPA ndogo (ufaulu bora) hadi GPA kubwa (ufaulu dhaifu).",
    subject: "Somo",
    total: "Jumla",
    rank: "Nafasi",
    gpaCol: "GPA ya somo",
    passed: "Waliofaulu",
    rate: "Asilimia ya ufaulu",
    combo: "Uchambuzi wa Combination",
    choose: "Chagua combination",
    noCombo:
      "Hakuna data ya kutosha kutambua masomo ya combination hii kwenye faili lililopakiwa.",
    only: "Masomo yaliyotambuliwa kwenye faili ndiyo yameonyeshwa.",
    gpaInfo:
      "GPA hapa ni wastani wa pointi za madaraja ya somo, si GPA rasmi ya shule.",
  },
  en: {
    read: "Read PDF",
    del: "Delete",
    analyze: "Analyze grades",
    none: "No subject grades were detected in this PDF.",
    gpa: "Subject GPA and ranking",
    ranknote:
      "Subjects are ranked from lower GPA (better performance) to higher GPA (weaker performance).",
    subject: "Subject",
    total: "Total",
    rank: "Rank",
    gpaCol: "Subject GPA",
    passed: "Passed",
    rate: "Pass rate",
    combo: "Combination analysis",
    choose: "Choose combination",
    noCombo:
      "There is not enough detected subject data for this combination in the uploaded file.",
    only: "Only subjects detected in the uploaded file are displayed.",
    gpaInfo:
      "This is a subject grade-point average, not the official school GPA.",
  },
};
function tr(k) {
  return WORDS[currentLanguage][k] || k;
}
function openDB() {
  return new Promise((ok, no) => {
    let r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () =>
      r.result.createObjectStore(STORE, { keyPath: "id", autoIncrement: true });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
}
function size(n) {
  return n < 1024
    ? n + " B"
    : n < 1048576
    ? (n / 1024).toFixed(1) + " KB"
    : (n / 1048576).toFixed(2) + " MB";
}
async function allFiles() {
  let d = await openDB();
  return new Promise((ok, no) => {
    let r = d.transaction(STORE).objectStore(STORE).getAll();
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
}
async function refresh() {
  try {
    let a = await allFiles();
    count.textContent = a.length;
    saved.innerHTML = "";
    if (!a.length) {
      saved.innerHTML =
        '<p class="empty">Bado hakuna faili lililohifadhiwa.</p>';
      return;
    }
    a.reverse().forEach((x) => {
      let row = document.createElement("div");
      row.className = "file";
      let ic = document.createElement("b");
      ic.className = "ficon";
      ic.textContent = x.ext.toUpperCase();
      let inf = document.createElement("div");
      inf.className = "finfo";
      let nm = document.createElement("div");
      nm.className = "fname";
      nm.textContent = x.name;
      let mt = document.createElement("div");
      mt.className = "fmeta";
      mt.textContent = size(x.size) + " · " + new Date(x.date).toLocaleString();
      inf.append(nm, mt);
      let acts = document.createElement("div");
      acts.className = "actions";
      let read = document.createElement("button");
      read.textContent = tr("read");
      read.onclick = () => readPDF(x);
      acts.append(read);
      let del = document.createElement("button");
      del.className = "delete";
      del.textContent = tr("del");
      del.onclick = () => removeFile(x.id);
      acts.append(del);
      row.append(ic, inf, acts);
      saved.append(row);
    });
  } catch (e) {
    msg.textContent = "Hifadhi ya kifaa haijafunguka. Jaribu tena.";
    msg.className = "error";
  }
}
async function removeFile(id) {
  if (!confirm("Futa faili hili kwenye kifaa?")) return;
  let d = await openDB();
  await new Promise((ok) => {
    let t = d.transaction(STORE, "readwrite");
    t.objectStore(STORE).delete(id);
    t.oncomplete = ok;
  });
  refresh();
}
input.addEventListener("change", async () => {
  let f = input.files[0];
  if (!f) return;
  let ext = f.name.split(".").pop().toLowerCase();
  if (ext !== "pdf") {
    msg.textContent =
      "Kwa sasa chagua PDF. Usaidizi wa Excel/CSV utaongezwa baada ya kuthibitisha muundo wake.";
    msg.className = "error";
    return;
  }
  try {
    let d = await openDB();
    await new Promise((ok, no) => {
      let t = d.transaction(STORE, "readwrite");
      t.objectStore(STORE).add({
        name: f.name,
        size: f.size,
        ext,
        blob: f,
        date: Date.now(),
      });
      t.oncomplete = ok;
      t.onerror = () => no(t.error);
    });
    msg.textContent = "Faili " + f.name + " limehifadhiwa kwenye kifaa hiki.";
    msg.className = "success";
    input.value = "";
    refresh();
  } catch (e) {
    msg.textContent =
      "Imeshindikana kuhifadhi faili. Hakikisha nafasi ya kifaa inatosha.";
    msg.className = "error";
  }
});
async function readPDF(file) {
  let panel = document.getElementById("extract-panel"),
    status = document.getElementById("extract-status"),
    out = document.getElementById("extract-text");
  panel.hidden = false;
  out.textContent = "";
  document.getElementById("analysis-panel").hidden = true;
  panel.scrollIntoView({ behavior: "smooth" });
  if (!window.pdfjsLib) {
    status.textContent =
      "Injini ya kusoma PDF haijapatikana. Washa internet kisha fungua ukurasa tena.";
    return;
  }
  status.textContent = "Inasoma PDF...";
  try {
    let data = await file.blob.arrayBuffer();
    pdfjsLib.disableWorker = true;
    let pdf = await pdfjsLib.getDocument({ data }).promise;
    let all = "";
    for (let p = 1; p <= pdf.numPages; p++) {
      let page = await pdf.getPage(p),
        content = await page.getTextContent();
      all +=
        "\n--- UKURASA " +
        p +
        " ---\n" +
        content.items.map((i) => i.str).join(" ") +
        "\n";
    }
    lastExtractedText = all;
    out.textContent =
      all.trim() ||
      "Hakuna maandishi yaliyopatikana. PDF inaweza kuwa scanned image inayohitaji OCR.";
    status.textContent =
      "Imesomwa kurasa " + pdf.numPages + ". Sasa bonyeza Chambua madaraja.";
    let b = document.createElement("button");
    b.textContent = tr("analyze");
    b.className = "primary";
    b.onclick = analyseGrades;
    status.append(" ", b);
  } catch (e) {
    status.textContent =
      "Imeshindikana kusoma PDF: " + (e.message || "Hitilafu isiyojulikana");
  }
}
function countGrades(text, pattern) {
  let counts = { A: 0, B: 0, C: 0, D: 0, F: 0 };
  let re = new RegExp(pattern, "gi"),
    m;
  while ((m = re.exec(text)) !== null) {
    let g = m[1].toUpperCase();
    if (counts[g] !== undefined) counts[g]++;
  }
  return counts;
}
function analyseGrades() {
  let t = lastExtractedText;
  if (!t) {
    alert("Soma PDF kwanza.");
    return;
  }
  lastAnalysis = SUBJECTS.map((s) => {
    let c = countGrades(t, s.pattern);
    let total = Object.values(c).reduce((a, b) => a + b, 0);
    let points = Object.entries(c).reduce(
      (sum, [g, n]) => sum + n * GRADE_POINTS[g],
      0
    );
    return {
      code: s.code,
      name: s.name[currentLanguage],
      ...c,
      total,
      gpa: total ? points / total : null,
      pass: c.A + c.B + c.C + c.D,
      passRate: total ? (100 * (c.A + c.B + c.C + c.D)) / total : 0,
    };
  }).filter((r) => r.total > 0);
  if (!lastAnalysis.length) {
    document.getElementById("analysis-status").textContent = tr("none");
    document.getElementById("analysis-table").innerHTML = "";
    document.getElementById("analysis-panel").hidden = false;
    return;
  }
  const ranked = [...lastAnalysis].sort(
    (a, b) => a.gpa - b.gpa || a.name.localeCompare(b.name)
  );
  ranked.forEach((r, i) => (r.rank = i + 1));
  lastAnalysis.forEach(
    (r) => (r.rank = ranked.find((x) => x.code === r.code).rank)
  );
  let html =
    "<p>" +
    tr("only") +
    '</p><div class="table-wrap"><table><thead><tr><th>' +
    tr("subject") +
    "</th><th>A</th><th>B</th><th>C</th><th>D</th><th>F</th><th>" +
    tr("total") +
    "</th></tr></thead><tbody>";
  for (let r of lastAnalysis)
    html += `<tr><th>${r.name} (${r.code})</th><td>${r.A}</td><td>${r.B}</td><td>${r.C}</td><td>${r.D}</td><td>${r.F}</td><td><b>${r.total}</b></td></tr>`;
  html += "</tbody></table></div>";
  html += `<h2 style="margin-top:24px">${tr("gpa")}</h2><p>${tr( "ranknote" )}</p><div class="table-wrap"><table><thead><tr><th>${tr( "rank" )}</th><th>${tr("subject")}</th><th>${tr("gpaCol")}</th><th>${tr( "passed" )}</th><th>${tr("rate")}</th></tr></thead><tbody>`;
  for (let r of ranked)
    html += `<tr><td>${r.rank}</td><th>${r.name} (${ r.code })</th><td><b>${r.gpa.toFixed(4)}</b></td><td>${r.pass}/${ r.total }</td><td>${r.passRate.toFixed(1)}%</td></tr>`;
  html +=
    "</tbody></table></div><p><b>Kanuni:</b> A=1, B=2, C=3, D=4, F=5. " +
    tr("gpaInfo") +
    "</p>";
  document.getElementById("analysis-table").innerHTML = html;
  document.getElementById("analysis-status").textContent =
    "Masomo " +
    lastAnalysis.length +
    " yenye madaraja yametambuliwa. Masomo yenye rekodi sifuri yameondolewa.";
  document.getElementById("analysis-panel").hidden = false;
  document
    .getElementById("analysis-panel")
    .scrollIntoView({ behavior: "smooth" });
  updateCombinationOptions();
}
function updateCombinationOptions() {
  let s = document.getElementById("combination-select");
  if (!s) return;
  s.value = "";
  renderCombination();
}
function renderCombination() {
  let code = document.getElementById("combination-select").value,
    box = document.getElementById("combination-analysis");
  if (!code) {
    box.textContent = tr("choose");
    return;
  }
  let required = COMBINATIONS[code] || [],
    found = required
      .map((c) => lastAnalysis.find((r) => r.code === c))
      .filter(Boolean);
  if (!found.length) {
    box.textContent = tr("noCombo");
    return;
  }
  let missing = required.filter((c) => !lastAnalysis.some((r) => r.code === c));
  let h = missing.length
    ? '<p class="warning">Masomo haya hayajatambuliwa: ' +
      missing.join(", ") +
      "</p>"
    : "";
  h +=
    '<div class="table-wrap"><table><thead><tr><th>Combination</th><th>' +
    tr("subject") +
    "</th><th>A</th><th>B</th><th>C</th><th>D</th><th>F</th><th>" +
    tr("total") +
    "</th><th>GPA</th></tr></thead><tbody>";
  found.forEach(
    (r) =>
      (h += `<tr><td>${code}</td><th>${r.name} (${r.code})</th><td>${ r.A }</td><td>${r.B}</td><td>${r.C}</td><td>${r.D}</td><td>${r.F}</td><td>${ r.total }</td><td>${r.gpa.toFixed(4)}</td></tr>`)
  );
  h +=
    "</tbody></table></div><p>Huu ni muhtasari wa masomo yanayounda combination. Mpangilio wa wanafunzi/class ranking utahitaji majina au index numbers pamoja na alama za kila mwanafunzi.</p>";
  box.innerHTML = h;
}
document
  .getElementById("combination-select")
  ?.addEventListener("change", renderCombination);
document.getElementById("download-csv").onclick = () => {
  if (!lastAnalysis.length) return;
  let rows = [
    [
      "Subject",
      "A",
      "B",
      "C",
      "D",
      "F",
      "Total",
      "Subject GPA",
      "Rank",
      "Passed",
      "Pass rate",
    ],
    ...lastAnalysis.map((r) => [
      r.code,
      r.A,
      r.B,
      r.C,
      r.D,
      r.F,
      r.total,
      r.gpa.toFixed(4),
      r.rank,
      r.pass,
      r.passRate.toFixed(1) + "%",
    ]),
  ];
  let csv = rows
    .map((r) =>
      r.map((v) => '"' + String(v).replace(/"/g, '""') + '"').join(",")
    )
    .join("\n");
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" })
  );
  a.download = "Manyunyu_Results_Analysis.csv";
  a.click();
  URL.revokeObjectURL(a.href);
};
document.getElementById("close-result").onclick = () =>
  (document.getElementById("extract-panel").hidden = true);
document.getElementById("language-select")?.addEventListener("change", (e) => {
  currentLanguage = e.target.value;
  document.documentElement.lang = currentLanguage;
  refresh();
  if (lastExtractedText) analyseGrades();
});
document.getElementById("theme-select")?.addEventListener("change", (e) => {
  currentTheme = e.target.value;
  document.body.classList.toggle("bw", currentTheme === "bw");
});
function net() {
  document.getElementById("connection").textContent = navigator.onLine
    ? "Online"
    : "Offline";
}
net();
addEventListener("online", net);
addEventListener("offline", net);
refresh();
if ("serviceWorker" in navigator)
  addEventListener("load", () =>
    navigator.serviceWorker.register("./service-worker.js").catch(() => {})
  );
