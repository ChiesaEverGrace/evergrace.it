// SEO build for evergrace.it — run from the repo root after changing content:
//   node tools/seo-build.cjs
// It (1) writes the Italian text of the home page into the HTML so search engines
// see it without running JavaScript, (2) gives every Manna per Oggi devotional and
// the booklet a page of its own at /manna/<id>/, and (3) rebuilds sitemap.xml and llms.txt.
const fs = require("fs");
const path = require("path");
const { spawn, execSync } = require("child_process");
const { chromium } = require("playwright");

const ROOT = path.resolve(__dirname, "..");
const B = "https://evergrace.it";
const PORT = 8799;
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const write = (f, s) => { fs.mkdirSync(path.dirname(path.join(ROOT, f)), { recursive: true }); fs.writeFileSync(path.join(ROOT, f), s); };
const attr = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const today = new Date().toISOString().slice(0, 10);

function setMeta(s, a, key, val) {
  const tag = `<meta ${a}="${key}" content="${attr(val)}">`;
  const re = new RegExp(`<meta ${a}="${key.replace(/[:.]/g, "\\$&")}" content="[^"]*">`);
  return re.test(s) ? s.replace(re, () => tag) : s.replace("</head>", tag + "\n</head>");
}
function lastmod(f) {
  try { return execSync(`git log -1 --format=%cs -- "${f}"`, { cwd: ROOT }).toString().trim() || today; } catch (e) { return today; }
}

