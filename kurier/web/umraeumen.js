(function () {
  "use strict";
  const A = window.NotizenApp; if (!A || typeof A.umraeumStand !== "function" || window.top !== window) return;
  const L = window.localStorage, MERK = "bvk_umgeraeumt", WUNSCH = "bvk_raeumen";
  const halt = () => { Storage.prototype.setItem = Storage.prototype.removeItem = Storage.prototype.clear = function () {   }; window.stop(); };
  try {
    const st = Number(A.umraeumStand());
    if (st === 2) {
      if (L.getItem(MERK) === "1") { A.umraeumFertig(); return; }
      let gut = false;
      try {
        const t = A.umraeumHolen(), o = typeof t === "string" ? JSON.parse(t) : null;
        if (o) { for (const k of Object.keys(o)) L.setItem(k, o[k]); gut = Object.keys(o).every((k) => L.getItem(k) === o[k]); if (gut) L.setItem(MERK, "1"); }
      } catch (x) { gut = false; }
      if (!gut) { halt(); A.umraeumZurueck(); }
    } else if (st === 0 && /^[123]$/.test(L.getItem(WUNSCH) || "")) {
      const n = Number(L.getItem(WUNSCH)); if (n >= 3) L.removeItem(WUNSCH); else L.setItem(WUNSCH, String(n + 1));
      const o = {}; for (let i = 0; i < L.length; i++) { const k = L.key(i); if (k !== WUNSCH) o[k] = L.getItem(k); }
      if (A.umraeumen(JSON.stringify(o)) === true) halt();
    }
  } catch (x) {   }
})();
