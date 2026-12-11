// Verso Natale cards. Usage (from the repo root):
//   (cd tools/verso-natale && npm i --no-save @fontsource/lora @fontsource/ibm-plex-sans)
//   node tools/verso-natale/render.cjs <day 1-14> <out dir>
// Writes <out>/verso-natale-<day>-bi.jpg (Threads: Italian + English),
// -it.jpg (Chiesa EverGrace Instagram) and -en.jpg (personal Instagram), plus captions.json.
const fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const DIR = __dirname, ROOT = path.resolve(DIR, "../..");
const day = +process.argv[2], out = path.resolve(process.argv[3] || ".");
const d = JSON.parse(fs.readFileSync(path.join(DIR, "data.json"), "utf8")).find((x) => x.day === day);
if (!d) throw new Error("no day " + day);
fs.mkdirSync(out, { recursive: true });
const font = (p) => "file://" + path.join(DIR, "node_modules/@fontsource", p);
const logo = "file://" + path.join(ROOT, "logo.png");

function page(lang) {
  const it = lang !== "en", en = lang !== "it";
  const kick = lang === "it" ? "Verso Natale" : lang === "en" ? "Toward Christmas" : "Verso Natale · Toward Christmas";
  const of = lang === "en" ? "of 14" : "di 14";
  const scene = lang === "en" ? d.scene_en : d.scene_it;
  const ref = lang === "en" ? d.ref_en : d.ref_it;
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Lora;font-weight:400;src:url(${font("lora/files/lora-latin-400-normal.woff2")})}
@font-face{font-family:Lora;font-weight:400;font-style:italic;src:url(${font("lora/files/lora-latin-400-italic.woff2")})}
@font-face{font-family:Lora;font-weight:500;src:url(${font("lora/files/lora-latin-500-normal.woff2")})}
@font-face{font-family:Plex;font-weight:400;src:url(${font("ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff2")})}
@font-face{font-family:Plex;font-weight:500;src:url(${font("ibm-plex-sans/files/ibm-plex-sans-latin-500-normal.woff2")})}
*{box-sizing:border-box;margin:0}
body{width:1080px;height:1350px;background:#F3EFE7;color:#1F2326;font-family:Plex,sans-serif}
.card{width:1080px;height:1350px;padding:96px 100px 80px;display:flex;flex-direction:column}
.top{display:flex;align-items:center;justify-content:space-between}
.kick{font-size:24px;letter-spacing:.2em;text-transform:uppercase;color:#2B5870;font-weight:500}
.day{font-family:Lora,serif;font-size:26px;color:#2E5A47;text-align:right}
.day b{font-size:64px;font-weight:500;display:block;line-height:1}
.grow{flex:1}
.bar{width:110px;height:5px;background:#B23A2E;margin-bottom:52px}
.scene{font-size:26px;letter-spacing:.14em;text-transform:uppercase;color:#6B6F72;margin-bottom:28px}
h1{font-family:Lora,serif;font-weight:400;font-size:${lang === "bi" ? 70 : 78}px;line-height:1.12}
h1 em{color:#2E5A47}
.l2{font-family:Lora,serif;font-size:42px;line-height:1.3;margin-top:36px}
.en{font-family:Lora,serif;font-style:italic;font-size:34px;line-height:1.35;color:#4A4F52;margin-top:40px}
.en em{font-style:italic}
.foot{display:flex;align-items:center;gap:20px;border-top:2px solid #DCD4C6;padding-top:30px;font-size:24px;color:#4A4F52}
.foot img{width:64px;height:64px}
.foot b{font-family:Lora,serif;font-weight:500;font-size:28px;color:#1F2326;display:block}
.ref{margin-left:auto;font-family:Lora,serif;font-size:30px;color:#2B5870}
</style></head><body><div class="card">
<div class="top"><span class="kick">${kick}</span><span class="day"><b>${d.day}</b>${of}</span></div>
<div class="grow"></div><div class="bar"></div>
<p class="scene">${scene}</p>
${it ? `<h1>${d.head_it}</h1><p class="l2">${d.line_it}</p>` : `<h1>${d.head_en}</h1><p class="l2">${d.line_en}</p>`}
${lang === "bi" ? `<p class="en">${d.head_en.replace(/<\/?em>/g, "")} ${d.line_en}</p>` : ""}
<div class="grow"></div>
<div class="foot"><img src="${logo}"><span><b>Chiesa EverGrace</b>evergrace.it</span><span class="ref">${ref}</span></div>
</div></body></html>`;
}

const strip = (s) => s.replace(/<\/?em>/g, "");
const captions = {
  threads: `${d.verse_it}\n${d.ref_it}\n\n${d.verse_en}\n${d.ref_en}\n\nVerso Natale · Toward Christmas ${d.day}/14`,
  ig_it: `${d.verse_it}\n${d.ref_it}\n\n${strip(d.head_it)} ${d.line_it}\n\nVerso Natale · ${d.day}/14\nChiesa EverGrace · Messina, Papardo, Villafranca\nevergrace.it\n\n#VersoNatale #Natale #Messina #ChiesaEverGrace #Grazia`,
  ig_en: `${d.verse_en}\n${d.ref_en}\n\n${strip(d.head_en)} ${d.line_en}\n\nToward Christmas · ${d.day}/14\n\n#TowardChristmas #Christmas #Grace #FinishedWork`,
};

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1350 } });
  for (const lang of ["bi", "it", "en"]) {
    const f = path.join(out, `_card-${lang}.html`);
    fs.writeFileSync(f, page(lang));
    await p.goto("file://" + f);
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(300);
    await p.screenshot({ path: path.join(out, `verso-natale-${d.day}-${lang}.jpg`), type: "jpeg", quality: 92 });
    fs.unlinkSync(f);
  }
  await b.close();
  fs.writeFileSync(path.join(out, "captions.json"), JSON.stringify({ day: d.day, date: d.date, ...captions }, null, 1));
  console.log("ok", out);
})().catch((e) => { console.error(e); process.exit(1); });
