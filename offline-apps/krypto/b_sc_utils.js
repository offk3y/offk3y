import { schnorr, secp256k1 as secp } from './b_nc_secp256k1.js';
import { abytes, bytesToNumberBE, numberToBytesBE } from './b_nc_utils.js';
import { ripemd160 } from './b_nh_legacy.js';
import { sha256 as nobleSha256 } from './b_nh_sha2.js';
import {} from './b_nh_utils.js';
import { utils as packedUtils, U32LE } from './b_mp_index.js';
export { abytes, validateObject as vld } from './b_nc_utils.js';
export {} from './b_nh_utils.js';
export function abigint(n, title = 'value') {
    if (typeof n !== 'bigint')
        throw new TypeError(`"${title}" expected bigint, got type=${typeof n}`);
    if (n < _0n)
        throw new RangeError(`"${title}" expected non-negative bigint, got ${n}`);
    return n;
}
import { validateObject as vld } from './b_nc_utils.js';
export function aarray(item, title, inner = () => { }) {
    if (!Array.isArray(item))
        throw new TypeError(`"${title}" expected array, got type=${typeof item}`);
    for (let i = 0; i < item.length; i++)
        inner(item[i], `${title}[${i}]`);
    return item;
}
export function astring(value, title = '') {
    if (typeof value !== 'string') {
        const prefix = title && `"${title}" `;
        throw new TypeError(prefix + 'expected string, got type=' + typeof value);
    }
    return value;
}
export function validateObject(object, fields = {}, optFields = {}, _title = 'object') {
    return vld(object, fields, optFields);
}
const Point =   (() => secp.Point)();
const Fn =   (() => Point.Fn)();
const CURVE_ORDER =   (() => Point.Fn.ORDER)();
const _0n =   BigInt(0), _2n =   BigInt(2);
export const hasEven = (y) => y % _2n === _0n;
export const isBytes =   (() => packedUtils.isBytes)();
export const concatBytes = 
  (() => packedUtils.concatBytes)();
export const equalBytes = 
  (() => packedUtils.equalBytes)();
export const sha256 =   (() => nobleSha256)();
export const hash160 = (msg) => ripemd160(sha256(msg));
export const sha256x2 = (...msgs) => sha256(sha256(concatBytes(...msgs)));
export const randomPrivateKeyBytes = () => schnorr.utils.randomSecretKey();
export const pubSchnorr = (priv) => schnorr.getPublicKey(priv);
export const pubECDSA = (privateKey, isCompressed) => secp.getPublicKey(privateKey, isCompressed);
const LOW_R_BOUND =   (() => CURVE_ORDER / _2n)();
const hasLowR = (sig) => sig.r < LOW_R_BOUND;
export function signECDSA(hash, privateKey, lowR = false) {
    abytes(hash, 32, 'hash');
    let sig = secp.Signature.fromBytes(secp.sign(hash, privateKey, { prehash: false }));
    if (lowR && !hasLowR(sig)) {
        const extraEntropy = new Uint8Array(32);
        let counter = 0;
        while (!hasLowR(sig)) {
            extraEntropy.set(U32LE.encode(counter++));
            sig = secp.Signature.fromBytes(secp.sign(hash, privateKey, { prehash: false, extraEntropy }));
            if (counter > 4294967295)
                throw new Error('lowR counter overflow: report the error');
        }
    }
    return sig.toBytes('der');
}
export const signSchnorr = (message, secretKey, auxRand) => schnorr.sign(message, secretKey, auxRand);
export const tagSchnorr = (tag, ...messages) => schnorr.utils.taggedHash(tag, ...messages);
export const PubT =   (() => Object.freeze({
    ecdsa: 0,
    schnorr: 1,
}))();
export function validatePubkey(pub, type) {
    const len = pub.length;
    if (type === PubT.ecdsa) {
        if (len === 32)
            throw new RangeError('Expected non-Schnorr key');
        Point.fromBytes(pub);
        return pub;
    }
    else if (type === PubT.schnorr) {
        if (len !== 32)
            throw new RangeError('Expected 32-byte Schnorr key');
        schnorr.utils.lift_x(bytesToNumberBE(pub));
        return pub;
    }
    else {
        throw new TypeError('Unknown key type');
    }
}
export function tapTweak(a, b) {
    const u = schnorr.utils;
    const t = u.taggedHash('TapTweak', a, b);
    const tn = bytesToNumberBE(t);
    if (tn >= CURVE_ORDER)
        throw new Error('tweak higher than curve order');
    return tn;
}
export function taprootTweakPrivKey(privKey, merkleRoot = Uint8Array.of()) {
    const u = schnorr.utils;
    abytes(privKey, 32, 'privKey');
    const seckey0 = bytesToNumberBE(privKey);
    const P = Point.BASE.multiply(seckey0);
    const seckey = hasEven(P.y) ? seckey0 : Fn.neg(seckey0);
    const xP = u.pointToBytes(P);
    const t = tapTweak(xP, merkleRoot);
    return numberToBytesBE(Fn.add(seckey, t), 32);
}
export function taprootTweakPubkey(pubKey, h) {
    const u = schnorr.utils;
    abytes(pubKey, 32, 'pubKey');
    const t = tapTweak(pubKey, h);
    const P = u.lift_x(bytesToNumberBE(pubKey));
    const Q = P.add(Point.BASE.multiply(t));
    const parity = hasEven(Q.y) ? 0 : 1;
    return [u.pointToBytes(Q), parity];
}
const INTERNAL_TAPROOT_NUMS =   (() => sha256(Point.BASE.toBytes(false)))();
export const TAPROOT_UNSPENDABLE_KEY =   (() => Uint8Array.from(INTERNAL_TAPROOT_NUMS))();
export function taprootNumsKey() {
    return Uint8Array.from(INTERNAL_TAPROOT_NUMS);
}
export const NETWORK =   Object.freeze({
    bech32: 'bc',
    pubKeyHash: 0x00,
    scriptHash: 0x05,
    wif: 0x80,
});
export const TEST_NETWORK =   Object.freeze({
    bech32: 'tb',
    pubKeyHash: 0x6f,
    scriptHash: 0xc4,
    wif: 0xef,
});
export function compareBytes(a, b) {
    if (!isBytes(a) || !isBytes(b))
        throw new TypeError(`cmp: wrong type a=${typeof a} b=${typeof b}`);
    const len = Math.min(a.length, b.length);
    for (let i = 0; i < len; i++)
        if (a[i] != b[i])
            return Math.sign(a[i] - b[i]);
    return Math.sign(a.length - b.length);
}
export function reverseObject(obj) {
    const res = Object.create(null);
    for (const k in obj) {
        if (res[obj[k]] !== undefined)
            throw new Error('duplicate key');
        res[obj[k]] = k;
    }
    return res;
}
