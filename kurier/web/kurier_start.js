"use strict";
window.torNeuDarf = window.torNeuDarf || function (seitFehlerMs) {
  let l = []; try { l = JSON.parse(localStorage.getItem("bvk_tor_neu") || "[]").filter((t) => Date.now() - t < 600000); } catch (x) { l = []; }
  if (l.length >= 2 || seitFehlerMs < 90000) return false;
  return !l.length || Date.now() - l[l.length - 1] >= 180000;
};
window.torNeuMerken = window.torNeuMerken || function () {
  let l = []; try { l = JSON.parse(localStorage.getItem("bvk_tor_neu") || "[]").filter((t) => Date.now() - t < 600000); } catch (x) { l = []; }
  l.push(Date.now()); try { localStorage.setItem("bvk_tor_neu", JSON.stringify(l)); } catch (x) {   }
};
window.startbild = (function () {
  function ruhigGewuenscht() {
    return document.documentElement.classList.contains("ruhig");
  }
  const ANIMATION = !ruhigGewuenscht();
  const warte = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const inApp = () => document.documentElement.classList.contains("in-app");
  const verbindung = (() => {
    let stand = null, laeuft = false;
    const warter = [];
    function start() {
      if (laeuft) return; laeuft = true;
      (async () => {
        const t0 = Date.now(); let torNeuGefragt = false;
        while (!stand) {
          if (!torNeuGefragt && window.torNeuDarf(Date.now() - t0) && window.NotizenApp && typeof window.NotizenApp.torNeu === "function") {
            torNeuGefragt = true; window.torNeuMerken(); try { window.NotizenApp.torNeu(); } catch (x) {   }
          }
          try {
            const basis = typeof serverBasis === "function" ? serverBasis() : "";
            const a = await (await fetch(basis + "/api/weg", { cache: "no-store" })).json();
            if (a && a.ok !== false) {
              stand = { tor: !!window.NotizenApp || /\.onion$/i.test(String(location.hostname || "")), seit: Date.now() };
              break;
            }
          } catch (x) {   }
          await warte(1500);
        }
        warter.splice(0).forEach((f) => f());
      })();
    }
    const warten = (ms) => (stand ? Promise.resolve(true) : new Promise((ok) => { warter.push(() => ok(true)); setTimeout(() => ok(false), ms); }));
    return { start, stand: () => stand, warten };
  })();
  setTimeout(verbindung.start, 0);
  function torZeile(z, lange) {
    if (!z) return;
    const st = verbindung.stand();
    z.className = "an" + (st ? (st.tor ? " ok" : " ohne") : "");
    z.querySelector("span").textContent = st ? (st.tor ? "Über Tor verbunden" : "Verbunden – ohne Tor")
      : lange ? "Noch keine Verbindung …" : (inApp() ? "Verbindung über Tor …" : "Verbindung wird aufgebaut …");
  }
  async function aufVerbindungWarten(z) {
    torZeile(z);
    const da = await verbindung.warten(12000);
    torZeile(z, !da);
    const st = verbindung.stand();
    if (st) await warte(Math.max(0, 1000 - (Date.now() - Math.max(st.seit, z && z.dataset.seit ? +z.dataset.seit : 0))));
  }
  const FORMEN = (f) => '<rect x="16" y="16" width="34" height="34" rx="6" fill="none" stroke="url(#' + f + ')" stroke-width="6"/>' +
    '<rect x="26" y="26" width="14" height="14" rx="2" fill="url(#' + f + ')"/><rect x="58" y="18" width="9" height="9" rx="2" fill="url(#' + f + ')"/>' +
    '<rect x="72" y="18" width="9" height="9" rx="2" fill="url(#' + f + ')"/><rect x="18" y="58" width="9" height="9" rx="2" fill="url(#' + f + ')"/>' +
    '<rect x="18" y="72" width="9" height="9" rx="2" fill="url(#' + f + ')"/><circle cx="62" cy="62" r="11" fill="none" stroke="url(#' + f + ')" stroke-width="6"/>' +
    '<path d="M70 70l14 14M78 78l-5 5M84 84l-4 4" stroke="url(#' + f + ')" stroke-width="6" stroke-linecap="round" fill="none"/>';
  const LOGO = '<svg viewBox="10 10 80 80" aria-hidden="true"><defs>' +
    '<linearGradient id="ks-h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e6f9ff"/><stop offset=".45" stop-color="#3cc4f5"/><stop offset="1" stop-color="#0a5f9e"/></linearGradient>' +
    '<linearGradient id="ks-d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16465a"/><stop offset=".45" stop-color="#0e3344"/><stop offset="1" stop-color="#071c26"/></linearGradient>' +
    '</defs><g>' + FORMEN("ks-h") + '</g><g class="ks-dunkel">' + FORMEN("ks-d") + '</g></svg>';

  const VOR = { logo: 177.2 };
  const ZEIT2 = { halten: 200, gleiten: 800, titel: 450, vorBlink: 200, blinkDauer: 700, drehen: 380, welle: 700, freigabeNach: 120 };
  const NS = "http://www.w3.org/2000/svg";
  async function welleOeffnen(b, svgLogo, wurzel) {
    const r = svgLogo.getBoundingClientRect();
    const x = r.left + (62 - 10) / 80 * r.width, y = r.top + (62 - 10) / 80 * r.height;
    const grund = document.getElementById("ok2-grund");
    if (grund && grund.width) {
      const c = document.createElement("canvas"); c.className = "ks-deckel"; c.width = grund.width; c.height = grund.height;
      try { c.getContext("2d").drawImage(grund, 0, 0); } catch (e) {   }
      b.insertBefore(c, b.firstChild);
    }
    wurzel.classList.remove("ks-laeuft");
    const fx = document.createElement("div"); fx.id = "ks-fx"; fx.setAttribute("aria-hidden", "true");
    const blitz = document.createElement("div"); blitz.className = "ks-blitz"; blitz.style.cssText = "left:" + (x - 90) + "px;top:" + (y - 90) + "px";
    const welle = document.createElement("div"); welle.className = "ks-welle"; welle.style.cssText = "left:" + x + "px;top:" + y + "px";
    fx.appendChild(blitz); fx.appendChild(welle); document.body.appendChild(fx);
    if (blitz.animate) blitz.animate([{ opacity: 0, transform: "scale(.3)" }, { opacity: 1, transform: "scale(1)", offset: .25 }, { opacity: 0, transform: "scale(1.6)" }], { duration: 420, fill: "forwards" });
    const R = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y)) + 40;
    const t0 = performance.now();
    await new Promise((ok) => {
      (function schritt() {
        const p = Math.min(1, (performance.now() - t0) / ZEIT2.welle);
        const e = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
        const rad = e * R, maske = "radial-gradient(circle at " + x + "px " + y + "px, transparent " + rad + "px, #000 " + (rad + 1.5) + "px)";
        b.style.webkitMaskImage = maske; b.style.maskImage = maske;
        welle.style.width = welle.style.height = rad * 2 + "px";
        welle.style.marginLeft = welle.style.marginTop = -rad + "px";
        welle.style.opacity = String(1 - p * .85);
        if (p < 1) requestAnimationFrame(schritt); else ok();
      })();
      setTimeout(ok, ZEIT2.welle + 400);
    });
  }
  function vorWeg() {
    const v = document.getElementById("ks-vor"); if (!v) return;
    if (v.animate) { const a = v.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: "forwards" }); a.onfinish = () => v.remove(); setTimeout(() => v.remove(), 600); }
    else v.remove();
  }
  const LADER = '<svg viewBox="0 0 120 120" aria-hidden="true"><circle class="kl-bahn" cx="60" cy="60" r="52"/><circle class="kl-lauf" cx="60" cy="60" r="52"/>' +
    '<g transform="translate(12 12) scale(.84)"><circle cx="50" cy="50" r="14" fill="none" stroke="#9fe6ff" stroke-width="5"/>' +
    '<path d="M60 60l18 18M70 70l-6 6M78 78l-5 5" stroke="#9fe6ff" stroke-width="5" stroke-linecap="round" fill="none"/></g></svg>';
  const weich = (el, von, bis, ms) => new Promise((ok) => {
    if (!el.animate) { el.style.opacity = String(bis); ok(); return; }
    const an = el.animate([{ opacity: von }, { opacity: bis }], { duration: ms, easing: "ease-in-out", fill: "forwards" });
    an.onfinish = () => { el.style.opacity = String(bis); ok(); }; setTimeout(ok, ms + 200);
  });
  async function spielenMitte(beiOffen) {
    const wurzel = document.documentElement;
    const b = document.createElement("div"); b.id = "ks-start"; b.setAttribute("aria-hidden", "true");
    const W = window.innerWidth, H = window.innerHeight;
    const kasten = Math.min(W * (H <= 700 ? .54 : .66), 460), g = kasten * .62;
    b.innerHTML = '<div class="ks-schwarz"></div><div class="ks-lader">' + LADER + '</div><div class="ks-logo">' + LOGO + '</div><div id="ks-titel">OFFK3Y</div><div id="ks-tor"><i></i><span></span></div>';
    const logo = b.querySelector(".ks-logo"), titel = b.querySelector("#ks-titel"), torZ = b.querySelector("#ks-tor"), lader = b.querySelector(".ks-lader");
    const schwarz = b.querySelector(".ks-schwarz");
    const svgLogo = logo.querySelector("svg"), schl = document.createElementNS(NS, "g");
    schl.setAttribute("class", "ks-schluessel");
    for (const gr of Array.from(svgLogo.children).filter((x) => x.tagName.toLowerCase() === "g")) {
      const teil = document.createElementNS(NS, "g");
      if (gr.classList.contains("ks-dunkel")) teil.setAttribute("class", "ks-dunkel");
      for (const el of gr.querySelectorAll('circle, path[d^="M70"]')) teil.appendChild(el);
      schl.appendChild(teil);
    }
    svgLogo.appendChild(schl);
    logo.style.width = logo.style.height = g + "px";
    logo.style.left = (W - g) / 2 + "px"; logo.style.top = Math.round(H * .30 - g / 2) + "px";
    titel.style.top = Math.round(H * .30 + g / 2 + 12) + "px";
    torZ.style.top = Math.round(H * .30 + g / 2 + 62) + "px";
    const cy = window.ksMitteY ? window.ksMitteY() : H / 2;
    lader.style.top = Math.round(cy - 60) + "px";
    logo.style.opacity = "0"; titel.style.opacity = "0"; lader.style.opacity = "0";
    wurzel.classList.add("ks-laeuft");
    document.body.appendChild(b);
    const vor = document.getElementById("ks-vor"); if (vor) vor.remove();
    try { if (window.strichschrift && window.strichschrift.neu) window.strichschrift.neu(); } catch (x) {   }
    try {
      beiOffen();
      const sh = document.getElementById("s-haupt"); if (sh) { sh.classList.remove("aufbau"); sh.classList.add("aufgebaut"); }
      await weich(lader, 0, 1, 350);
      const t1 = Date.now();
      await verbindung.warten(12000);
      await warte(Math.max(0, 1000 - (Date.now() - t1)));
      await Promise.all([weich(lader, 1, 0, 400), weich(schwarz, 1, 0, 600)]);
      if (window.kurzCode && window.kurzCode.an()) await window.kurzCode.eingabe();
      torZeile(torZ); torZ.dataset.seit = String(Date.now() + 500);
      await Promise.all([weich(logo, 0, 1, 500), weich(titel, 0, 1, 500)]);
      await aufVerbindungWarten(torZ);
      if (schl.animate) schl.animate([{ transform: "rotate(0deg)" }, { transform: "rotate(-100deg)", offset: .75 }, { transform: "rotate(-90deg)" }],
        { duration: ZEIT2.drehen, easing: "cubic-bezier(.5,0,.3,1)", fill: "forwards" });
      await warte(ZEIT2.drehen);
      await welleOeffnen(b, svgLogo, wurzel);
    } finally {
      wurzel.classList.remove("ks-laeuft", "ks-kopf-an");
      b.remove();
      { const f = document.getElementById("ks-fx"); if (f) f.remove(); }
    }
  }
  async function ende(beiOffen) {
    const wurzel = document.documentElement;
    try { sessionStorage.removeItem("ks_ende"); } catch (x) {   }
    const b = document.createElement("div"); b.id = "ks-start"; b.setAttribute("aria-hidden", "true");
    const W = window.innerWidth, H = window.innerHeight, kasten = Math.min(W * (H <= 700 ? .54 : .66), 460), g = kasten * .62;
    b.innerHTML = '<div class="ks-logo">' + LOGO + '</div><div id="ks-titel">OFFK3Y</div><div id="ks-tor"><i></i><span></span></div>';
    const logo = b.querySelector(".ks-logo"), titel = b.querySelector("#ks-titel"), torZ = b.querySelector("#ks-tor");
    const svgLogo = logo.querySelector("svg"), schl = document.createElementNS(NS, "g");
    schl.setAttribute("class", "ks-schluessel");
    for (const gr of Array.from(svgLogo.children).filter((x) => x.tagName.toLowerCase() === "g")) {
      const teil = document.createElementNS(NS, "g");
      if (gr.classList.contains("ks-dunkel")) teil.setAttribute("class", "ks-dunkel");
      for (const el of gr.querySelectorAll('circle, path[d^="M70"]')) teil.appendChild(el);
      schl.appendChild(teil);
    }
    svgLogo.appendChild(schl);
    logo.style.width = logo.style.height = g + "px"; logo.style.left = (W - g) / 2 + "px"; logo.style.top = Math.round(H * .30 - g / 2) + "px"; logo.style.opacity = "1";
    titel.style.top = Math.round(H * .30 + g / 2 + 12) + "px"; titel.style.opacity = "1";
    torZ.style.top = Math.round(H * .30 + g / 2 + 62) + "px";
    wurzel.classList.add("ks-laeuft");
    document.body.appendChild(b);
    for (const x of [logo, titel]) if (x.animate) x.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, easing: "ease-out" });
    const vor = document.getElementById("ks-vor"); if (vor) vor.remove();
    try { if (window.strichschrift && window.strichschrift.neu) window.strichschrift.neu(); } catch (x) {   }
    try {
      beiOffen();
      const sh = document.getElementById("s-haupt"); if (sh) { sh.classList.remove("aufbau"); sh.classList.add("aufgebaut"); }
      torZ.dataset.seit = String(Date.now());
      await aufVerbindungWarten(torZ);
      if (schl.animate) schl.animate([{ transform: "rotate(0deg)" }, { transform: "rotate(-100deg)", offset: .75 }, { transform: "rotate(-90deg)" }],
        { duration: ZEIT2.drehen, easing: "cubic-bezier(.5,0,.3,1)", fill: "forwards" });
      await warte(ZEIT2.drehen);
      await welleOeffnen(b, svgLogo, wurzel);
    } finally {
      wurzel.classList.remove("ks-laeuft", "ks-kopf-an", "ks-ende");
      b.remove();
      { const f = document.getElementById("ks-fx"); if (f) f.remove(); }
    }
  }
  setTimeout(() => { if (document.getElementById("ks-vor") && !document.getElementById("ks-start")) vorWeg(); }, 8000);
  return { spielen: spielenMitte, vorWeg, ende, mitAnimation: ANIMATION, verbindung };
})();
