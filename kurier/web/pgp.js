(function () {
  "use strict";
  const VOR = "OFFK3Y-PGP1:", BLOCK_MAX = 90000;
  const TEIL_MAX = typeof TEIL_LANG === "number" ? TEIL_LANG : 1000, FILM_TAKT = typeof TEIL_TAKT_LANG === "number" ? TEIL_TAKT_LANG : 1000 / 7;
  const CSS = `
#pgp-ebene{position:fixed;inset:0;z-index:9000;background:#000;display:flex;flex-direction:column;color:var(--ok-weiss,#e6f9ff);
 font-family:var(--ok-duenn,-apple-system,"Segoe UI",Roboto,sans-serif);font-weight:300;
 padding:env(safe-area-inset-top,0) env(safe-area-inset-right,0) env(safe-area-inset-bottom,0) env(safe-area-inset-left,0)}
#pgp-ebene.weg{display:none}
#pgp-ebene .pgp-kopf{padding:18px 18px 12px;border-bottom:1px solid var(--ok-linie2,rgba(60,196,245,.14));display:flex;align-items:flex-end;justify-content:space-between;gap:12px}
#pgp-ebene .pgp-kopf b{display:block;font-weight:300;font-size:20px;letter-spacing:.04em}
#pgp-ebene .pgp-kopf small{display:block;font:11px/1.4 var(--mono,ui-monospace,Menlo,Consolas,monospace);color:var(--ok-leise,rgba(230,249,255,.46));margin-top:3px}
#pgp-ebene button{-webkit-appearance:none;appearance:none;font-family:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent;transform:none}
#pgp-ebene .pgp-zu{flex:none;width:44px;height:44px;border:1px solid var(--ok-linie,rgba(60,196,245,.32));background:none;color:inherit;font-size:20px;border-radius:0;padding:0;margin:0}
#pgp-ebene .pgp-innen{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding:14px 16px 48px;font-size:14px;line-height:1.5}
#pgp-ebene .pgp-reiter{display:flex;gap:8px;margin:0 0 14px}
#pgp-ebene .pgp-reiter button{flex:1;min-height:44px;padding:10px 6px;border:1px solid var(--ok-linie,rgba(60,196,245,.32));background:none;color:var(--ok-leise,rgba(230,249,255,.6));
 font:500 11px var(--mono,monospace);letter-spacing:.1em;text-transform:uppercase;border-radius:0}
#pgp-ebene .pgp-reiter button.an{border-color:var(--ok-eis,#3cc4f5);color:var(--ok-eis-hell,#9fe6ff);background:rgba(60,196,245,.1)}
#pgp-ebene .pgp-leise{color:var(--ok-leise,rgba(230,249,255,.6));font-size:13px;margin:8px 0}
#pgp-ebene textarea{display:block;width:100%;box-sizing:border-box;min-height:220px;margin:8px 0 0;padding:10px;border:1px solid var(--ok-linie,rgba(60,196,245,.32));border-radius:0;
 background:#000;color:var(--ok-eis-hell,#9fe6ff);font:12px/1.45 var(--mono,monospace);resize:vertical;-webkit-user-select:text;user-select:text}
#pgp-ebene .pgp-knopf{display:block;width:100%;margin:12px 0 0;padding:14px 10px;border-radius:0;background:rgba(60,196,245,.06);border:1px solid var(--ok-eis,#3cc4f5);
 color:var(--ok-eis-hell,#9fe6ff);font:500 11.5px var(--mono,monospace);letter-spacing:.12em;text-transform:uppercase;text-align:center;min-height:44px}
#pgp-ebene .pgp-knopf.leise{background:none;border-color:var(--ok-linie,rgba(60,196,245,.32));color:var(--ok-weiss,#e6f9ff)}
#pgp-ebene .pgp-qr{display:block;width:min(78vw,320px);height:auto;margin:14px auto 6px;image-rendering:pixelated;border:1px solid var(--ok-linie,rgba(60,196,245,.32))}
#pgp-ebene .pgp-film{display:flex;flex-wrap:wrap;gap:4px;justify-content:center;margin:4px auto 2px;max-width:320px}
#pgp-ebene .pgp-film i{width:18px;height:3px;background:var(--ok-linie,rgba(60,196,245,.32))}
#pgp-ebene .pgp-film i.an{background:var(--ok-eis,#3cc4f5)}
#pgp-ebene .pgp-mitte{text-align:center}
#pgp-ebene .pgp-meldung{min-height:1.2em;margin:10px 0 0;font-size:13px;color:var(--ok-leise,rgba(230,249,255,.6))}
#pgp-ebene .pgp-meldung.rot{color:var(--ok-rot,#ff5d5d)}`;
  let ebene = null, innen = null, meldungEl = null, reiter = "rein", film = null, filmUhr = null, sammlung = null, erhalten = "", entwurf = "";

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const knopf = (text, cls, fn) => { const b = el("button", "pgp-knopf" + (cls ? " " + cls : ""), text); b.type = "button"; b.onclick = fn; return b; };
  const b64 = (u8) => { let s = ""; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(s); };
  const unb64 = (t) => { const s = atob(t), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
  function meldung(t, rot) { if (!meldungEl) return; meldungEl.textContent = t || ""; meldungEl.classList.toggle("rot", !!rot); }

  function teilen(block) {
    const inhalt = b64(new TextEncoder().encode(block));
    if (inhalt.length <= TEIL_MAX) return [VOR + inhalt];
    const n = Math.ceil(inhalt.length / TEIL_MAX), l = Math.ceil(inhalt.length / n), aus = [];
    for (let i = 0; i < n; i++) aus.push(VOR + (i + 1) + "/" + n + ":" + inhalt.slice(i * l, (i + 1) * l));
    return aus;
  }
  function qrMalen(c, text, typ) {
    let q = null;
    try { q = qrcode(typ, "L"); q.addData(text, "Byte"); q.make(); } catch (x) { q = null; }
    if (!q) return false;
    const n = q.getModuleCount(), rand = 4, px = Math.max(3, Math.floor(1100 / (n + 2 * rand)));
    c.width = c.height = (n + 2 * rand) * px;
    const g = c.getContext("2d"), tag = typeof qrTag === "undefined" ? true : qrTag;
    g.fillStyle = tag ? "#fff" : "#000"; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = tag ? "#000" : (typeof QR_NACHT === "string" ? QR_NACHT : "#5aa9c6");
    for (let r = 0; r < n; r++) for (let s = 0; s < n; s++) if (q.isDark(r, s)) g.fillRect((s + rand) * px, (r + rand) * px, px, px);
    return true;
  }
  let jetzt = null;
  function filmStopp() { clearInterval(filmUhr); filmUhr = null; jetzt = null; }
  function filmZeigen(box, teile) {
    filmStopp();
    let typ = 1; for (const t of teile) { const q = qrcode(0, "L"); q.addData(t, "Byte"); q.make(); typ = Math.max(typ, (q.getModuleCount() - 17) / 4); }
    const c = el("canvas", "pgp-qr"); c.setAttribute("aria-label", "QR-Code");
    const leiste = el("div", "pgp-film" + (teile.length > 1 ? "" : " weg"));
    for (let i = 0; i < teile.length && teile.length > 1; i++) leiste.appendChild(el("i"));
    let i = 0;
    const schritt = () => { qrMalen(c, teile[i], typ); leiste.querySelectorAll("i").forEach((x, j) => x.classList.toggle("an", j === i)); jetzt.i = i; i = (i + 1) % teile.length; };
    jetzt = { c, teile, typ, i: 0 };
    schritt();
    if (teile.length > 1) filmUhr = setInterval(schritt, FILM_TAKT);
    box.append(c, leiste);
    const vorlage = document.querySelector("#voll .tag-nacht") || document.querySelector(".tag-nacht");
    if (vorlage) {
      const tn = vorlage.cloneNode(true);
      for (const b of tn.querySelectorAll("button")) b.classList.toggle("an", (b.dataset.tag === "1") === (typeof qrTag === "undefined" || qrTag));
      const mitte = el("div", "pgp-mitte"); mitte.appendChild(tn); box.appendChild(mitte);
    }
    box.appendChild(el("p", "pgp-leise pgp-mitte", teile.length > 1 ? teile.length + " Teile – wechseln von selbst, einfach draufhalten" : "Mit dem OFFK3Y-Gerät scannen"));
  }

  function zeichnen() {
    if (!innen) return;
    filmStopp(); innen.textContent = "";
    const r = el("div", "pgp-reiter");
    for (const [k, t] of [["rein", "Block → Gerät"], ["raus", "Gerät → Block"]]) {
      const b = el("button", reiter === k ? "an" : "", t); b.type = "button"; b.onclick = () => { reiter = k; film = null; zeichnen(); }; r.appendChild(b);
    }
    innen.appendChild(r);
    if (reiter === "rein") {
      if (film) {
        const box = el("div"); innen.appendChild(box); filmZeigen(box, film);
        innen.appendChild(el("p", "pgp-leise", "Auf dem OFFK3Y-Gerät: App „PGP“ → „Block lesen“ und diesen Film scannen. Ein öffentlicher Schlüssel wird dort als Kontakt aufgenommen."));
        innen.appendChild(knopf("Fertig", "leise", () => { film = null; entwurf = ""; zeichnen(); }));
      } else {
        innen.appendChild(el("p", "pgp-leise", "PGP-Block hier einfügen – von „-----BEGIN PGP …“ bis „-----END PGP …“. Das kann eine verschlüsselte Nachricht, ein unterschriebener Text oder ein öffentlicher Schlüssel sein."));
        const t = el("textarea"); t.setAttribute("aria-label", "PGP-Block"); t.spellcheck = false; t.autocapitalize = "off"; t.placeholder = "-----BEGIN PGP MESSAGE-----"; t.value = entwurf;
        t.oninput = () => { entwurf = t.value; };
        innen.appendChild(t);
        innen.appendChild(knopf("Aus der Zwischenablage einfügen", "leise", async () => {
          try { const x = await navigator.clipboard.readText(); if (x) { t.value = x; entwurf = x; } } catch (e) { meldung("Einfügen ging nicht – lange ins Feld drücken → „Einfügen“.", true); }
        }));
        innen.appendChild(el("p", "pgp-leise", "Der Kurier kann den Block nicht lesen – er zeigt ihn nur als QR-Film."));
        innen.appendChild(knopf("Als QR-Film zeigen", "", () => {
          const b = String(t.value || "").replace(/\r\n/g, "\n").trim();
          if (b.indexOf("-----BEGIN PGP") < 0 || b.indexOf("-----END PGP") < 0) { meldung("Das ist kein vollständiger PGP-Block.", true); return; }
          if (b.length > BLOCK_MAX) { meldung("Der Block ist zu groß.", true); return; }
          film = teilen(b); meldung(""); zeichnen();
        }));
      }
    } else {
      if (erhalten) {
        innen.appendChild(el("p", "pgp-leise", "Fertiger PGP-Block vom OFFK3Y-Gerät. Kopieren und verschicken – per Mail, Chat, Forum …"));
        const t = el("textarea"); t.readOnly = true; t.value = erhalten; t.setAttribute("aria-label", "PGP-Block"); innen.appendChild(t);
        innen.appendChild(knopf("Block kopieren", "", async () => {
          let ok = false; try { await navigator.clipboard.writeText(erhalten); ok = true; } catch (x) { ok = false; }
          if (!ok) { t.focus(); t.select(); try { ok = document.execCommand("copy"); } catch (x) { ok = false; } }
          meldung(ok ? "Kopiert ✓ – jetzt in Mail oder Chat einfügen (bei Mail: Nur-Text)." : "Kopieren ging nicht – Text lange drücken → Alles auswählen → Kopieren.", !ok);
        }));
        if (navigator.share) innen.appendChild(knopf("Teilen …", "leise", () => { navigator.share({ text: erhalten }).catch(() => {}); }));
        innen.appendChild(knopf("Neuen Film scannen", "leise", scannen));
      } else {
        innen.appendChild(el("p", "pgp-leise", "Auf dem OFFK3Y-Gerät: App „PGP“ → Block schreiben oder deinen Schlüssel zeigen. Dann hier den QR-Film scannen."));
        innen.appendChild(knopf("QR-Film scannen", "", scannen));
      }
    }
    meldungEl = el("p", "pgp-meldung"); innen.appendChild(meldungEl);
  }

  function scannen() {
    sammlung = null; filmStopp();
    if (ebene) ebene.classList.add("weg");
    zeigeBereich("scan");
    scanHerkunft = "pgp";
    scanText("PGP-Film vom OFFK3Y-Gerät vorhalten");
  }
  function scanZurueck() {
    sammlung = null;
    try { zeigeBereich("chats"); } catch (x) {   }
    bauen(); ebene.classList.remove("weg"); zeichnen();
  }
  function gescannt(text) {
    const rest = text.slice(VOR.length), m = /^(\d{1,3})\/(\d{1,3}):/.exec(rest);
    let inhalt = rest;
    if (m) {
      const i = +m[1], n = +m[2];
      if (!(n >= 2 && n <= 200 && i >= 1 && i <= n)) return;
      if (!sammlung || sammlung.n !== n) sammlung = { n, teile: {} };
      sammlung.teile[i] = rest.slice(m[0].length);
      const da = Object.keys(sammlung.teile).length;
      if (da < n) { try { scanText("Teil " + da + " von " + n + " gelesen – weiter draufhalten"); } catch (x) {   } return; }
      inhalt = ""; for (let j = 1; j <= n; j++) inhalt += sammlung.teile[j];
      sammlung = null;
    }
    let block = "";
    try { block = new TextDecoder().decode(unb64(inhalt)); } catch (x) { block = ""; }
    if (block.indexOf("-----BEGIN PGP") < 0) { try { scanText("Code beschädigt – nochmal scannen", "fehler"); } catch (x) {   } return; }
    try { kameraStop(); } catch (x) {   }
    try { zeigeBereich("chats"); } catch (x) {   }
    erhalten = block; reiter = "raus"; film = null;
    bauen(); ebene.classList.remove("weg"); document.documentElement.classList.add("pgp-offen"); zeichnen();
    meldung("Block angekommen ✓");
  }

  function bauen() {
    if (ebene) return;
    const s = document.createElement("style"); s.textContent = CSS; document.head.appendChild(s);
    ebene = el("div", "weg"); ebene.id = "pgp-ebene"; ebene.setAttribute("role", "dialog"); ebene.setAttribute("aria-modal", "true"); ebene.setAttribute("aria-label", "PGP");
    const kopf = el("div", "pgp-kopf"), l = el("div");
    l.append(el("b", "", "PGP"), el("small", "", "Brücke zur PGP-App auf dem OFFK3Y-Gerät"));
    const x = el("button", "pgp-zu", "✕"); x.type = "button"; x.setAttribute("aria-label", "Schließen"); x.onclick = zu;
    kopf.append(l, x);
    innen = el("div", "pgp-innen");
    ebene.append(kopf, innen);
    document.body.appendChild(ebene);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && ebene && !ebene.classList.contains("weg")) zu(); });
  }
  function oeffnen() {
    bauen(); film = null;
    ebene.classList.remove("weg"); document.documentElement.classList.add("pgp-offen");
    zeichnen();
  }
  function zu() {
    filmStopp(); sammlung = null; film = null; erhalten = ""; entwurf = "";
    if (ebene) { ebene.classList.add("weg"); innen.textContent = ""; }
    document.documentElement.classList.remove("pgp-offen");
    try { menueOeffnen(); } catch (x) {   }
  }
  document.addEventListener("click", (e) => {
    if (jetzt && e.target.closest && e.target.closest("#pgp-ebene .tag-nacht button")) setTimeout(() => { if (jetzt) qrMalen(jetzt.c, jetzt.teile[jetzt.i], jetzt.typ); }, 0);
  });
  window.pgpBereich = { oeffnen, gescannt, scanZurueck, vergessen: () => { filmStopp(); erhalten = ""; entwurf = ""; film = null; if (ebene) { ebene.classList.add("weg"); innen.textContent = ""; } } };
})();
