(function () {
  "use strict";
  const LAENGE = 120, FUNKEN = 70;
  const hash = (n) => { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); return (n ^ (n >>> 15)) >>> 0; };
  const zacke = (u) => { const d = 2 / Math.PI * Math.asin(Math.sin(u)); return Math.sign(d) * Math.pow(Math.abs(d), 1.7); };
  const ROT = ["255,77,77", "255,150,150"];
  const laeufe = [];
  let laeuft = false;

  function anbringen(welle, q) {
    if (!welle || welle.querySelector(".fg-leinwand")) return;
    const c = document.createElement("canvas"); c.className = "fg-leinwand"; c.setAttribute("aria-hidden", "true");
    welle.appendChild(c); welle.classList.add("fg-an");
    const vz = document.createElement("span"); vz.className = "fg-verzerrt"; vz.textContent = "VERZERRT"; vz.setAttribute("aria-hidden", "true"); welle.appendChild(vz);
    laeufe.push({ welle, c, q, verlauf: new Array(LAENGE).fill(0), glatt: 0, kollaps: 0 });
    if (!laeuft) { laeuft = true; requestAnimationFrame(malen); }
  }
  function malen(jetzt) {
    let zuSehen = false;
    for (const z of laeufe) { try { if (zeichne(z, jetzt || 0)) zuSehen = true; } catch (x) {   } }
    if (zuSehen) requestAnimationFrame(malen); else setTimeout(() => requestAnimationFrame(malen), 400);
  }
  function zeichne(z, jetzt) {
    const c = z.c;
    if (document.hidden || !c.isConnected || c.offsetParent === null) { if (z.glatt || z.kollaps) { z.glatt = 0; z.kollaps = 0; z.verlauf.fill(0); } return false; }
    { let v = false; try { v = !!(z.q.verzerrt && z.q.verzerrt()); } catch (x) { v = false; } if (z.welle.classList.contains("fg-verz") !== v) z.welle.classList.toggle("fg-verz", v); }
    const still = !!(z.q.still && z.q.still()), t = jetzt / 1000;
    let p = 0; try { p = still ? 0 : +z.q.pegel() || 0; } catch (x) { p = 0; }
    z.glatt += (Math.min(1, p * 2.2) - z.glatt) * .35;
    z.kollaps += ((still ? 0 : 1) - z.kollaps) * (still ? .06 : .1);
    z.verlauf.shift(); z.verlauf.push(z.glatt);
    const r = c.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1), w = Math.max(10, r.width), h = Math.max(10, r.height);
    if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
    const g = c.getContext("2d"); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h);
    const [f1, f2] = z.q.rot && z.q.rot() ? ROT : (z.q.farbe || ["222,176,70", "255,226,150"]);
    const gold = (a) => "rgba(" + f1 + "," + a + ")", hell = (a) => "rgba(" + f2 + "," + a + ")";
    const kol = z.kollaps, A = (x) => Math.pow(z.verlauf[Math.max(0, Math.min(LAENGE - 1, Math.round(x / w * (LAENGE - 1))))], .75);
    const faden = (x, j) => h / 2 + zacke(x * .06 + t * 2.1 + j * Math.PI / 3) * h * .47 * (.06 + .94 * A(x)) * kol;
    g.lineJoin = "miter";
    for (let j = 0; j < 6; j++) {
      g.beginPath();
      for (let x = 0; x <= w; x += 2) { const y = faden(x, j); x ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.strokeStyle = j % 2 ? hell(.4 + .55 * kol) : gold(.35 + .5 * kol); g.lineWidth = j % 2 ? 1.2 : .9; g.stroke();
    }
    for (let i = 0; i < FUNKEN; i++) {
      const v = .35 + (hash(i) % 70) / 100, x = ((hash(i * 3) % 1000) / 1000 * w + t * 34 * v) % w, j = i % 6, a = A(x);
      const streu = ((hash(i * 7) % 200) / 100 - 1) * a * h * .42 * kol;
      const y = faden(x, j) + streu + (1 - kol) * ((hash(i * 11) % 100) / 100) * h * .06;
      g.fillStyle = a > .4 && kol > .5 ? hell(1) : gold(.45 + .45 * kol);
      g.fillRect(x, y, 1.6, 1.6);
    }
    return true;
  }
  window.funkenGewebe = { anbringen };
})();
