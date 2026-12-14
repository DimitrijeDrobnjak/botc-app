// =========================================================
// IMPORT SKRIPTE
// - JSON sa Script Tool-a (najpouzdanije)
// - PDF sa Script Tool-a (čita tekst direktno iz PDF-a)
// - Screenshot / slika (OCR preko tesseract.js)
// Rezultat: { title, roles: [imena rola iz custom skripte] }
// =========================================================
import { customScript } from "./data/custom";

const norm = (s) =>
  (s || "")
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z]/g, "");

const ALL_ROLES = Object.values(customScript).flat();
const ROLE_BY_NORM = new Map(ALL_ROLES.map((r) => [norm(r.name), r.name]));

// Dodatni nazivi koje Script Tool / OCR ponekad daju
const ALIASES = {
  alhadikhia: "alhadikhia",
  lilmonsta: "lilmonsta",
  poppygrower: "poppygrower",
  pithag: "pithag",
  devilsadvocate: "devilsadvocate",
  lordoftyphon: "lordoftyphon",
};

const NOT_TITLE = new Set([
  "townsfolk", "outsiders", "outsider", "minions", "minion", "demons", "demon",
  "travellers", "travelers", "fabled", "firstnight", "othernights", "othernight",
  "jinxes", "bloodontheclocktower", "nightorder", "notfirstnight",
]);

