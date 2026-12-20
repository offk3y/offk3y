(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  if (typeof duellZeigen !== "function" || typeof blasenZeigen !== "function") return;
  const NS = "http://www.w3.org/2000/svg", HEX = "0123456789ABCDEF";
  const RMM = { get matches() { return document.documentElement.classList.contains("ruhig"); } };
  const HP = [
    ["M6.5 12.5V10a1.6 1.6 0 0 1 3.2 0M9.7 10V8.8a1.6 1.6 0 0 1 3.2 0V10M12.9 10V9.2a1.6 1.6 0 0 1 3.2 0V11M16.1 11a1.6 1.6 0 0 1 3.2 0v2.5c0 4-2.6 6.5-6.4 6.5h-.8c-3.5 0-5.6-2.4-5.6-5.6V12.5c0-1 .8-1.6 1.6-1.6"],
    ["M7 13V8.5a1.4 1.4 0 0 1 2.8 0V12M9.8 12V5.5a1.4 1.4 0 0 1 2.8 0V12M12.6 12V5a1.4 1.4 0 0 1 2.8 0v7M15.4 12V6.8a1.4 1.4 0 0 1 2.8 0V15c0 3-2.3 5-5.2 5h-1c-2.6 0-4.3-1.6-5.2-3.6L5 13.4a1.3 1.3 0 0 1 2-1.4z"],
    ["M9.5 12L7.6 4.6a1.4 1.4 0 0 1 2.7-.7L12 10.5M12 10.5l1.4-6.6a1.4 1.4 0 0 1 2.7.6L14.7 12M9 13.5c0-1 .7-1.8 1.7-1.8h4.6c1.2 0 2.2 1 2.2 2.2V15c0 3-2.2 5-5 5s-5-2-5-4.6V14c0-.8.6-1.4 1.5-1.4"]
  ];
  const EMO = ["✊", "✋", "✌"];
  function hand(i) {
    const s = document.createElementNS(NS, "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("class", "dk-hand"); s.setAttribute("aria-hidden", "true");
    for (const k of ["aus", "inn"]) for (const d of HP[i]) { const p = document.createElementNS(NS, "path"); p.setAttribute("d", d); p.setAttribute("class", k); p.setAttribute("vector-effect", "non-scaling-stroke"); s.appendChild(p); }
    return s;
  }
  const code = (n) => Array.from({ length: n || 12 }, () => HEX[Math.random() * 16 | 0]).join("");
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  function kopf(txt) { const k = el("div", "dk-kz", txt); return k; }
  const uhren = new Set();
  function flackern(knoten, ms) {
    const t0 = performance.now();
    const u = setInterval(() => {
      if (!knoten.isConnected || (ms && performance.now() - t0 > ms)) { clearInterval(u); uhren.delete(u); return; }
      knoten.textContent = code(12);
    }, 110);
    uhren.add(u);
  }

  function karte(adr) {
    const d = duelle()[adr];
    if (!d || (d.phase !== "waehlen" && d.phase !== "fordern")) return null;
    const name = nameVon(adr), b = d.rolle === "B" && d.phase === "fordern";
    const k = el("div", "dk-karte dk-zug"); k.id = "duell-karte";
    k.appendChild(kopf("Duell · Runde " + d.r + (b ? " · " + name + " fordert dich" : " · du forderst heraus")));
    k.appendChild(el("div", "dk-satz", "Schnick, Schnack, Schnuck – wähl deine Hand"));
    const reihe = el("div", "dk-wahl");
    HAENDE.forEach(([, n], i) => {
      const bt = el("button", "dk-hand-knopf"); bt.type = "button"; bt.setAttribute("aria-label", n);
      bt.appendChild(hand(i)); bt.appendChild(el("small", "", n));
      bt.onclick = (ev) => { ev.stopPropagation(); duellHand(adr, i); };
      reihe.appendChild(bt);
    });
    k.appendChild(reihe);
    const fuss = el("div", "dk-fuss");
    const zu = el("button", "dk-link", b ? "Ablehnen" : d.phase === "waehlen" ? "Schließen" : "Zurückziehen"); zu.type = "button";
    if (!b && d.phase === "waehlen") zu.style.display = "none";
    zu.onclick = async (ev) => {
      ev.stopPropagation();
      const x = duelle()[adr]; duellSetzen(adr, null); duellZu();
      if (!x) return;
      if (x.rolle === "B" || x.phase === "wartet") {
        await duellSenden(adr, { s: x.s, r: x.r, t: "x" });
        duellZeile(adr, x.rolle === "B" ? "✊ Duell abgelehnt" : "✊ Duell zurückgezogen", false, x.zid);
      }
    };
    fuss.appendChild(zu);
    if (d.rolle === "A" && d.phase === "waehlen" && d.r > 1) {
      const v = el("button", "dk-link", "Von vorne"); v.type = "button";
      v.onclick = (ev) => { ev.stopPropagation(); duellZaehlerSetzen(adr, 0); const x = duelle()[adr]; x.r = 1; duellSetzen(adr, x); duellZeigen(adr); };
      fuss.appendChild(v);
    }
    k.appendChild(fuss);
    return k;
  }

  const gesehen = new Set();
  function zeileUmbauen(z) {
    const t = z.textContent || "";
    if (!/^✊/.test(t) || z.dataset.dk) return;
    z.dataset.dk = "1";
    const m = /^✊ Duell Runde (\d+): (\S+) gegen (\S+) – (.+)$/.exec(t);
    const w = /^✊ Runde (\d+) – (.+)$/.exec(t);
    const neu = el("div", "dk-karte");
    if (m) {
      const ich = EMO.indexOf(m[2].replace("️", "")), er = EMO.indexOf(m[3].replace("️", ""));
      const sieg = /gewinnst/.test(m[4]) ? 1 : /gewinnt/.test(m[4]) ? -1 : 0;
      neu.classList.add("dk-ergebnis", sieg > 0 ? "dk-sieg" : sieg < 0 ? "dk-niederlage" : "dk-remis");
      neu.appendChild(kopf("Duell · Runde " + m[1]));
      const reihe = el("div", "dk-codes");
      const a = el("div", "dk-seite"), b = el("div", "dk-seite");
      const fa = el("div", "dk-feld"), fb = el("div", "dk-feld");
      a.appendChild(fa); a.appendChild(el("small", "", "Du")); b.appendChild(fb); b.appendChild(el("small", "", "Gegner"));
      reihe.appendChild(a); reihe.appendChild(el("span", "dk-gegen", "gegen")); reihe.appendChild(b);
      neu.appendChild(reihe);
      const erg = el("div", "dk-urteil", m[4].replace(" 🏆", "")); neu.appendChild(erg);
      const zeigen = () => { fa.textContent = ""; fb.textContent = ""; if (ich >= 0) fa.appendChild(hand(ich)); if (er >= 0) fb.appendChild(hand(er)); erg.classList.add("an"); };
      const id = z.dataset.id || t;
      if (!gesehen.has(id) && !RMM.matches && z.dataset.frisch) {
        gesehen.add(id); erg.classList.remove("an"); flackern(fa, 900); flackern(fb, 900); setTimeout(zeigen, 950);
      } else { gesehen.add(id); zeigen(); }
    } else if (w) {
      neu.classList.add("dk-warten");
      neu.appendChild(kopf("Duell · Runde " + w[1]));
      const reihe = el("div", "dk-codes");
      const a = el("div", "dk-seite"), b = el("div", "dk-seite");
      const fa = el("div", "dk-feld dk-fest", code(12)), fb = el("div", "dk-feld");
      a.appendChild(fa); a.appendChild(el("small", "", "Du · verschlüsselt")); b.appendChild(fb); b.appendChild(el("small", "", "wählt …"));
      reihe.appendChild(a); reihe.appendChild(el("span", "dk-gegen", "gegen")); reihe.appendChild(b);
      neu.appendChild(reihe); neu.appendChild(el("div", "dk-urteil an", w[2]));
      flackern(fb, 0);
      const adr = typeof offenerChat !== "undefined" ? offenerChat : null, dd = adr ? duelle()[adr] : null;
      if (dd && dd.phase === "wartet" && String(dd.r) === w[1]) {
        neu.classList.add("dk-offen");
        const fuss = el("div", "dk-fuss"), zb = el("button", "dk-link", "Zurückziehen"); zb.type = "button";
        zb.onclick = async (ev) => {
          ev.stopPropagation();
          const x = duelle()[adr]; if (!x) return;
          duellSetzen(adr, null); duellZu();
          await duellSenden(adr, { s: x.s, r: x.r, t: "x" });
          duellZeile(adr, "✊ Duell zurückgezogen", false, x.zid);
        };
        fuss.appendChild(zb); neu.appendChild(fuss);
      }
    } else {
      neu.classList.add("dk-info"); neu.appendChild(kopf("Duell")); neu.appendChild(el("div", "dk-satz", t.replace(/^✊\s*/, "")));
    }
    z.textContent = ""; z.classList.add("dk-zeile"); z.appendChild(neu);
  }
  function nachbauen() {
    const box = $("#blasen"); if (!box) return;
    box.querySelectorAll(".bl-spiel").forEach(zeileUmbauen);
    const alt = $("#duell-karte"); if (alt) alt.remove();
    if (typeof offenerChat !== "undefined" && offenerChat && !$("#t-chat").classList.contains("weg")) {
      const k = karte(offenerChat);
      const ein = document.querySelector("#t-chat > .eingabe");
      if (k) { if (ein) ein.parentNode.insertBefore(k, ein); else box.appendChild(k); }
    }
  }

  const blasenAlt = blasenZeigen;
  duellZeigen = function (adr) {
    if (!duelle()[adr] || offenerChat !== adr) { duellZu(); return; }
    nachbauen();
    const k = $("#duell-karte") || $("#blasen .dk-offen");
    if (k) setTimeout(() => k.scrollIntoView({ block: "end", behavior: "smooth" }), 60);
    if (!$("#duell-karte") && duelle()[adr].phase === "wartet") { try { melde("Duell läuft noch – warte auf " + nameVon(adr) + " oder zieh es zurück", "ok"); } catch (x) {   } }
  };
  duellZu = function () { const k = $("#duell-karte"); if (k) k.remove(); };
  blasenZeigen = function () {
    const box = $("#blasen");
    const alt = new Set(box ? Array.from(box.querySelectorAll(".bl-spiel, .dk-zeile")).map((z) => z.dataset.text || z.textContent) : []);
    const r = blasenAlt.apply(this, arguments);
    if (box) box.querySelectorAll(".bl-spiel").forEach((z) => { z.dataset.text = z.textContent; if (alt.size && !alt.has(z.textContent)) z.dataset.frisch = "1"; });
    nachbauen();
    return r;
  };

  const DUELL_ABLAUF_MS = 24 * 60 * 60 * 1000;
  function ablaufen() {
    let x; try { x = duelle(); } catch (e) { return; }
    let weg = false;
    for (const adr of Object.keys(x)) {
      const d = x[adr];
      if (!d || !d.t || Date.now() - d.t < DUELL_ABLAUF_MS) continue;
      duellSetzen(adr, null);
      if (d.zid) { try { nachrichten = nachrichten.filter((n) => n.id !== d.zid); weg = true; } catch (e) {   } }
      if (typeof offenerChat !== "undefined" && offenerChat === adr) duellZu();
    }
    if (weg) { try { speichern(); chatListeZeigen(); if (offenerChat && !$("#t-chat").classList.contains("weg")) blasenZeigen(); } catch (e) {   } }
  }
  ablaufen(); setInterval(ablaufen, 60000);

  const kn = $("#b-knobeln");
  if (kn) { kn.textContent = ""; const s = hand(2); s.setAttribute("class", "dk-hand dk-knopf-hand"); kn.appendChild(s); kn.setAttribute("aria-label", "Schnick-Schnack-Schnuck"); }
  document.addEventListener("click", (ev) => {
    if (!ev.target || !ev.target.closest || !ev.target.closest("#b-knobeln")) return;
    const adr = typeof offenerChat !== "undefined" ? offenerChat : null, d = adr ? duelle()[adr] : null;
    if (d && d.rolle === "A" && d.phase === "waehlen") { ev.stopPropagation(); ev.preventDefault(); duellSetzen(adr, null); duellZu(); }
  }, true);
  document.addEventListener("click", (ev) => {
    const k = $("#duell-karte");
    if (!k || !ev.target || !ev.target.closest || ev.target.closest("#duell-karte, #b-knobeln")) return;
    const adr = typeof offenerChat !== "undefined" ? offenerChat : null, d = adr ? duelle()[adr] : null;
    if (d && d.rolle === "A" && d.phase === "waehlen") { duellSetzen(adr, null); duellZu(); }
  }, true);
})();
