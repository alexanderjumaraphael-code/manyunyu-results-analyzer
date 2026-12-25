const DB = "ManyunyuResultsDB",
  STORE = "uploadedFiles";
const input = document.getElementById("result-file"),
  msg = document.getElementById("message");
const saved = document.getElementById("saved"),
  count = document.getElementById("count");
let lastExtractedText = "",
  lastAnalysis = [],
  currentLanguage = "sw";
const GRADE_POINTS = { A: 1, B: 2, C: 3, D: 4, F: 5 };
const SUBJECTS = [
  {
    code: "HIST",
    sw: "Historia",
    en: "History",
    re: String.raw`HIST\s*[-–:]\s*['’]?([A-F])['’]?`,
    exclude: String.raw`HIST\s+TZ`,
  },
  {
    code: "HIST TZ",
    sw: "Historia ya Tanzania",
    en: "History of Tanzania",
    re: String.raw`HIST\s+TZ\s*[-–:]\s*['’]?([A-F])['’]?`,
  },
  {
    code: "GEO",
    sw: "Jiografia",
    en: "Geography",
    re: String.raw`GEO\s*[-–:]\s*['’]?([A-F])['’]?`,
  },
  {
    code: "KISW",
    sw: "Kiswahili",
    en: "Kiswahili",
    re: String.raw`KISW\s*[-–:]\s*['’]?([A-F])['’]?`,
  },
  {
    code: "ENGL",
    sw: "Kiingereza",
    en: "English",
    re: String.raw`ENGL\s*[-–:]\s*['’]?([A-F])['’]?`,
  },
  {
    code: "LIT ENG",
    sw: "Fasihi ya Kiingereza",
    en: "Literature in English",
    re: String.raw`LIT\s+ENG\s*[-–:]\s*['’]?([A-F])['’]?`,
  },
  {
    code: "CIV",
    sw: "Uraia",
    en: "Civics",
    re: String.raw`CIV\s*[-–:]\s*['’]?([A-F])['’]?`,
  },
  {
    code: "CHEM",
    sw: "Kemia",
    en: "Chemistry",
    re: String.raw`CHEM\s*[-–:]\s*['’]?([A-F])['’]?`,
  },
  {
    code: "BIO",
    sw: "Biolojia",
    en: "Biology",
    re: String.raw`BIO\s*[-–:]\s*['’]?([A-F])['’]?`,
  },
  {
    code: "MATH",
    sw: "Hisabati",
    en: "Mathematics",
    re: String.raw`(?:B\s*\/\s*)?MATH\s*[-–:]\s*['’]?([A-F])['’]?`,
  },
  {
    code: "PHY",
    sw: "Fizikia",
    en: "Physics",
    re: String.raw`PHY\s*[-–:]\s*['’]?([A-F])['’]?`,
  },
  {
    code: "B/STUDIES",
    sw: "Masomo ya Biashara",
    en: "Business Studies",
    re: String.raw`B\s*\/\s*STUDIES\s*[-–:]\s*['’]?([A-F])['’]?`,
  },
  {
    code: "FAS",
    sw: "Fasihi",
    en: "Literature",
    re: String.raw`FAS\s*[-–:]\s*['’]?([A-F])['’]?`,
  },
  {
    code: "LING",
    sw: "Linguistics",
    en: "Linguistics",
    re: String.raw`LING\s*[-–:]\s*['’]?([A-F])['’]?`,
  },
];
const COMBOS = {
  PCB: ["PHY", "CHEM", "BIO"],
  HKL: ["HIST", "KISW", "ENGL"],
  HGK: ["HIST", "GEO", "KISW"],
  HGFa: ["HIST", "GEO", "FAS"],
  HGLi: ["HIST", "GEO", "LING"],
  HGL: ["HIST", "GEO", "ENGL"],
};
const words = {
  sw: {
    read: "Soma faili",
    del: "Futa",
    none: "Hakuna madaraja yaliyotambuliwa kwenye faili hili.",
    total: "Jumla ya rekodi za madaraja",
    subjects: "Masomo yaliyotambuliwa",
    best: "Somo lenye GPA ndogo",
    passed: "Waliofaulu",
    gpa: "GPA ya somo",
    rank: "Nafasi",
    subject: "Somo",
    passrate: "Asilimia ya ufaulu",
    choose: "Chagua combination",
    noCombo: "Hakuna data ya kutosha kwa combination hii.",
    only: "Masomo yenye rekodi halisi pekee ndiyo yameonyeshwa.",
  },
  en: {
    read: "Read file",
    del: "Delete",
    none: "No grades were detected in this file.",
    total: "Total grade records",
    subjects: "Detected subjects",
    best: "Lowest subject GPA",
    passed: "Passed",
    gpa: "Subject GPA",
    rank: "Rank",
    subject: "Subject",
    passrate: "Pass rate",
    choose: "Choose a combination",
    noCombo: "There is not enough data for this combination.",
    only: "Only subjects with actual records are displayed.",
  },
};
const tr = (k) => words[currentLanguage][k] || k;
function openDB() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () =>
      r.result.createObjectStore(STORE, { keyPath: "id", autoIncrement: true });
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
function fmtSize(n) {
  return n < 1024
    ? n + " B"
    : n < 1048576
    ? (n / 1024).toFixed(1) + " KB"
    : (n / 1048576).toFixed(2) + " MB";
}
async function getFiles() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const r = db.transaction(STORE).objectStore(STORE).getAll();
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
async function refresh() {
  try {
    const files = (await getFiles()).reverse();
    count.textContent = files.length;
    saved.innerHTML = "";
    if (!files.length) {
      saved.innerHTML =
        '<p class="empty">Bado hakuna faili lililohifadhiwa.</p>';
      return;
    }
    files.forEach((f) => {
      const row = document.createElement("div");
      row.className = "file-row";
      row.innerHTML = `<span class="file-badge">${f.ext.toUpperCase()}</span><div class="file-info"><strong>${escapeHtml( f.name )}</strong><small>${fmtSize(f.size)} · ${new Date( f.date ).toLocaleString()}</small></div>`;
      const actions = document.createElement("div");
      actions.className = "file-actions";
      const read = document.createElement("button");
      read.className = "button button-small";
      read.textContent = tr("read");
      read.onclick = () => readFile(f);
      const del = document.createElement("button");
      del.className = "button button-small button-light";
      del.textContent = tr("del");
      del.onclick = () => deleteFile(f.id);
      actions.append(read, del);
      row.append(actions);
      saved.append(row);
    });
  } catch (e) {
    msg.textContent = "Hifadhi ya kifaa haijafunguka.";
    msg.className = "status error";
  }
}
function escapeHtml(s) {
  return String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[
        c
      ])
  );
}
async function deleteFile(id) {
  if (!confirm("Futa faili hili kwenye kifaa?")) return;
  const db = await openDB();
  await new Promise((resolve) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = resolve;
  });
  refresh();
}
input.addEventListener("change", async () => {
  const f = input.files[0];
  if (!f) return;
  const ext = f.name.split(".").pop().toLowerCase();
  if (!["pdf", "docx", "xlsx", "xls", "csv"].includes(ext)) {
    msg.textContent =
      "Aina hii ya faili haitumiki. Tumia PDF, DOCX, XLSX, XLS au CSV.";
    msg.className = "status error";
    return;
  }
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).add({
        name: f.name,
        size: f.size,
        ext,
        blob: f,
        date: Date.now(),
      });
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    msg.textContent = "Faili limehifadhiwa kwenye kifaa hiki.";
    msg.className = "status success";
    input.value = "";
    refresh();
  } catch (e) {
    msg.textContent = "Imeshindikana kuhifadhi faili.";
    msg.className = "status error";
  }
});
async function extractText(file) {
  const buf = await file.blob.arrayBuffer();
  if (file.ext === "pdf") {
    if (!window.pdfjsLib)
      throw Error("PDF.js haijapatikana. Fungua mtandao kisha jaribu tena.");
    pdfjsLib.disableWorker = true;
    const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
    let text = "";
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p),
        content = await page.getTextContent();
      text += "\n" + content.items.map((x) => x.str).join(" ") + "\n";
    }
    return text;
  }
  if (file.ext === "docx") {
    if (!window.mammoth)
      throw Error("Mammoth haijapatikana. Fungua mtandao kisha jaribu tena.");
    const result = await mammoth.extractRawText({ arrayBuffer: buf });
    return result.value;
  }
  if (file.ext === "xlsx" || file.ext === "xls") {
    if (!window.XLSX)
      throw Error(
        "Excel reader haijapatikana. Fungua mtandao kisha jaribu tena."
      );
    const wb = XLSX.read(buf, { type: "array" });
    return wb.SheetNames.map((n) => XLSX.utils.sheet_to_csv(wb.Sheets[n])).join(
      "\n"
    );
  }
  return new TextDecoder("utf-8").decode(buf);
}
async function readFile(file) {
  const panel = document.getElementById("extract-panel");
  panel.hidden = false;
  document.getElementById("analysis-panel").hidden = true;
  const status = document.getElementById("extract-status"),
    out = document.getElementById("extract-text");
  status.textContent = "Inasoma faili...";
  out.textContent = "";
  panel.scrollIntoView({ behavior: "smooth" });
  try {
    lastExtractedText = await extractText(file);
    out.textContent =
      lastExtractedText.trim() ||
      "Hakuna maandishi yaliyopatikana. Ikiwa PDF ni picha iliyochanganuliwa, itahitaji OCR.";
    status.textContent =
      "Usomaji umekamilika. Bonyeza hapa kuchambua madaraja.";
    const b = document.createElement("button");
    b.className = "button";
    b.textContent = "Chambua madaraja";
    b.onclick = analyseGrades;
    status.append(" ", b);
  } catch (e) {
    status.textContent = "Hitilafu: " + e.message;
  }
}
function countGrades(text, pattern) {
  const counts = { A: 0, B: 0, C: 0, D: 0, F: 0 };
  const re = new RegExp(pattern, "gi");
  let m;
  while ((m = re.exec(text)) !== null) {
    const g = m[1].toUpperCase();
    if (g in counts) counts[g]++;
  }
  return counts;
}
function analyseGrades() {
  if (!lastExtractedText) {
    alert("Soma faili kwanza.");
    return;
  }
  lastAnalysis = SUBJECTS.map((s) => {
    let text = lastExtractedText;
    if (s.exclude) text = text.replace(new RegExp(s.exclude, "gi"), "");
    const c = countGrades(text, s.re);
    const total = Object.values(c).reduce((a, b) => a + b, 0),
      points = Object.entries(c).reduce(
        (a, [g, n]) => a + n * GRADE_POINTS[g],
        0
      );
    return {
      code: s.code,
      name: s[currentLanguage],
      ...c,
      total,
      gpa: total ? points / total : null,
      passed: c.A + c.B + c.C + c.D,
      passRate: total ? (100 * (c.A + c.B + c.C + c.D)) / total : 0,
    };
  }).filter((r) => r.total > 0);
  const panel = document.getElementById("analysis-panel");
  panel.hidden = false;
  if (!lastAnalysis.length) {
    document.getElementById("analysis-status").textContent = tr("none");
    return;
  }
  const ranked = [...lastAnalysis].sort((a, b) => a.gpa - b.gpa);
  ranked.forEach((r, i) => (r.rank = i + 1));
  lastAnalysis.forEach(
    (r) => (r.rank = ranked.find((x) => x.code === r.code).rank)
  );
  const total = lastAnalysis.reduce((a, r) => a + r.total, 0),
    passed = lastAnalysis.reduce((a, r) => a + r.passed, 0),
    best = ranked[0];
  document.getElementById(
    "analysis-status"
  ).textContent = `Masomo ${lastAnalysis.length} yenye rekodi yametambuliwa. Rekodi za madaraja: ${total}.`;
  document.getElementById(
    "summary-cards"
  ).innerHTML = `<article class="metric"><span>${tr( "total" )}</span><strong>${total.toLocaleString()}</strong><small>Grade entries</small></article><article class="metric"><span>${tr( "subjects" )}</span><strong>${ lastAnalysis.length }</strong><small>Subjects detected</small></article><article class="metric"><span>${tr( "passed" )}</span><strong>${passed.toLocaleString()}</strong><small>${( (100 * passed) / total ).toFixed(1)}% ya rekodi</small></article><article class="metric"><span>${tr( "best" )}</span><strong>${escapeHtml( best.code )}</strong><small>GPA ${best.gpa.toFixed(3)}</small></article>`;
  let html =
    '<div class="table-wrap"><table><thead><tr><th>' +
    tr("subject") +
    "</th><th>A</th><th>B</th><th>C</th><th>D</th><th>F</th><th>Jumla</th></tr></thead><tbody>";
  lastAnalysis.forEach(
    (r) =>
      (html += `<tr><th>${escapeHtml(r.name)} (${r.code})</th><td>${ r.A }</td><td>${r.B}</td><td>${r.C}</td><td>${r.D}</td><td>${ r.F }</td><td><b>${r.total}</b></td></tr>`)
  );
  html += "</tbody></table></div>";
  document.getElementById("analysis-table").innerHTML = html;
  document.getElementById("ranking-table").innerHTML =
    '<div class="table-wrap"><table><thead><tr><th>Nafasi</th><th>' +
    tr("subject") +
    "</th><th>" +
    tr("gpa") +
    "</th><th>Waliofaulu</th><th>" +
    tr("passrate") +
    "</th></tr></thead><tbody>" +
    ranked
      .map(
        (r) =>
          `<tr><td>${r.rank}</td><th>${escapeHtml(r.name)} (${ r.code })</th><td>${r.gpa.toFixed(4)}</td><td>${r.passed}/${ r.total }</td><td>${r.passRate.toFixed(1)}%</td></tr>`
      )
      .join("") +
    "</tbody></table></div>";
  document.getElementById("grade-chart").innerHTML = lastAnalysis
    .map(
      (r) =>
        `<div class="chart-row"><strong>${escapeHtml( r.code )}</strong><div class="bar-stack">${["A", "B", "C", "D", "F"] .map( (g) => `<span class="bar grade-${g}" style="width:${ (100 * r[g]) / r.total }%"></span>` ) .join("")}</div><small>${r.total}</small></div>`
    )
    .join("");
  renderCombination();
  panel.scrollIntoView({ behavior: "smooth" });
}
function renderCombination() {
  const code = document.getElementById("combination-select").value,
    box = document.getElementById("combination-analysis");
  if (!code) {
    box.textContent = tr("choose");
    return;
  }
  const req = COMBOS[code] || [],
    found = req
      .map((c) => lastAnalysis.find((r) => r.code === c))
      .filter(Boolean);
  if (!found.length) {
    box.textContent = tr("noCombo");
    return;
  }
  box.innerHTML =
    '<div class="table-wrap"><table><thead><tr><th>Combination</th><th>Somo</th><th>Jumla</th><th>GPA</th></tr></thead><tbody>' +
    found
      .map(
        (r) =>
          `<tr><td>${code}</td><th>${escapeHtml(r.name)} (${r.code})</th><td>${ r.total }</td><td>${r.gpa.toFixed(4)}</td></tr>`
      )
      .join("") +
    "</tbody></table></div><p>Huu ni muhtasari wa masomo yanayotambulika. Nafasi za wanafunzi zinahitaji rekodi za kila mwanafunzi.</p>";
}
document
  .getElementById("combination-select")
  .addEventListener("change", renderCombination);