function levenshtein(a, b) {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(
        prev[j] + 1,
        cur[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
    prev = cur;
  }
  return prev[n];
}

// Pronađi rolu za normalizovan kandidat (tačno, alias, pa "fuzzy" za OCR greške)
function lookupRole(cand, allowFuzzy = true) {
  if (!cand || cand.length < 2) return null;
  const aliased = ALIASES[cand] || cand;
  if (ROLE_BY_NORM.has(aliased)) return ROLE_BY_NORM.get(aliased);
  if (!allowFuzzy || cand.length < 6) return null;
  const maxDist = cand.length >= 12 ? 3 : cand.length >= 8 ? 2 : 1;
  let best = null;
  let bestD = Infinity;
  let secondD = Infinity;
  for (const [k, name] of ROLE_BY_NORM) {
    if (Math.abs(k.length - cand.length) > maxDist) continue;
    const d = levenshtein(k, cand);
    if (d < bestD) {
      secondD = bestD;
      bestD = d;
      best = name;
    } else if (d < secondD) {
      secondD = d;
    }
  }
  // prihvati samo jasnog pobednika (da OCR greška ne "pogodi" pogrešnu rolu)
  return bestD <= maxDist && secondD > bestD ? best : null;
}

const isCapitalized = (w) => /^[A-Z]/.test(w || "");

// tipične OCR zamene cifara/znakova slovima (samo za reči iz OCR-a)
const ocrFix = (w) =>
  w.replace(/0/g, "o").replace(/[1|!]/g, "l").replace(/5/g, "s").replace(/8/g, "B");

// kratko "smeće" koje OCR pročita iz ikonice ispred imena (ali ne prave reči)
const COMMON_SHORT = new Set(["if", "of", "to", "is", "in", "on", "or", "be", "as", "at", "by", "it", "an", "no", "do", "we", "he", "me", "my", "up", "so"]);
const STOP_BEFORE = new Set([
  "the", "a", "an", "of", "your", "their", "this", "that", "is", "as", "any",
  "my", "his", "her", "its", "same", "which", "what", "if", "not", "no", "each",
]);
const isJunk = (w) => w.n.length <= 2 && !COMMON_SHORT.has(w.n);

// Iz linija teksta izvuci role (redom) i naslov skripte
export function matchRolesFromLines(lines) {
  const found = [];
  const seen = new Set();
  let title = "";
  let firstRoleLine = -1;

  lines.forEach((rawLine, lineIdx) => {
    const words = rawLine
      .split(/\s+/)
      .map((w) => {
        const fixed = /[A-Za-z]/.test(w) ? ocrFix(w) : w;
        return {
          raw: w,
          orig: fixed.replace(/^[^A-Za-z']+|[^A-Za-z']+$/g, ""),
          n: norm(fixed),
        };
      })
      .filter((w) => w.n);

    let i = 0;
    while (i < words.length) {
      let matched = null;
      let span = 0;
      for (let k = Math.min(3, words.length - i); k >= 1; k--) {
        const cand = words
          .slice(i, i + k)
          .map((w) => w.n)
          .join("");
        const role = lookupRole(cand, isCapitalized(words[i].orig));
        if (role) {
          matched = role;
          span = k;
          break;
        }
      }

      if (matched) {
        // na početku reda (dozvoli malo "smeća" od ikonice) uvek prihvati;
        // u sredini reda samo ako izgleda kao naslov sledeće role (Velikim slovom, pa opet Veliko slovo)
        const atStart =
          isCapitalized(words[i].orig) && words.slice(0, i).every(isJunk) && i <= 2;
        const next = words[i + span];
        const prev = words[i - 1];
        // ime role usred reda (spojene kolone): Veliko slovo, iza je kraj reda ili
        // novo Veliko slovo, a ispred nije član/predlog ("the King", "a Minion")
        const looksLikeHeading =
          isCapitalized(words[i].orig) &&
          (!next || isCapitalized(next.orig)) &&
          (!prev || /[.:;!?)\]]$/.test(prev.raw) || !STOP_BEFORE.has(prev.n));
        if (atStart || looksLikeHeading) {
          if (!seen.has(matched)) {
            seen.add(matched);
            found.push(matched);
          }
          if (firstRoleLine === -1) firstRoleLine = lineIdx;
        }
        i += span;
      } else {
        i += 1;
      }
    }
  });

  // naslov: prva "normalna" linija pre prve role
  const titleCandidates = lines.slice(0, firstRoleLine === -1 ? lines.length : firstRoleLine);
  for (const line of titleCandidates) {
    const clean = line.replace(/[^\p{L}\p{N}'&!?:,.\- ]/gu, " ").replace(/\s+/g, " ").trim();
    const n = norm(clean);
    if (n.length < 3) continue;
    if (NOT_TITLE.has(n)) continue;
    if (/^by\b/i.test(clean)) continue;
    // "Rak Mozga 2 by Skibidi" -> "Rak Mozga 2"
    title = clean.replace(/\s+by(\s+|(?=[a-z])).*$/i, "").trim() || clean;
    break;
  }

  return { title, roles: found };
}

// JSON sa Script Tool-a: ["washerwoman", ...] ili [{ id: "_meta", name }, { id: "washerwoman" }, ...]
export function parseScriptJson(text) {
  const data = JSON.parse(text);
  const list = Array.isArray(data) ? data : data?.roles || data?.characters || [];
  let title = "";
  const roles = [];
  const seen = new Set();
  list.forEach((entry) => {
    if (entry && typeof entry === "object" && entry.id === "_meta") {
      title = entry.name || "";
      return;
    }
    const id = typeof entry === "string" ? entry : entry?.id || entry?.name;
    const role = lookupRole(norm(id));
    if (role && !seen.has(role)) {
      seen.add(role);
      roles.push(role);
    }
  });
  if (!title && !Array.isArray(data) && data?.name) title = data.name;
  return { title, roles };
}

// PDF: izvuci tekst sa svake strane i složi ga u linije po Y koordinati
export async function linesFromPdf(file, onProgress) {
  const pdfjs = await import("pdfjs-dist");
  const workerUrl = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

  const data = new Uint8Array(await file.arrayBuffer());
  const pdf = await pdfjs.getDocument({ data }).promise;
  const lines = [];

  for (let p = 1; p <= pdf.numPages; p++) {
    onProgress?.(`Reading page ${p} of ${pdf.numPages}…`, p / pdf.numPages);
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const rows = new Map();
    content.items.forEach((item) => {
      if (!item.str || !item.str.trim()) return;
      const y = Math.round(item.transform[5] / 3) * 3;
      if (!rows.has(y)) rows.set(y, []);
      rows.get(y).push({ x: item.transform[4], s: item.str });
    });
    [...rows.entries()]
      .sort((a, b) => b[0] - a[0])
      .forEach(([, items]) => {
        // velike praznine u redu = posebne kolone -> posebne linije
        items.sort((a, b) => a.x - b.x);
        let current = "";
        let lastX = null;
        items.forEach((it) => {
          if (lastX !== null && it.x - lastX > 120) {
            if (current.trim()) lines.push(current.trim());
            current = "";
          }
          current += (current ? " " : "") + it.s;
          lastX = it.x;
        });
        if (current.trim()) lines.push(current.trim());
      });
  }
  return lines;
}

// Slika: uvećaj + pretvori u sivo, pa OCR (tesseract.js)
async function prepareImage(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = reject;
      im.src = url;
    });
    const scale = Math.min(3, Math.max(1, 2200 / img.naturalWidth));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    const ctx = canvas.getContext("2d");
    // bela podloga (providni PNG bi inače bio crn)
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    // 1) siva verzija sa pojačanim kontrastom (ceo tekst)
    const gray = document.createElement("canvas");
    gray.width = canvas.width;
    gray.height = canvas.height;
    const gctx = gray.getContext("2d");
    gctx.fillStyle = "#ffffff";
    gctx.fillRect(0, 0, gray.width, gray.height);
    gctx.filter = "grayscale(1) contrast(1.25)";
    gctx.drawImage(canvas, 0, 0);

    // 2) samo obojeni pikseli (imena rola su plava/crvena, opisi su crni)
    const color = document.createElement("canvas");
    color.width = canvas.width;
    color.height = canvas.height;
    const cctx = color.getContext("2d");
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const px = data.data;
    for (let i = 0; i < px.length; i += 4) {
      const r = px[i];
      const g = px[i + 1];
      const b = px[i + 2];
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const ink = max - min > 55 && (r + g + b) / 3 < 200;
      const v = ink ? 0 : 255;
      px[i] = v;
      px[i + 1] = v;
      px[i + 2] = v;
      px[i + 3] = 255;
    }
    cctx.putImageData(data, 0, 0);

    return { gray, color };
  } finally {
    URL.revokeObjectURL(url);
  }
}

