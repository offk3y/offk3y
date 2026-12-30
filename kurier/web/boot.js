(function(){try{['RTCPeerConnection','webkitRTCPeerConnection','mozRTCPeerConnection','RTCDataChannel','RTCSessionDescription','RTCIceCandidate','RTCRtpSender','RTCRtpReceiver','RTCRtpTransceiver','RTCDtlsTransport','RTCIceTransport','RTCSctpTransport'].forEach(function(n){try{Object.defineProperty(window,n,{value:undefined,writable:false,configurable:false});}catch(e){try{delete window[n];window[n]=undefined;}catch(e2){}}});}catch(e){}})();
try { if (localStorage.getItem("bvk_ruhig") === "true") document.documentElement.classList.add("ruhig"); } catch (x) {   }
try { if (localStorage.getItem("bvk_name") === null) document.documentElement.classList.add("erststart"); } catch (x) {   }
try { if (window.NotizenApp) document.documentElement.classList.add("in-app"); } catch (x) {   }
try { if (sessionStorage.getItem("ks_ende") === "1") document.documentElement.classList.add("ks-ende"); } catch (x) {   }
try {
  let sp = null; try { sp = localStorage.getItem("bv_sprache"); } catch (x) { sp = null; }
  if (sp !== "de" && sp !== "en") sp = String(navigator.language || "de").toLowerCase().startsWith("de") ? "de" : "en";
  if (sp === "en") document.write('<script src="i18n_en.js"><\/script>');
} catch (x) {   }

window.ksMitteY = function () {
  const H = window.innerHeight, S = (window.screen && screen.height) || H, d = S - H;
  return d > 0 && d < 120 ? H - S / 2 : H / 2;
};
try {
  const setzen = () => document.documentElement.style.setProperty("--ks-y", window.ksMitteY() + "px");
  setzen(); window.addEventListener("resize", setzen);
} catch (x) {   }
try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock("portrait").catch(function () {   }); } catch (x) {   }

(function () {
  const W = window, ruf = Reflect.apply, pruef = RegExp.prototype.exec, fest = Object.defineProperty, lies = Object.getOwnPropertyDescriptor, Text = String;
  const ROH = /<(?:iframe|frame|object|embed|portal|fencedframe)/i, NAME = /(?:^|:)(?:iframe|frame|frameset|object|embed|portal|fencedframe)$/i;
  const hat = (m, s) => ruf(pruef, m, [s]) !== null, rein = x => { const s = x === null ? "" : Text(x); return hat(ROH, s) ? "" : s; };
  const setz = (o, n, v) => { try { if (o && n in o) fest(o, n, { value: v, writable: false, configurable: false, enumerable: false }); } catch (e) {   } };
  const huelle = (o, n, bau) => { const d = o && lies(o, n); if (d && typeof d.value === "function") setz(o, n, bau(d.value)); };
  const proto = n => W[n] && W[n].prototype, D = proto("Document"), nichts = () => null, zu = () => { throw new Error("gesperrt"); };
  huelle(D, "createElement", f => function createElement(n, o) { const s = Text(n); return ruf(f, this, [hat(NAME, s) ? "span" : s]); });
  huelle(D, "createElementNS", f => function createElementNS(r, n) { const s = Text(n); return ruf(f, this, [r, hat(NAME, s) ? "span" : s]); });
  ["Element", "HTMLElement", "ShadowRoot"].forEach(p => { const o = proto(p); if (!o) return;
    ["innerHTML", "outerHTML"].forEach(n => { const d = lies(o, n); if (d && d.set) { const s = d.set; fest(o, n, { get: d.get, set: function (x) { ruf(s, this, [rein(x)]); }, configurable: false, enumerable: true }); } });
    ["setHTMLUnsafe", "setHTML"].forEach(n => setz(o, n, zu));
    huelle(o, "insertAdjacentHTML", f => function insertAdjacentHTML(w, x) { return ruf(f, this, [w, rein(x)]); }); });
  huelle(proto("Range"), "createContextualFragment", f => function createContextualFragment(x) { return ruf(f, this, [rein(x)]); });
  huelle(proto("DOMParser"), "parseFromString", f => function parseFromString(x) { return ruf(f, this, [rein(x), "text/html"]); });
  ["parseHTMLUnsafe", "parseHTML"].forEach(n => setz(W.Document, n, zu));
  [D, proto("HTMLDocument")].forEach(o => { ["write", "writeln", "open"].forEach(n => setz(o, n, zu));
    huelle(o, "execCommand", f => function execCommand(b) { return Text(b) === "copy" ? ruf(f, this, ["copy"]) : false; }); });
  setz(proto("DOMImplementation"), "createDocument", zu);
  const X = proto("XMLHttpRequest"), rt = X && lies(X, "responseType");
  if (rt && rt.set) fest(X, "responseType", { get: rt.get, set: function (x) { const s = Text(x); if (s !== "document") ruf(rt.set, this, [s]); }, configurable: false, enumerable: true });
  if (X) try { fest(X, "responseXML", { get: nichts, configurable: false }); } catch (e) {   }
  ["open", "XSLTProcessor", "documentPictureInPicture"].forEach(n => setz(W, n, n === "open" ? nichts : undefined));
  setz(proto("CustomElementRegistry"), "define", zu);
  ["HTMLIFrameElement", "HTMLFrameElement", "HTMLObjectElement", "HTMLEmbedElement"].forEach(p => { const o = proto(p); if (!o) return;
    ["contentWindow", "contentDocument"].forEach(n => { if (lies(o, n)) fest(o, n, { get: nichts, configurable: false }); }); setz(o, "getSVGDocument", nichts); });
})();
