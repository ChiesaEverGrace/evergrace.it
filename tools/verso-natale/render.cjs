// Verso Natale cards. Usage (from the repo root):
//   (cd tools/verso-natale && npm i --no-save @fontsource/lora @fontsource/ibm-plex-sans)
//   node tools/verso-natale/render.cjs <day 1-14> <out dir> [style]
// style: a (Crema, default) · b (Notte) · c (Luce) · all (renders all three)
// Writes <out>/verso-natale-<day>-<lang>[-<style>].jpg — lang bi (Threads: Italian + English),
// it (Chiesa EverGrace Instagram), en (personal Instagram) — plus captions.json.
// Style a keeps the plain file names (verso-natale-<day>-bi.jpg); b and c add "-b"/"-c".
const fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const DIR = __dirname, ROOT = path.resolve(DIR, "../..");
const day = +process.argv[2], out = path.resolve(process.argv[3] || ".");
const styleArg = (process.argv[4] || "a").toLowerCase();
const STYLES = styleArg === "all" ? ["a", "b", "c"] : [styleArg];
if (STYLES.some((x) => !"abc".includes(x) || x.length !== 1)) throw new Error("style must be a, b, c or all");
const d = JSON.parse(fs.readFileSync(path.join(DIR, "data.json"), "utf8")).find((x) => x.day === day);
if (!d) throw new Error("no day " + day);
fs.mkdirSync(out, { recursive: true });
const font = (p) => "file://" + path.join(DIR, "node_modules/@fontsource", p);
const logo = "file://" + path.join(ROOT, "logo.png");

// A snippet of the verse for the card, shown with its reference above the footer: the whole
// verse when it is short, otherwise cut at the last clause break (, ; : … ! .) before MAX
// characters, with an ellipsis. A day can override it with "snip_it" / "snip_en" in data.json.
// The Threads card (bi) shows the Italian snippet.
const MAX = 96;
function snip(v) {
  const open = v[0], close = v[v.length - 1], body = v.slice(1, -1).trim();
  if (body.length <= MAX) return v;
  const head = body.slice(0, MAX);
  const cut = Math.max(...[",", ";", ":", "…", "!", "."].map((c) => head.lastIndexOf(c)));
  const kept = (cut > 30 ? head.slice(0, cut) : head.slice(0, head.lastIndexOf(" "))).replace(/[\s,;:.!…]+$/, "");
  return open + kept + "…" + close;
}
const snipIt = d.snip_it || snip(d.verse_it), snipEn = d.snip_en || snip(d.verse_en);

