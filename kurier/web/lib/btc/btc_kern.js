// OFFK3Y-Kurier · Bitcoin-Kern . EINSTIEG fuer kurier_btc_bauen.py:
// diese Datei importiert die geprueften Pakete (@scure/bip32, @scure/btc-signer, @scure/base + @noble/*, alle von Paul Miller,
// Pruefsummen OK) - kurier_btc_bauen.py schreibt daraus kurier/web/lib/btc/btc_kern.js + b_*.js (flach, Importe umgeschrieben).
// Der Kurier laedt das NUR, wenn der Bitcoin-Bereich aufgeht (import() in bitcoin.js) - normale Kuriere laden nichts davon.
// Hier gibt es NUR Oeffentliches: zpub, Adressen, Zahlungsauftrag (PSBT) OHNE Unterschrift. Keine Woerter, kein privater Schluessel -
// unterschreiben kann nur das OFFK3Y-Geraet (App "Krypto"). Eigene Krypto gibt es hier nicht, nur Aufrufe der Bibliotheken.
import { HDKey } from "./b_b32_index.js";
import { Transaction, p2wpkh, NETWORK, Address, OutScript, selectUTXO } from "./b_sc_index.js";
import { hex, base64 } from "./b_bs_index.js";

const ZPUB = { private: 0x04b2430c, public: 0x04b24746 };      // BIP84 (zprv/zpub) - gleiche Werte wie geraete_apps/krypto/krypto_btc.js
export const PFAD = "m/84'/0'/0'";
const H = 0x80000000;
const KONTO = [84 + H, 0 + H, 0 + H];
export const PRAEFIX = { konto: "OFFK3Y-BTC-KONTO1:", psbt: "OFFK3Y-BTC-PSBT1:", tx: "OFFK3Y-BTC-TX1:" };

const ketten = new Map();                                       // zpub|kette -> HDKey (Ableiten kostet Rechenzeit)
function kette(zpub, k) {
  const n = zpub + "|" + k;
  let x = ketten.get(n);
  if (!x) { x = HDKey.fromExtendedKey(zpub, ZPUB).deriveChild(k); ketten.set(n, x); }
  return x;
}
function schluessel(zpub, k, i) { return kette(zpub, k).deriveChild(i).publicKey; }
function fpZahl(fp) { return parseInt(fp, 16) >>> 0; }

// Konto-Code vom OFFK3Y-Geraet: "OFFK3Y-BTC-KONTO1:" + {v:1, name, zpub, fp, pfad:"m/84'/0'/0'"}
export function kontoLesen(text) {
  const t = String(text || "").trim();
  if (t.indexOf(PRAEFIX.konto) !== 0) throw new Error("Das ist kein Konto-Code.");
  let j;
  try { j = JSON.parse(t.slice(PRAEFIX.konto.length)); } catch (x) { throw new Error("Der Konto-Code ist beschädigt."); }
  if (!j || typeof j !== "object" || j.v !== 1) throw new Error("Diese Fassung des Konto-Codes kennt OFFK3Y noch nicht – bitte OFFK3Y aktualisieren.");
  const zpub = String(j.zpub || "").trim(), fp = String(j.fp || "").trim().toLowerCase();
  if (j.pfad !== PFAD) throw new Error("Nur Native SegWit (m/84'/0'/0', Adressen bc1q…) wird unterstützt.");
  if (!/^[0-9a-f]{8}$/.test(fp)) throw new Error("Der Konto-Code ist beschädigt (Fingerabdruck).");
  if (zpub.indexOf("zpub") !== 0) throw new Error("Der Konto-Code ist beschädigt (kein zpub).");
  let k;
  try { k = HDKey.fromExtendedKey(zpub, ZPUB); } catch (x) { throw new Error("Der Konto-Code ist beschädigt (zpub ungültig)."); }
  if (k.privateKey) throw new Error("Dieser Code enthält einen GEHEIMEN Schlüssel – nicht verwenden.");
  if (k.depth !== 3 || k.index !== KONTO[2]) throw new Error("Der Konto-Code gehört nicht zu Konto 0 (m/84'/0'/0').");
  const name = String(j.name == null ? "" : j.name).replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 40) || "Bitcoin";
  return { name, zpub, fp };
}

// Adresse: kette 0 = Empfangen, 1 = Wechselgeld (BIP84, bc1q…)
export function adresse(zpub, k, i) { return p2wpkh(schluessel(zpub, k, i), NETWORK).address; }

// Empfaenger-Adresse pruefen (nur Bitcoin-Hauptnetz; alle ueblichen Arten). Liefert die Adresse in Normalform.
export function adressePruefen(a) {
  let s = String(a || "").trim();
  if (/^bc1/i.test(s)) {
    if (s !== s.toLowerCase() && s !== s.toUpperCase()) throw new Error("Diese Bitcoin-Adresse ist ungültig (Groß- und Kleinbuchstaben gemischt).");
    s = s.toLowerCase();
  }
  let d;
  try { d = Address(NETWORK).decode(s); OutScript.encode(d); } catch (x) { throw new Error("Diese Bitcoin-Adresse ist ungültig – bitte genau prüfen (Tippfehler? Testnetz?)."); }
  return s;
}

