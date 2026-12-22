// English version of the home page's "Latest post" (Instagram section).
// The church Instagram posts in Italian; the English version of a Verso Natale post
// only exists on a private account, which Instagram won't embed. So the English page
// shows the same post built from the Verso Natale files: the English card + English caption.
//
// Usage (from the repo root):
//   node tools/ig-latest/set-en.cjs <day 1-14> <style a|b|c> <instagram post code>
//       renders the English card, saves it as assets/ig/latest-en.jpg and fills the
//       data-ig="en" box in index.html (the card links to the church's Italian post).
//   node tools/ig-latest/set-en.cjs clear
//       empties the box, so the English page shows the Italian post too.
// Needs the fonts: (cd tools/verso-natale && npm i --no-save @fontsource/lora @fontsource/ibm-plex-sans)
const fs = require("fs"), path = require("path"), os = require("os"), { execFileSync } = require("child_process");
const ROOT = path.resolve(__dirname, "../.."), INDEX = path.join(ROOT, "index.html");
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function setBox(inner) {
  let html = fs.readFileSync(INDEX, "utf8");
  const re = /(<div class="ig" data-ig="en" hidden>)[\s\S]*?(\n    <\/div>)/;
  if (!re.test(html)) throw new Error('data-ig="en" box not found in index.html');
  html = html.replace(re, (_, a, b) => a + inner + b);
  fs.writeFileSync(INDEX, html);
}

const [arg, style = "a", code] = process.argv.slice(2);
if (arg === "clear") { setBox(""); console.log("cleared"); process.exit(0); }
const day = +arg;
if (!(day >= 1 && day <= 14) || !"abc".includes(style) || !/^[\w-]{5,}$/.test(code || "")) {
  console.error("usage: set-en.cjs <day 1-14> <a|b|c> <post code>  |  set-en.cjs clear"); process.exit(1);
}
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "igen-"));
execFileSync("node", [path.join(ROOT, "tools/verso-natale/render.cjs"), String(day), tmp, style], { stdio: "inherit" });
const img = path.join(tmp, `verso-natale-${day}-en${style === "a" ? "" : "-" + style}.jpg`);
const cap = JSON.parse(fs.readFileSync(path.join(tmp, "captions.json"), "utf8")).ig_en;
fs.mkdirSync(path.join(ROOT, "assets/ig"), { recursive: true });
fs.copyFileSync(img, path.join(ROOT, "assets/ig/latest-en.jpg"));
const v = Date.now().toString(36);
const url = `https://www.instagram.com/p/${code}/`;
setBox(`
      <article class="igcard" data-day="${day}" data-style="${style}">
        <header><img src="/logo.png" alt="" width="32" height="32"><b>chiesaevergrace</b></header>
        <a href="${url}" target="_blank" rel="noopener"><img class="igimg" src="/assets/ig/latest-en.jpg?v=${v}" alt="${esc(cap.split("\n\n")[1] || "Toward Christmas")}" width="1080" height="1350" loading="lazy"></a>
        <p class="igcap">${esc(cap).replace(/\n/g, "<br>")}</p>
        <a class="igview" href="${url}" target="_blank" rel="noopener">View on Instagram →</a>
      </article>`);
console.log("ok day", day, "style", style);
