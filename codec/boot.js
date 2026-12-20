var qrkOnlineUpdate = false;
try { qrkOnlineUpdate = localStorage.getItem("qrk_eingerichtet") !== "1"; } catch (x) { qrkOnlineUpdate = false; }
if ("serviceWorker" in navigator && navigator.onLine !== false && qrkOnlineUpdate) {
  navigator.serviceWorker.register("sw.js").then(function (r) { return r.update(); }).catch(function () {   });
}
try { if (localStorage.getItem("qrk_ruhig") === "1") document.documentElement.classList.add("ruhig"); } catch (x) {   }
try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock("portrait").catch(function () {   }); } catch (x) {   }