function exportRows() {
  return [
    [
      "Somo",
      "A",
      "B",
      "C",
      "D",
      "F",
      "Jumla",
      "GPA",
      "Nafasi",
      "Waliofaulu",
      "Ufaulu %",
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
      r.passed,
      r.passRate.toFixed(1),
    ]),
  ];
}
document.getElementById("download-csv").onclick = () => {
  if (!lastAnalysis.length) return;
  const csv = exportRows()
    .map((r) =>
      r.map((v) => '"' + String(v).replace(/"/g, '""') + '"').join(",")
    )
    .join("\n");
  downloadBlob(
    "\ufeff" + csv,
    "Manyunyu_Analysis.csv",
    "text/csv;charset=utf-8"
  );
};
document.getElementById("download-xlsx").onclick = () => {
  if (!lastAnalysis.length) return;
  if (!window.XLSX) {
    alert("Excel export haijapatikana.");
    return;
  }
  const ws = XLSX.utils.aoa_to_sheet(exportRows()),
    wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Uchambuzi");
  XLSX.writeFile(wb, "Manyunyu_Analysis.xlsx");
};
document.getElementById("download-pdf").onclick = () => window.print();
function downloadBlob(content, name, type) {
  const url = URL.createObjectURL(new Blob([content], { type })),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
document.getElementById("close-result").onclick = () =>
  (document.getElementById("extract-panel").hidden = true);
document.getElementById("language-select").onchange = (e) => {
  currentLanguage = e.target.value;
  document.documentElement.lang = currentLanguage;
  refresh();
  if (lastExtractedText) analyseGrades();
};
document.getElementById("theme-select").onchange = (e) =>
  document.body.classList.toggle("bw", e.target.value === "bw");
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
