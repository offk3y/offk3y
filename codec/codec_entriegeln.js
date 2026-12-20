(function () {
  "use strict";
  if (typeof entriegeln !== "function") return;
  const ruhig = () => document.documentElement.classList.contains("ruhig");
  const ZEIT = { drehen: 380, welle: 950, freigabeNach: 180, sicherheit: 2600 };
  const alt = entriegeln;

  function stileEinfrieren(orig, kopie) {
    if (orig.nodeType !== 1 || kopie.nodeType !== 1) return;
    const cs = getComputedStyle(orig);
    let text = "";
    for (let i = 0; i < cs.length; i++) { const p = cs[i]; text += p + ":" + cs.getPropertyValue(p) + ";"; }
    kopie.setAttribute("style", text + "animation:none;transition:none;");
    const a = orig.children, b = kopie.children;
    for (let i = 0; i < a.length && i < b.length; i++) stileEinfrieren(a[i], b[i]);
  }
  function bauen() {
    const ebene = document.createElement("div"); ebene.id = "ent-ebene"; ebene.setAttribute("aria-hidden", "true");
    const wand = document.createElement("div"); wand.className = "ent-wand";
    const fx = document.createElement("div"); fx.className = "ent-fx";
    ebene.appendChild(wand); ebene.appendChild(fx);
    const grund = document.getElementById("ok2-grund");
    if (grund && grund.width) {
      const c = document.createElement("canvas"); c.width = grund.width; c.height = grund.height;
      try { c.getContext("2d").drawImage(grund, 0, 0); } catch (x) {   }
      wand.appendChild(c);
    }
    let mitte = { x: window.innerWidth / 2, y: window.innerHeight * .25 }, schluessel = null;
    const kl = document.querySelector("#kipp-logo svg");
    const r = kl && kl.getBoundingClientRect();
    if (r && r.width > 4) {
      const s = kl.cloneNode(true);
      s.innerHTML = s.innerHTML.split("kipp-f").join("ent-f").split("kipp-d").join("ent-d");
      s.setAttribute("class", "ent-logo");
      s.style.cssText = "left:" + r.left + "px;top:" + r.top + "px;width:" + r.width + "px;height:" + r.height + "px";
      const dunkelOrig = document.querySelector("#kipp-logo .logo-dunkel"), dunkelNeu = s.querySelector(".logo-dunkel");
      if (dunkelOrig && dunkelNeu) dunkelNeu.style.opacity = getComputedStyle(dunkelOrig).opacity;
      schluessel = document.createElementNS("http://www.w3.org/2000/svg", "g");
      schluessel.setAttribute("class", "ent-schluessel");
      for (const g of s.querySelectorAll(".logo-hell, .logo-dunkel")) {
        const teil = document.createElementNS("http://www.w3.org/2000/svg", "g");
        if (g.classList.contains("logo-dunkel")) teil.style.opacity = g.style.opacity;
        for (const el of g.querySelectorAll('circle, path[d^="M70"]')) teil.appendChild(el);
        schluessel.appendChild(teil);
      }
      s.appendChild(schluessel);
      wand.appendChild(s);
      const vb = (s.getAttribute("viewBox") || "10 10 80 80").split(/\s+/).map(Number);
      mitte = { x: r.left + (62 - vb[0]) / vb[2] * r.width, y: r.top + (62 - vb[1]) / vb[3] * r.height };
    }
    const t = document.getElementById("kipp-titel");
    const tr = t && t.getBoundingClientRect();
    if (tr && tr.width > 4) {
      const k = t.cloneNode(true);
      stileEinfrieren(t, k);
      k.removeAttribute("id"); k.className = "ent-titel";
      Object.assign(k.style, { position: "absolute", left: tr.left + "px", top: tr.top + "px", width: tr.width + "px", height: tr.height + "px",
        margin: "0", transform: "none", animation: "none", transition: "none" });
      wand.appendChild(k);
    }
    return { ebene, wand, fx, mitte, schluessel };
  }

  entriegeln = async function (beiOffen) {
    if (ruhig()) return alt.call(this, beiOffen);
    let b = null;
    try { b = bauen(); document.body.appendChild(b.ebene); } catch (x) { b = null; }
    if (!b) return alt.call(this, beiOffen);
    const weg = () => { try { b.ebene.remove(); } catch (x) {   } };
    const notAus = setTimeout(weg, ZEIT.sicherheit);
    try { await alt.call(this, beiOffen); }
    catch (x) { clearTimeout(notAus); weg(); throw x; }
    try {
      if (b.schluessel && b.schluessel.animate)
        b.schluessel.animate([{ transform: "rotate(0deg)" }, { transform: "rotate(-100deg)", offset: .75 }, { transform: "rotate(-90deg)" }],
          { duration: ZEIT.drehen, easing: "cubic-bezier(.5,0,.3,1)", fill: "forwards" });
      await new Promise((ok) => setTimeout(ok, ZEIT.drehen));
      const { x, y } = b.mitte;
      const R = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y)) + 40;
      const blitz = document.createElement("div"); blitz.className = "ent-blitz";
      blitz.style.cssText = "left:" + (x - 90) + "px;top:" + (y - 90) + "px";
      const welle = document.createElement("div"); welle.className = "ent-welle";
      welle.style.cssText = "left:" + x + "px;top:" + y + "px";
      b.fx.appendChild(blitz); b.fx.appendChild(welle);
      if (blitz.animate) blitz.animate([{ opacity: 0, transform: "scale(.3)" }, { opacity: 1, transform: "scale(1)", offset: .25 }, { opacity: 0, transform: "scale(1.6)" }], { duration: 420, fill: "forwards" });
      const t0 = performance.now();
      await new Promise((ok) => {
        (function schritt() {
          const p = Math.min(1, (performance.now() - t0) / ZEIT.welle);
          const e = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
          const rad = e * R;
          const maske = "radial-gradient(circle at " + x + "px " + y + "px, transparent " + rad + "px, #000 " + (rad + 1.5) + "px)";
          b.wand.style.webkitMaskImage = maske; b.wand.style.maskImage = maske;
          welle.style.width = welle.style.height = rad * 2 + "px";
          welle.style.marginLeft = welle.style.marginTop = -rad + "px";
          welle.style.opacity = String(1 - p * .85);
          if (p < 1) requestAnimationFrame(schritt); else ok();
        })();
      });
    } finally {
      clearTimeout(notAus);
      weg();
    }
  };
})();
