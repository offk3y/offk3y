(function () {
  "use strict";
  const voll = document.getElementById("mein-voll"); if (!voll) return;
  const kopf = voll.querySelector(".mein-kopf"), qr = voll.querySelector(".mein-qr"), name = document.getElementById("mein-voll-name");
  const tn = voll.querySelector(".tag-nacht"), senden = document.getElementById("b-mein-senden"), zu = document.getElementById("b-mein-voll-zu");
  if (!kopf || !qr || !name || !tn) return;
  const SONNE = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/></svg>';
  const MOND = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>';
  const KREUZ = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>';
  voll.classList.add("mc-ruhig");
  const knopf = document.createElement("button"); knopf.type = "button"; knopf.id = "mc-tagnacht";
  kopf.appendChild(knopf);
  function anzeigen() {
    const tag = document.body.classList.contains("qr-tag");
    if (knopf.dataset.tag === String(tag)) return;
    knopf.dataset.tag = String(tag);
    knopf.innerHTML = tag ? SONNE : MOND;
    knopf.setAttribute("aria-label", tag ? "Tag – antippen für Nacht" : "Nacht – antippen für Tag");
  }
  knopf.onclick = () => {
    const tag = document.body.classList.contains("qr-tag");
    const ziel = tn.querySelector('button[data-tag="' + (tag ? "0" : "1") + '"]');
    if (ziel) ziel.click();
    setTimeout(anzeigen, 30);
  };
  anzeigen(); setInterval(anzeigen, 800);
  const nummer = document.getElementById("mein-voll-nummer");
  if (nummer) nummer.parentNode.insertBefore(name, nummer.nextSibling);
  if (zu && !zu.querySelector("svg")) { zu.setAttribute("aria-label", "Schließen"); zu.insertAdjacentHTML("afterbegin", KREUZ); }
  if (senden) senden.setAttribute("aria-label", "Code senden");
})();