function page(lang, style) {
  const it = lang !== "en", en = lang !== "it";
  const kick = lang === "it" ? "Verso Natale" : lang === "en" ? "Toward Christmas" : "Verso Natale · Toward Christmas";
  const of = lang === "en" ? "of 14" : "di 14";
  const scene = lang === "en" ? d.scene_en : d.scene_it;
  const ref = lang === "en" ? d.ref_en : d.ref_it;
  const verse = lang === "en" ? snipEn : snipIt;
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
.verse{font-family:Lora,serif;font-style:italic;font-size:${lang === "bi" ? 29 : 32}px;line-height:1.4;color:#2E5A47;border-left:4px solid #B23A2E;padding-left:28px;margin-bottom:44px}
.verse span{display:block;font-family:Plex,sans-serif;font-style:normal;font-size:22px;letter-spacing:.12em;text-transform:uppercase;color:#6B6F72;margin-top:10px}
${style === "b" ? THEME_B : style === "c" ? THEME_C(lang) : ""}
</style></head><body>${style === "b" ? STARS : ""}<div class="card">
<div class="top"><span class="kick">${kick}</span><span class="day"><b>${d.day}</b>${of}</span></div>
<div class="grow"></div><div class="bar"></div>
<p class="scene">${scene}</p>
${it ? `<h1>${d.head_it}</h1><p class="l2">${d.line_it}</p>` : `<h1>${d.head_en}</h1><p class="l2">${d.line_en}</p>`}
${lang === "bi" ? `<p class="en">${d.head_en.replace(/<\/?em>/g, "")} ${d.line_en}</p>` : ""}
<div class="grow"></div>
<p class="verse">${verse}<span>${ref}</span></p>
<div class="foot"><img src="${logo}"><span><b>Chiesa EverGrace</b>evergrace.it</span></div>
</div></body></html>`;
}

// B · Notte: night sky, gold accents, cream type.
const THEME_B = `
body{background:radial-gradient(ellipse at 50% 0%,#24395A 0%,#132238 55%,#0C1726 100%);color:#F3EDE0}
.stars{position:absolute;inset:0;pointer-events:none}
.card{position:relative}
.kick{color:#D9B76A}.day{color:#D9B76A}
.bar{background:#D9B76A;width:70px;height:3px}
.scene{color:#A9B4C2}
h1 em{color:#E7C982}
.l2{color:#E9E2D4}
.en{color:#B9C1CC}
.foot{border-top-color:rgba(217,183,106,.35);color:#B9C1CC}
.foot b{color:#F3EDE0}
.foot img{background:#F3EDE0;border-radius:50%;padding:6px}
.verse{color:#E7C982;border-left-color:#D9B76A}
.verse span{color:#A9B4C2}`;
const STARS = (() => {
  let r = 7, dots = "";
  const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < 70; i++) dots += `<circle cx="${(rnd() * 1080).toFixed(0)}" cy="${(rnd() * 520).toFixed(0)}" r="${(rnd() * 1.8 + .6).toFixed(1)}" fill="#F3EDE0" opacity="${(rnd() * .5 + .2).toFixed(2)}"/>`;
  dots += `<g transform="translate(890 360)" fill="#E7C982"><path d="M0-46 L7-7 L46 0 L7 7 L0 46 L-7 7 L-46 0 L-7-7Z" opacity=".95"/><circle r="70" fill="#E7C982" opacity=".08"/></g>`;
  return `<svg class="stars" width="1080" height="1350" viewBox="0 0 1080 1350">${dots}</svg>`;
})();
// C · Luce: white, centred, a single red star, large serif.
const THEME_C = (lang) => `
body{background:#FFFFFF}
.card{text-align:center;align-items:stretch;padding:110px 110px 80px}
.top{justify-content:center;flex-direction:column;gap:18px}
.kick{color:#B23A2E;letter-spacing:.28em;font-size:22px}
.day{text-align:center;color:#8A8F93;font-size:22px;letter-spacing:.12em}
.day b{display:inline;margin-right:.4em;font-size:22px;font-family:Plex,sans-serif;font-weight:500;color:#8A8F93}
.bar{margin:0 auto 48px;width:0;height:0;background:none;border-left:22px solid transparent;border-right:22px solid transparent;border-bottom:0;position:relative}
.bar::before{content:"\\2726";position:absolute;left:-20px;top:-34px;font-size:40px;color:#B23A2E}
.scene{color:#8A8F93}
h1{font-size:${lang === "bi" ? 68 : 80}px}
h1 em{color:#B23A2E;font-style:italic}
.l2{color:#33383B}
.en{color:#6B6F72}
.foot{border-top:1px solid #E6E1D8;justify-content:flex-start;text-align:left}
.verse{border-left:0;padding-left:0;color:#B23A2E}`;

const strip = (s) => s.replace(/<\/?em>/g, "");
const captions = {
  threads: `${d.verse_it}\n${d.ref_it}\n\n${d.verse_en}\n${d.ref_en}\n\nVerso Natale · Toward Christmas ${d.day}/14`,
  ig_it: `${d.verse_it}\n${d.ref_it}\n\n${strip(d.head_it)} ${d.line_it}\n\nVerso Natale · ${d.day}/14\nChiesa EverGrace · Messina, Papardo, Villafranca\nevergrace.it\n\n#VersoNatale #Natale #Messina #ChiesaEverGrace #Grazia`,
  ig_en: `${d.verse_en}\n${d.ref_en}\n\n${strip(d.head_en)} ${d.line_en}\n\nToward Christmas · ${d.day}/14\n\n#TowardChristmas #Christmas #Grace #FinishedWork`,
};

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1350 } });
  for (const style of STYLES) for (const lang of ["bi", "it", "en"]) {
    const f = path.join(out, `_card-${lang}-${style}.html`);
    fs.writeFileSync(f, page(lang, style));
    await p.goto("file://" + f);
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(300);
    const suffix = style === "a" ? "" : "-" + style;
    await p.screenshot({ path: path.join(out, `verso-natale-${d.day}-${lang}${suffix}.jpg`), type: "jpeg", quality: 92 });
    fs.unlinkSync(f);
  }
  if (STYLES.length === 3) {
    // Side-by-side sheet of the three options (English card), labelled A / B / C, for the morning pick.
    const names = { a: "A · Crema", b: "B · Notte", c: "C · Luce" };
    const cells = STYLES.map((st) => `<figure><img src="file://${path.join(out, `verso-natale-${d.day}-en${st === "a" ? "" : "-" + st}.jpg`)}"><figcaption>${names[st]}</figcaption></figure>`).join("");
    const f = path.join(out, "_sheet.html");
    fs.writeFileSync(f, `<!doctype html><meta charset="utf-8"><style>@font-face{font-family:Plex;font-weight:500;src:url(${font("ibm-plex-sans/files/ibm-plex-sans-latin-500-normal.woff2")})}
*{margin:0;box-sizing:border-box}body{width:1680px;height:780px;background:#E9E4DA;display:flex;gap:30px;padding:30px;font-family:Plex,sans-serif}
figure{flex:1;display:flex;flex-direction:column;gap:16px}img{width:520px;height:650px;box-shadow:0 2px 12px rgba(0,0,0,.18)}
figcaption{font-size:40px;font-weight:500;color:#1F2326;text-align:center}</style>${cells}`);
    await p.setViewportSize({ width: 1680, height: 780 });
    await p.goto("file://" + f);
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(300);
    await p.screenshot({ path: path.join(out, `verso-natale-${d.day}-options.jpg`), type: "jpeg", quality: 88 });
    fs.unlinkSync(f);
  }
  await b.close();
  fs.writeFileSync(path.join(out, "captions.json"), JSON.stringify({ day: d.day, date: d.date, ...captions }, null, 1));
  console.log("ok", out);
})().catch((e) => { console.error(e); process.exit(1); });
