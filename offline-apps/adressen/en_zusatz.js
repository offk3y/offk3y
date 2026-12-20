(function () { var D = window.SPERRE_EN; if (!D) return; var Z = {"exakt":{"Von":"From","· ohne Notiz (zu lang)":"· without note (too long)","Filter":"Filters","Ohne":"None"},"muster":[]};
  for (var k in Z.exakt) D.exakt[k] = Z.exakt[k]; D.muster = (D.muster || []).concat(Z.muster || []); })();
