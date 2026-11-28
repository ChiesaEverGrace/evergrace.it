/* Chiesa EverGrace — one place for every social address.
   Paste a URL between the quotes and the icon appears on every page.
   Leave it empty and that icon stays hidden, so there are never dead links. */
(function () {
  var LINKS = {
    instagram: "https://www.instagram.com/chiesaevergrace/",
    facebook:  "",
    youtube:   "https://www.youtube.com/@ChiesaEverGrace",
    whatsapp:  "https://chat.whatsapp.com/C10IutuesfqBChnIAslSEq?s=qs&p=i&iam=2"
  };

  // Email is assembled at run time so harvesters don't find it in the source.
  var ADDR = ["ci", "ao"].join("") + String.fromCharCode(64) + "evergrace" + "." + "it";

  var ICONS = {
    instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r="1.2" fill="currentColor" stroke="none"/>',
    facebook:  '<path d="M14.5 8.5h2V5.6h-2.3C12 5.6 11 7 11 9v1.6H9v2.9h2V21h3v-7.5h2.2l.4-2.9H14V9.3c0-.5.2-.8.5-.8z" fill="currentColor" stroke="none"/>',
    youtube:   '<rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path d="M10.2 9.4l5 2.6-5 2.6z" fill="currentColor" stroke="none"/>',
    whatsapp:  '<path d="M20 12a8 8 0 0 1-11.9 7L4 20l1.1-3.9A8 8 0 1 1 20 12z"/><path d="M9.2 9c.3-.1.6 0 .8.3l.7 1.2c.1.3.1.5-.1.7l-.4.5c-.1.2-.2.4 0 .6.5.8 1.1 1.4 1.9 1.9.2.1.4.1.6-.1l.5-.4c.2-.2.4-.2.7-.1l1.2.7c.3.2.4.5.3.8-.2.6-.8 1-1.5 1-2.4-.1-5.2-2.9-5.3-5.3 0-.7.4-1.3 1-1.5z" fill="currentColor" stroke="none"/>',
    email:     '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M4 7.5l8 5.5 8-5.5"/>'
  };

  var LABEL = { instagram: "Instagram", facebook: "Facebook", youtube: "YouTube", whatsapp: "WhatsApp", email: "Email" };

  function icon(key, href) {
    return '<a class="soc" href="' + href + '" aria-label="' + LABEL[key] + '" title="' + LABEL[key] + '"' +
           (key === "email" ? "" : ' target="_blank" rel="noopener"') + '>' +
           '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" ' +
           'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
           ICONS[key] + '</svg></a>';
  }

  function render() {
    var rows = document.querySelectorAll(".social-row");
    if (!rows.length) return;
    var html = "";
    ["instagram", "facebook", "youtube", "whatsapp"].forEach(function (k) {
      if (LINKS[k]) html += icon(k, LINKS[k]);
    });
    html += icon("email", "mailto:" + ADDR);
    rows.forEach(function (el) { el.innerHTML = html; });
  }

  // Let the pages share one set of addresses for their own buttons too.
  window.EG = { links: LINKS, email: ADDR, renderSocial: render };

  // Visitor stats: count clicks on WhatsApp, Instagram, YouTube, Facebook and email links
  // as GoatCounter events (shown as "click-whatsapp" etc. on the dashboard).
  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (!a || a.hasAttribute("data-goatcounter-click")) return;
    var h = a.href, k = null;
    if (/chat\.whatsapp\.com|wa\.me/.test(h)) k = "whatsapp";
    else if (/instagram\.com/.test(h)) k = "instagram";
    else if (/youtube\.com|youtu\.be/.test(h)) k = "youtube";
    else if (/facebook\.com/.test(h)) k = "facebook";
    else if (/^mailto:/.test(h)) k = "email";
    if (k && window.goatcounter && window.goatcounter.count)
      window.goatcounter.count({ path: "click-" + k, title: location.pathname, event: true });
  }, true);


  // Welcome banner: during Sunday service and the Wednesday gathering (Rome time), invite
  // first-time visitors to fill in the welcome card. Add ?welcome=1 to any URL to preview it.
  function welcomeBanner() {
    if (/^\/(benvenuto|grazie)\//.test(location.pathname + "/")) return;
    try { if (sessionStorage.getItem("eg-welcome-closed")) return; } catch (e) {}
    var now = new Date(), parts = {};
    try {
      new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false })
        .formatToParts(now).forEach(function (p) { parts[p.type] = p.value; });
    } catch (e) { return; }
    var mins = (+parts.hour % 24) * 60 + (+parts.minute);
    var live = (parts.weekday === "Sun" && mins >= 9 * 60 + 30 && mins < 14 * 60) ||
               (parts.weekday === "Wed" && mins >= 17 * 60 && mins < 21 * 60);
    if (!live && !/[?&]welcome=1/.test(location.search)) return;
    var lang = "it";
    try { if (localStorage.getItem("manna-lang") === "en") lang = "en"; } catch (e) {}
    var T = lang === "en"
      ? { q: "First time here today?", s: "Welcome! Tell us a little about yourself — it takes a minute.", b: "Fill in the welcome card", x: "Close" }
      : { q: "Sei qui per la prima volta?", s: "Benvenuto! Raccontaci qualcosa di te — basta un minuto.", b: "Compila il biglietto", x: "Chiudi" };
    var bar = document.createElement("aside");
    bar.setAttribute("aria-label", T.q);
    bar.style.cssText = "position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:50;max-width:620px;margin:0 auto;" +
      "display:flex;align-items:center;gap:14px;padding:14px 14px 14px 18px;border-radius:14px;background:#2E5A47;color:#F3EFE7;" +
      "box-shadow:0 10px 30px rgba(0,0,0,.25);font-family:'IBM Plex Sans',-apple-system,'Segoe UI',sans-serif;font-size:14px;line-height:1.35";
    bar.innerHTML =
      '<div style="flex:1;min-width:0"><b style="display:block;font-family:Lora,Georgia,serif;font-size:17px;font-weight:500;margin-bottom:2px">' + T.q + '</b>' +
      '<span style="opacity:.85">' + T.s + '</span></div>' +
      '<a href="/benvenuto/?utm_campaign=banner-' + (parts.weekday === "Wed" ? "mercoledi" : "domenica") + '" data-goatcounter-click="welcome-banner" ' +
      'style="flex:none;background:#F3EFE7;color:#2E5A47;text-decoration:none;font-weight:500;padding:10px 14px;border-radius:999px;white-space:nowrap">' + T.b + ' →</a>' +
      '<button type="button" aria-label="' + T.x + '" style="flex:none;background:none;border:0;color:inherit;opacity:.7;font-size:22px;line-height:1;padding:4px;cursor:pointer">×</button>';
    bar.querySelector("button").addEventListener("click", function () {
      bar.remove(); try { sessionStorage.setItem("eg-welcome-closed", "1"); } catch (e) {}
    });
    if (window.matchMedia && window.matchMedia("(max-width:520px)").matches) {
      bar.style.flexWrap = "wrap"; bar.firstChild.style.flexBasis = "calc(100% - 40px)";
      bar.lastChild.style.order = "-1"; bar.lastChild.style.position = "absolute"; bar.lastChild.style.top = "8px"; bar.lastChild.style.right = "8px";
      bar.children[1].style.flex = "1"; bar.children[1].style.textAlign = "center";
    }
    document.body.appendChild(bar);
  }

  function start() { render(); welcomeBanner(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