const textToLines = (text) =>
  (text || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

// OCR slike. Prvi prolaz = automatski raspored stranice; ako nađe malo rola,
// drugi prolaz = "sparse text" (bolji za rasute natpise), pa se rezultati spoje.
export async function rolesFromImage(file, onProgress) {
  onProgress?.("Loading text recognition…", 0.02);
  const mod = await import("tesseract.js");
  const createWorker = mod.createWorker || mod.default?.createWorker;
  let pass = 1;
  const worker = await createWorker("eng", 1, {
    logger: (m) => {
      if (m.status === "recognizing text") {
        const base = pass === 1 ? 0.1 : 0.55;
        onProgress?.(
          pass === 1 ? "Reading the image…" : "Reading character names…",
          base + m.progress * 0.45
        );
      } else if (m.status && pass === 1) {
        onProgress?.("Loading text recognition…", 0.06);
      }
    },
  });
  try {
    const { gray, color } = await prepareImage(file);

    // prolaz 1: ceo tekst, automatsko prepoznavanje kolona (PSM 3).
    // tesseract.js podrazumevano čita sve kao jedan blok (PSM 6), što spaja kolone.
    await worker.setParameters({ tessedit_pageseg_mode: "3" });
    const first = await worker.recognize(gray);
    const a = matchRolesFromLines(textToLines(first.data.text));

    // prolaz 2: samo obojena imena, "sparse text" režim
    pass = 2;
    await worker.setParameters({ tessedit_pageseg_mode: "11" });
    const second = await worker.recognize(color);
    const b = matchRolesFromLines(textToLines(second.data.text));

    return {
      title: a.title || "",
      roles: [...new Set([...a.roles, ...b.roles])],
    };
  } finally {
    await worker.terminate();
  }
}

// Glavna funkcija: prepozna tip fajla i vrati { title, roles }
export async function importScriptFile(file, onProgress) {
  const name = (file.name || "").toLowerCase();
  const type = file.type || "";

  if (type.includes("json") || name.endsWith(".json")) {
    return parseScriptJson(await file.text());
  }

  let result;
  if (type === "application/pdf" || name.endsWith(".pdf")) {
    result = matchRolesFromLines(await linesFromPdf(file, onProgress));
  } else if (type.startsWith("image/") || /\.(png|jpe?g|webp|bmp|gif)$/.test(name)) {
    result = await rolesFromImage(file, onProgress);
  } else {
    throw new Error("Unsupported file. Use a screenshot, a PDF or a JSON file.");
  }

  if (!result.title) {
    result.title = (file.name || "").replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
  }
  return result;
}
