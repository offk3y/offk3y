// Start des Opus-Entpackers (Worker) - WebAssembly kommt aus decoder_wasm.js statt als .wasm-Datei
importScripts("decoder_wasm.js");
var Module = { wasmBinary: (function () { var s = atob(self.OPUS_DEC_WASM), b = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; })() };
importScripts("decoderWorker.min.js");
