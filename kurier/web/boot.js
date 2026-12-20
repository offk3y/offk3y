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
