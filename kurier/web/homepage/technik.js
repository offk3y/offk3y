"use strict";
(function () {
  let s = "de";
  try { s = new URLSearchParams(location.search).get("lang") || localStorage.getItem("bv_sprache") || (String(navigator.language || "de").toLowerCase().startsWith("de") ? "de" : "en"); } catch (x) {   }
  const setze = (w) => {
    s = w === "en" ? "en" : "de"; document.documentElement.dataset.zeige = s; document.documentElement.lang = s;
    document.querySelectorAll("[data-wahl]").forEach((b) => b.classList.toggle("an", b.dataset.wahl === s));
    try { localStorage.setItem("bv_sprache", s); } catch (x) {   }
  };
  document.querySelectorAll("[data-wahl]").forEach((b) => { b.onclick = () => setze(b.dataset.wahl); });
  setze(s);
})();
fetch("/homepage/app/stand.json", { cache: "no-store" }).then((r) => r.ok ? r.json() : null).then((s) => {
  if (!s || !/^[0-9a-f]{64}$/.test(String(s.sha256 || ""))) return;
  const name = String(s.name || "").replace(/[^A-Za-z0-9._-]/g, ""), datei = String(s.datei || "").split("/").pop().replace(/[^A-Za-z0-9._-]/g, "");
  document.querySelectorAll('[data-apk="sha"]').forEach((e) => { e.textContent = s.sha256; });
  if (name) document.querySelectorAll('[data-apk="name"]').forEach((e) => { e.textContent = "Notizen " + name; });
  if (datei) document.querySelectorAll("code").forEach((e) => { e.textContent = e.textContent.replace(/Notizen-A\d+\.apk/, datei); });
}).catch(() => {   });