// Zahlungsauftrag (PSBT, BIP174) bauen. o = { zpub, fp, utxos: [{ txid, vout, wert, k, i }], an, betrag (Satoshi) | alles: true,
//   satProVbyte, wechselIndex }. Jeder Eingang UND der Wechselgeld-Ausgang tragen bip32Derivation (Fingerabdruck + voller Pfad
//   84'/0'/0'/kette/index) - nur so kann das OFFK3Y-Geraet unterschreiben und das Wechselgeld als eigenes erkennen.
export function zahlungBauen(o) {
  const fp = fpZahl(o.fp), an = adressePruefen(o.an);
  const rate = Math.ceil(Number(o.satProVbyte));
  if (!(rate >= 1 && rate <= 2000)) throw new Error("Ungültige Gebühr.");
  if (!o.utxos || !o.utxos.length) throw new Error("Kein Guthaben vorhanden.");
  const ein = o.utxos.map((u) => {
    const pub = schluessel(o.zpub, u.k, u.i), p = p2wpkh(pub, NETWORK);
    if (!/^[0-9a-f]{64}$/.test(u.txid) || !(u.vout >= 0) || !(u.wert > 0)) throw new Error("Unbrauchbare Guthaben-Daten.");
    return { txid: hex.decode(u.txid), index: u.vout, witnessUtxo: { script: p.script, amount: BigInt(u.wert) },
             bip32Derivation: [[pub, { fingerprint: fp, path: KONTO.concat([u.k, u.i]) }]] };
  });
  const wPub = schluessel(o.zpub, 1, o.wechselIndex), w = p2wpkh(wPub, NETWORK);
  const opts = { feePerByte: BigInt(rate), network: NETWORK, bip69: true, createTx: true };
  let r;
  if (o.alles) {
    // "Alles senden": alle Guthaben-Stuecke, KEIN Wechselgeld - der ganze Rest (nach Gebuehr) geht an den Empfaenger
    r = selectUTXO(ein, [], "all", Object.assign({ changeAddress: an }, opts));
    if (!r || !r.change) throw new Error("Das Guthaben reicht nicht einmal für die Gebühr.");
  } else {
    const betrag = BigInt(o.betrag);
    if (betrag < 546n) throw new Error("Der Betrag ist zu klein (mindestens 546 Satoshi).");
    r = selectUTXO(ein, [{ address: an, amount: betrag }], "default", Object.assign({ changeAddress: w.address }, opts));
    if (!r) throw new Error("Nicht genug Guthaben für Betrag und Gebühr.");
  }
  const tx = r.tx;
  let wechsel = 0n, gesendet = 0n, wechselDrin = false;
  const zielSkript = OutScript.encode(Address(NETWORK).decode(an));
  for (let i = 0; i < tx.outputsLength; i++) {
    const a = tx.getOutput(i);
    if (!o.alles && hex.encode(a.script) === hex.encode(w.script)) {
      tx.updateOutput(i, { bip32Derivation: [[wPub, { fingerprint: fp, path: KONTO.concat([1, o.wechselIndex]) }]] });
      wechsel += a.amount; wechselDrin = true;
    } else if (hex.encode(a.script) === hex.encode(zielSkript)) gesendet += a.amount;
  }
  const eingaenge = [];
  let rein = 0n;
  for (let i = 0; i < tx.inputsLength; i++) { const e = tx.getInput(i); eingaenge.push(hex.encode(e.txid) + ":" + e.index); rein += e.witnessUtxo.amount; }
  return {
    psbt: base64.encode(tx.toPSBT()), an, gesendet: Number(gesendet), wechsel: Number(wechsel), gebuehr: Number(rein - gesendet - wechsel),
    wechselAdresse: wechselDrin ? w.address : "", eingaenge, vbytes: Math.ceil(Number(r.weight) / 4), rate,
  };
}

// Fertige Zahlung (vom OFFK3Y-Geraet unterschrieben) lesen - nur ansehen, nichts aendern
export function txLesen(text) {
  const s = String(text || "").trim().toLowerCase();
  if (!/^[0-9a-f]+$/.test(s) || s.length % 2 || s.length < 120) throw new Error("Das ist keine fertige Zahlung.");
  let tx;
  try { tx = Transaction.fromRaw(hex.decode(s), { allowUnknownOutputs: true }); } catch (x) { throw new Error("Die Zahlung ist beschädigt."); }
  const ein = [];
  for (let i = 0; i < tx.inputsLength; i++) {
    const e = tx.getInput(i);
    if (!e.finalScriptWitness || !e.finalScriptWitness.length) throw new Error("Diese Zahlung ist nicht unterschrieben.");
    ein.push(hex.encode(e.txid) + ":" + e.index);
  }
  const aus = [];
  for (let i = 0; i < tx.outputsLength; i++) {
    const a = tx.getOutput(i);
    let adr = "";
    try { adr = Address(NETWORK).encode(OutScript.decode(a.script)); } catch (x) { adr = ""; }
    aus.push({ adresse: adr, betrag: Number(a.amount) });
  }
  return { txid: tx.id, hex: s, ein, aus, vbytes: tx.vsize };
}