(async () => {
  const server = spawn("python3", ["-m", "http.server", String(PORT)], { cwd: ROOT, stdio: "ignore" });
  await new Promise((r) => setTimeout(r, 800));
  const browser = await chromium.launch();
  const page = await browser.newPage();
  // Fonts and stats are not needed for rendering text.
  await page.route(/fonts\.googleapis|fonts\.gstatic|gc\.zgo\.at|youtube|ytimg/, (r) => r.abort());
  const open = async (url) => {
    await page.goto(`http://localhost:${PORT}${url}`);
    await page.evaluate(() => { try { localStorage.setItem("manna-lang", "it"); } catch (e) {} });
    await page.goto(`http://localhost:${PORT}${url}`);
    await page.waitForTimeout(300);
  };

  // 1. Home page: Italian text into the HTML.
  await open("/");
  const strings = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll("[data-t],[data-th]").forEach((el) => {
      const html = el.hasAttribute("data-th");
      out.push({ key: el.getAttribute(html ? "data-th" : "data-t"), html, tag: el.tagName.toLowerCase(), val: html ? el.innerHTML : el.textContent });
    });
    return out;
  });
  let home = read("index.html");
  for (const { key, html, tag, val } of strings) {
    const content = html ? val : esc(val);
    if (content.includes(`</${tag}>`)) continue;
    const re = new RegExp(`(<${tag}\\b[^>]*\\bdata-th?="${key}"[^>]*>)([\\s\\S]*?)(</${tag}>)`, "g");
    home = home.replace(re, (m, a, _b, c) => a + content + c);
  }
  write("index.html", home);

  // 2. Manna per Oggi: index prerender + one page per devotional and for the booklet.
  await open("/manna/");
  const posts = await page.evaluate(() => POSTS.map((p) => ({ id: p.id, date: p.date, title: p.it.title.replace(/\*|_/g, ""), titleEn: p.en.title.replace(/\*|_/g, ""), desc: excerpt(p.it.body) })));
  const indexView = await page.evaluate(() => document.getElementById("view").innerHTML);
  let manna = read("manna/index.html").replace(/<main id="view">[\s\S]*?<\/main>/, () => `<main id="view">${indexView}</main>`);
  write("manna/index.html", manna);

  const keep = new Set(["libretto", ...posts.map((p) => p.id)]);
  for (const d of fs.readdirSync(path.join(ROOT, "manna"), { withFileTypes: true }))
    if (d.isDirectory() && !keep.has(d.name)) fs.rmSync(path.join(ROOT, "manna", d.name), { recursive: true });

  const pages = [...posts.map((p) => ({ ...p, kind: "post" })), {
    id: "libretto", kind: "book", date: "2026-10-09",
    title: "Lascia semplicemente che Dio ti ami", titleEn: "Just Let God Love You",
    desc: "Un libretto gratuito del Pastore Carl H. Stevens sull'amore di Dio, da leggere online in italiano: Lascia semplicemente che Dio ti ami (Just Let God Love You).",
  }];
  for (const p of pages) {
    await open(`/manna/#${p.id}`);
    const view = await page.evaluate(() => document.getElementById("view").innerHTML);
    const url = `${B}/manna/${p.id}/`;
    const title = `${p.title} · Manna per Oggi`;
    const desc = p.desc.length > 158 ? p.desc.slice(0, 155).replace(/\s+\S*$/, "") + "…" : p.desc;
    const ld = {
      "@context": "https://schema.org", "@graph": [
        p.kind === "post"
          ? { "@type": "BlogPosting", headline: p.title, alternativeHeadline: p.titleEn, description: desc, url, mainEntityOfPage: url,
              datePublished: p.date, dateModified: p.date, inLanguage: "it", image: `${B}/og-image.png`,
              author: { "@type": "Person", name: "Christian Moore", url: "https://christianhmoore.org" },
              publisher: { "@id": `${B}/#church` }, isPartOf: { "@id": `${B}/manna/#blog` } }
          : { "@type": "Book", name: p.title, alternateName: p.titleEn, description: desc, url, inLanguage: "it", isAccessibleForFree: true,
              author: { "@type": "Person", name: "Carl H. Stevens" }, publisher: { "@id": `${B}/#church` } },
        { "@type": "BreadcrumbList", itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${B}/` },
          { "@type": "ListItem", position: 2, name: "Manna per Oggi", item: `${B}/manna/` },
          { "@type": "ListItem", position: 3, name: p.title, item: url }] },
      ] };
    let s = manna
      .replace(/<title>.*?<\/title>/, `<title>${esc(title)}</title>`)
      .replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${url}">`)
      .replace(/<script type="application\/ld\+json" id="ld">[\s\S]*?<\/script>/, () => `<script type="application/ld+json" id="ld">${JSON.stringify(ld)}</script>`)
      .replace(/<main id="view">[\s\S]*?<\/main>/, () => `<main id="view">${view}</main>`)
      .replace("<script>\nconst POSTS", `<script>window.MANNA_ID=${JSON.stringify(p.id)};</script>\n<script>\nconst POSTS`);
    s = setMeta(s, "name", "description", desc);
    s = setMeta(s, "property", "og:type", "article");
    s = setMeta(s, "property", "og:url", url);
    s = setMeta(s, "property", "og:title", title);
    s = setMeta(s, "property", "og:description", desc);
    s = setMeta(s, "name", "twitter:url", url);
    s = setMeta(s, "name", "twitter:title", title);
    s = setMeta(s, "name", "twitter:description", desc);
    if (p.kind === "post") s = setMeta(s, "property", "article:published_time", p.date);
    if (!s.includes(`window.MANNA_ID=${JSON.stringify(p.id)}`)) throw new Error("MANNA_ID not injected for " + p.id);
    write(`manna/${p.id}/index.html`, s);
  }

  // 3. sitemap.xml and llms.txt
  const urls = [
    ["/", lastmod("index.html"), "weekly", "1.0"],
    ["/chi-siamo/", lastmod("chi-siamo/index.html"), "monthly", "0.8"],
    ["/manna/", posts[0] ? posts[0].date : today, "daily", "0.9"],
    ["/media/", lastmod("media/index.html"), "weekly", "0.7"],
    ["/news/", lastmod("news/index.html"), "monthly", "0.7"],
    ["/manna/libretto/", "2026-10-09", "yearly", "0.6"],
    ...posts.map((p) => [`/manna/${p.id}/`, p.date, "yearly", "0.6"]),
  ];
  write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls.map(([u, d, f, pr]) => `  <url><loc>${B}${u}</loc><lastmod>${d}</lastmod><changefreq>${f}</changefreq><priority>${pr}</priority></url>`).join("\n") + `\n</urlset>\n`);

  write("llms.txt", `# Chiesa EverGrace

> Chiesa EverGrace is a Christian church in Messina, Sicily (Italy), with bilingual services in Italian and English. Chiesa cristiana evangelica a Messina, con culti in italiano e inglese. Motto: "Grace Changes Everything".

- Sunday service: 11:00, Papardo, Messina — near the bus stop Str. Panoramica dello Stretto (stop 2853). Map: https://maps.app.goo.gl/syn2B228iD7e22DS7
- Wednesday gathering: 18:00, same place in Papardo
- Thursday Bible study: 18:00, Villafranca Tirrena
- Contact: WhatsApp group https://chat.whatsapp.com/C10IutuesfqBChnIAslSEq · Instagram https://www.instagram.com/chiesaevergrace/ · YouTube https://www.youtube.com/@ChiesaEverGrace
- Pastor: Christian Moore

## Pages

- [Home](${B}/): times, place and how to visit
- [Chi siamo / About us](${B}/chi-siamo/): who we are and what we believe
- [Media](${B}/media/): Sunday preaching and where to follow us
- [News](${B}/news/): newsletters from the church and the mission in Sicily
- [Manna per Oggi](${B}/manna/): daily devotional in Italian and English by P. Christian Moore
- [Lascia semplicemente che Dio ti ami](${B}/manna/libretto/): free booklet by Pastor Carl H. Stevens (Italian)

## Manna per Oggi — devotionals

${posts.map((p) => `- [${p.title} / ${p.titleEn}](${B}/manna/${p.id}/) (${p.date})`).join("\n")}
`);

  await browser.close();
  server.kill();
  console.log(`home strings: ${strings.length} · devotional pages: ${posts.length} + booklet · sitemap urls: ${urls.length}`);
})().catch((e) => { console.error(e); process.exit(1); });
