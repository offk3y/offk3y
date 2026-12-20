(function () { var D = window.SPERRE_EN; if (!D) return; var Z = {"exakt":{"verbunden":"connected","Rechnung fertig":"Calculation done","= Zwischensumme":"= Subtotal","Im Verlauf ✓":"In history ✓","Fehler – nicht gespeichert":"Error – not saved","Klar":"Clean"},"muster":[]};
  for (var k in Z.exakt) D.exakt[k] = Z.exakt[k]; D.muster = (D.muster || []).concat(Z.muster || []); })();
