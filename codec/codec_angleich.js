(function () {
  "use strict";
  document.documentElement.classList.add("ok3");
  const voll = document.getElementById("mein-voll"), zu = document.getElementById("b-mein-voll-zu");
  if (voll && zu && !zu.closest(".mein-knoepfe")) {
    const reihe = document.createElement("div"); reihe.className = "mein-knoepfe";
    zu.parentNode.insertBefore(reihe, zu); reihe.appendChild(zu);
  }
  const weiter = document.getElementById("b-name-weiter");
  if (weiter && document.documentElement.classList.contains("ok3")) weiter.textContent = "Weiter";
  const h = document.querySelector("#s-setup > h1");
  if (h && document.documentElement.classList.contains("ok3")) h.textContent = "OFFK3Y-Codec";
  const sp = document.querySelector("#setup-s0 > h2");
  if (sp && document.documentElement.classList.contains("ok3")) sp.textContent = "Sprache";
  setInterval(() => {
    const k = document.getElementById("tag-kamera");
    if (k && /^\s*📷\s*/.test(k.textContent)) k.textContent = k.textContent.replace(/^\s*📷\s*/, "");
  }, 300);
})();
