import { HDKey } from "./b_b32_index.js";
import { generateMnemonic, validateMnemonic, mnemonicToSeedSync } from "./b_b39_index.js";
import { wordlist } from "./b_b39_wordlists_english.js";
import { Transaction, p2wpkh, NETWORK, Address, OutScript } from "./b_sc_index.js";
import { hex, base64 } from "./b_bs_index.js";

const ZPUB = { private: 0x04b2430c, public: 0x04b24746 };
const PFAD = "m/84'/0'/0'";
const norm = (w) => String(w || "").trim().toLowerCase().split(/\s+/).filter(Boolean).join(" ");

function wurzel(woerter, passphrase) {
  if (!validateMnemonic(norm(woerter), wordlist)) throw new Error("Die Wörter stimmen nicht (Tippfehler oder falsche Reihenfolge).");
  return HDKey.fromMasterSeed(mnemonicToSeedSync(norm(woerter), passphrase || ""), ZPUB);
}
function fingerabdruck(w) { return (w.fingerprint >>> 0).toString(16).padStart(8, "0"); }
const H = 0x80000000;
const kontoPfad = (p) => !!p && p.length === 5 && p[0] === 84 + H && p[1] === H && p[2] === H && (p[3] === 0 || p[3] === 1) && p[4] < H;
const pfadText = (p) => "m/" + p.map((n) => (n >= H ? (n - H) + "'" : String(n))).join("/");

const BTC = {
  wortliste: wordlist,
  neueWoerter: (anzahl) => generateMnemonic(wordlist, anzahl === 24 ? 256 : 128),
  pruefen: (woerter) => validateMnemonic(norm(woerter), wordlist),
  konto(woerter, passphrase) {
    const w = wurzel(woerter, passphrase), k = w.derive(PFAD);
    return { zpub: k.publicExtendedKey, fingerabdruck: fingerabdruck(w), pfad: PFAD };
  },
  adresse(zpub, index, wechsel) {
    const k = HDKey.fromExtendedKey(zpub, ZPUB).deriveChild(wechsel ? 1 : 0).deriveChild(index || 0);
    return p2wpkh(k.publicKey, NETWORK).address;
  },
  psbtLesen(psbtB64, woerter, passphrase) {
    const tx = Transaction.fromPSBT(base64.decode(String(psbtB64).trim()));
    const w = wurzel(woerter, passphrase), fp = fingerabdruck(w);
    let rein = 0n, raus = 0n, eigeneEingaenge = 0;
    const stuecke = [];
    for (let i = 0; i < tx.inputsLength; i++) {
      const e = tx.getInput(i);
      if (!e.witnessUtxo) throw new Error("Eingang " + (i + 1) + ": Betrag fehlt (nur SegWit-Zahlungen werden unterschrieben).");
      rein += e.witnessUtxo.amount;
      stuecke.push({ op: (e.txid ? Array.from(e.txid, (b) => b.toString(16).padStart(2, "0")).join("") : "?") + ":" + e.index, betrag: String(e.witnessUtxo.amount) });
      if ((e.bip32Derivation || []).some((d) => (d[1].fingerprint >>> 0).toString(16).padStart(8, "0") === fp)) eigeneEingaenge++;
    }
    const ausgaenge = [];
    for (let i = 0; i < tx.outputsLength; i++) {
      const a = tx.getOutput(i), adresse = Address(NETWORK).encode(OutScript.decode(a.script));
      let eigen = false, pfad = "", kette = -1, nr = -1;
      for (const d of a.bip32Derivation || []) {
        if ((d[1].fingerprint >>> 0).toString(16).padStart(8, "0") !== fp || !kontoPfad(d[1].path)) continue;
        if (BTC._pfadAdresse(w, d[1].path) === adresse) { eigen = true; pfad = pfadText(d[1].path); kette = d[1].path[3]; nr = d[1].path[4]; }
      }
      raus += a.amount; ausgaenge.push({ adresse, betrag: a.amount, wechselgeld: eigen, pfad, kette, nr });
    }
    return { eingaenge: tx.inputsLength, eigeneEingaenge, ausgaenge, gebuehr: rein - raus, rein, stuecke };
  },
  _pfadAdresse(w, pfad) {
    try { let k = w; for (const n of pfad) k = k.deriveChild(n); return p2wpkh(k.publicKey, NETWORK).address; } catch (x) { return ""; }
  },
  unterschreiben(psbtB64, woerter, passphrase) {
    const tx = Transaction.fromPSBT(base64.decode(String(psbtB64).trim()));
    const w = wurzel(woerter, passphrase), fp = fingerabdruck(w);
    let n = 0;
    for (let i = 0; i < tx.inputsLength; i++) {
      for (const d of tx.getInput(i).bip32Derivation || []) {
        if ((d[1].fingerprint >>> 0).toString(16).padStart(8, "0") !== fp) continue;
        let k = w; for (const z of d[1].path) k = k.deriveChild(z);
        tx.signIdx(k.privateKey, i); n++;
      }
    }
    if (!n) throw new Error("Diese Zahlung gehört nicht zu dieser Wallet.");
    tx.finalize();
    return { hex: hex.encode(tx.extract()), txid: tx.id, unterschrieben: n };
  },
};

window.BTC = BTC;
window.dispatchEvent(new Event("btc-bereit"));
