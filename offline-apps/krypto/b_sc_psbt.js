import { hex } from './b_bs_index.js';
import { anumber, concatBytes } from './b_nh_utils.js';
import * as P from './b_mp_index.js';
import { CompactSize, CompactSizeLen, RawOldTx, RawOutput, RawTx, RawWitness, VarBytes, } from "./b_sc_script.js";
import { aarray, compareBytes, equalBytes, PubT, validateObject, validatePubkey, } from "./b_sc_utils.js";
const unknowns = (mode, name) => {
    if (mode === true)
        return 'ignore';
    if (mode === false)
        return 'strip';
    if (mode === 'ignore' || mode === 'strip' || mode === 'strict')
        return mode;
    throw new Error(`PSBT: invalid ${name} policy=${mode}`);
};
const _0n =   BigInt(0), _1n =   BigInt(1);
const PubKeyECDSA =   (() => P.validate(P.bytes(null), (pub) => validatePubkey(pub, PubT.ecdsa)))();
const PubKeyECDSACompressed =   (() => P.validate(P.bytes(33), (pub) => validatePubkey(pub, PubT.ecdsa)))();
const PubKeySchnorr =   (() => P.validate(P.bytes(32), (pub) => validatePubkey(pub, PubT.schnorr)))();
const SignatureSchnorr =   (() => P.validate(P.bytes(null), (sig) => {
    if (sig.length !== 64 && sig.length !== 65)
        throw new Error('Schnorr signature should be 64 or 65 bytes long');
    return sig;
}))();
const RawWitnessWire = RawWitness;
const BIP32Der =   (() => P.struct({
    fingerprint: P.U32BE,
    path: P.array(null, P.U32LE),
}))();
const TaprootBIP32Der =   (() => P.struct({
    hashes: P.array(CompactSizeLen, P.bytes(32)),
    der: BIP32Der,
}))();
const GlobalXPUB =   (() => P.validate(P.struct({
    version: P.U32BE,
    depth: P.U8,
    parentFingerprint: P.U32BE,
    childNumber: P.U32BE,
    chainCode: P.bytes(32),
    publicKey: PubKeyECDSACompressed,
}), (xpub) => {
    if (xpub.depth === 0 && xpub.parentFingerprint !== 0)
        throw new Error('GlobalXPUB: depth=0 requires parentFingerprint=0');
    if (xpub.depth === 0 && xpub.childNumber !== 0)
        throw new Error('GlobalXPUB: depth=0 requires childNumber=0');
    return xpub;
}))();
const tapScriptSigKey =   (() => P.struct({ pubKey: PubKeySchnorr, leafHash: P.bytes(32) }))();
const _TaprootControlBlock =   (() => P.struct({
    version: P.U8,
    internalKey: P.bytes(32),
    merklePath: P.array(null, P.bytes(32)),
}))();
export const TaprootControlBlock =   (() => Object.freeze(P.validate(_TaprootControlBlock, (cb) => {
    if (cb.merklePath.length > 128)
        throw new Error('TaprootControlBlock: merklePath should be of length 0..128 (inclusive)');
    return cb;
})))();
const tapTree =   (() => P.validate(P.array(null, P.struct({
    depth: P.U8,
    version: P.U8,
    script: VarBytes,
})), (tree) => {
    if (tree.length < 1)
        throw new Error('tapTree: expected at least one tuple');
    let path = Array(tree[0].depth).fill(0);
    let maxDepth = tree[0].depth;
    for (let i = 1; i < tree.length; i++) {
        const { depth } = tree[i];
        if (depth > maxDepth)
            maxDepth = depth;
        let j = path.length - 1;
        while (j >= 0 && path[j] === 1)
            j--;
        if (j < 0)
            throw new Error('tapTree: tuples must be in DFS order');
        const next = path.slice(0, j);
        next.push(1);
        if (depth < next.length)
            throw new Error('tapTree: tuples must be in DFS order');
        while (next.length < depth)
            next.push(0);
        path = next;
    }
    let leaves = _0n;
    for (let i = 0; i < tree.length; i++)
        leaves += _1n << BigInt(maxDepth - tree[i].depth);
    if (leaves !== _1n << BigInt(maxDepth))
        throw new Error('tapTree: tuples must describe a complete binary tree');
    return tree;
}))();
const BytesInf =   P.bytes(null);
const ProprietaryKey =   (() => {
    const suffix = P.struct({
        identifier: P.bytes(CompactSizeLen),
        subtype: CompactSizeLen,
        data: BytesInf,
    });
    return P.validate(BytesInf, (key) => {
        try {
            suffix.decode(key);
        }
        catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            throw new Error(`Proprietary key: expected BIP174 identifier and subtype, got ${message}`);
        }
        return key;
    });
})();
const Bytes20 =   P.bytes(20);
const Bytes32 =   P.bytes(32);
const Bytes64 =   P.bytes(64);
const Bytes66 =   P.bytes(66);
const MuSig2Participants =   (() => P.array(null, PubKeyECDSACompressed))();
const MuSig2Key =   (() => P.apply(BytesInf, {
    decode: (key) => {
        const _key = key;
        return concatBytes(PubKeyECDSACompressed.encode(_key.participantPubkey), PubKeyECDSACompressed.encode(_key.aggregatePubkey), _key.leafHash === undefined ? P.EMPTY : Bytes32.encode(_key.leafHash));
    },
    encode: (raw) => {
        const _raw = raw;
        if (_raw.length !== 66 && _raw.length !== 98)
            throw new Error(`MuSig2 key: expected 66 or 98 bytes, got ${_raw.length}`);
        const key = {
            participantPubkey: PubKeyECDSACompressed.decode(_raw.subarray(0, 33)),
            aggregatePubkey: PubKeyECDSACompressed.decode(_raw.subarray(33, 66)),
        };
        if (_raw.length === 98)
            key.leafHash = Bytes32.decode(_raw.subarray(66));
        return key;
    },
}))();
const SilentPaymentInfo =   (() => P.struct({ scanKey: PubKeyECDSACompressed, spendKey: PubKeyECDSACompressed }))();
const DNSSECProof =   (() => P.struct({ name: P.bytes(P.U8), proof: BytesInf }))();
const PSBTInfo = (type, kc, vc, reqInc, allowInc, silentIgnore) => 
  Object.freeze([
    type,
    kc && typeof kc === 'object' ? Object.freeze(kc) : kc,
    vc && typeof vc === 'object' ? Object.freeze(vc) : vc,
    Object.freeze([...reqInc]),
    Object.freeze([...allowInc]),
    silentIgnore,
]);
export const PSBTGlobal =   (() => Object.freeze({
    unsignedTx: PSBTInfo(0x00, false, RawOldTx, [0], [0], false),
    xpub: PSBTInfo(0x01, GlobalXPUB, BIP32Der, [], [0, 2], false),
    txVersion: PSBTInfo(0x02, false, P.U32LE, [2], [2], false),
    fallbackLocktime: PSBTInfo(0x03, false, P.U32LE, [], [2], false),
    inputCount: PSBTInfo(0x04, false, CompactSizeLen, [2], [2], false),
    outputCount: PSBTInfo(0x05, false, CompactSizeLen, [2], [2], false),
    txModifiable: PSBTInfo(0x06, false, P.U8, [], [2], false),
    spEcdhShare: PSBTInfo(0x07, PubKeyECDSACompressed, PubKeyECDSACompressed, [], [2], false),
    spDleq: PSBTInfo(0x08, PubKeyECDSACompressed, Bytes64, [], [2], false),
    genericSignedMessage: PSBTInfo(0x09, false, BytesInf, [], [0, 2], false),
    version: PSBTInfo(0xfb, false, P.U32LE, [], [0, 2], false),
    proprietary: PSBTInfo(0xfc, ProprietaryKey, BytesInf, [], [0, 2], false),
}))();
export const PSBTInput =   (() => Object.freeze({
    nonWitnessUtxo: PSBTInfo(0x00, false, RawTx, [], [0, 2], false),
    witnessUtxo: PSBTInfo(0x01, false, RawOutput, [], [0, 2], false),
    partialSig: PSBTInfo(0x02, PubKeyECDSA, BytesInf, [], [0, 2], false),
    sighashType: PSBTInfo(0x03, false, P.U32LE, [], [0, 2], false),
    redeemScript: PSBTInfo(0x04, false, BytesInf, [], [0, 2], false),
    witnessScript: PSBTInfo(0x05, false, BytesInf, [], [0, 2], false),
    bip32Derivation: PSBTInfo(0x06, PubKeyECDSA, BIP32Der, [], [0, 2], false),
    finalScriptSig: PSBTInfo(0x07, false, BytesInf, [], [0, 2], false),
    finalScriptWitness: PSBTInfo(0x08, false, RawWitnessWire, [], [0, 2], false),
    porCommitment: PSBTInfo(0x09, false, BytesInf, [], [0, 2], false),
    ripemd160: PSBTInfo(0x0a, Bytes20, BytesInf, [], [0, 2], false),
    sha256: PSBTInfo(0x0b, Bytes32, BytesInf, [], [0, 2], false),
    hash160: PSBTInfo(0x0c, Bytes20, BytesInf, [], [0, 2], false),
    hash256: PSBTInfo(0x0d, Bytes32, BytesInf, [], [0, 2], false),
    txid: PSBTInfo(0x0e, false, P.bytes(32, true), [2], [2], true),
    index: PSBTInfo(0x0f, false, P.U32LE, [2], [2], true),
    sequence: PSBTInfo(0x10, false, P.U32LE, [], [2], true),
    requiredTimeLocktime: PSBTInfo(0x11, false, P.U32LE, [], [2], false),
    requiredHeightLocktime: PSBTInfo(0x12, false, P.U32LE, [], [2], false),
    tapKeySig: PSBTInfo(0x13, false, SignatureSchnorr, [], [0, 2], false),
    tapScriptSig: PSBTInfo(0x14, tapScriptSigKey, SignatureSchnorr, [], [0, 2], false),
    tapLeafScript: PSBTInfo(0x15, TaprootControlBlock, BytesInf, [], [0, 2], false),
    tapBip32Derivation: PSBTInfo(0x16, PubKeySchnorr, TaprootBIP32Der, [], [0, 2], false),
    tapInternalKey: PSBTInfo(0x17, false, PubKeySchnorr, [], [0, 2], false),
    tapMerkleRoot: PSBTInfo(0x18, false, Bytes32, [], [0, 2], false),
    p2cKeyTweak: PSBTInfo(0x19, PubKeyECDSACompressed, Bytes32, [], [0, 2], false),
    musig2ParticipantPubkeys: PSBTInfo(0x1a, PubKeyECDSACompressed, MuSig2Participants, [], [0, 2], false),
    musig2PubNonce: PSBTInfo(0x1b, MuSig2Key, Bytes66, [], [0, 2], false),
    musig2PartialSig: PSBTInfo(0x1c, MuSig2Key, Bytes32, [], [0, 2], false),
    spEcdhShare: PSBTInfo(0x1d, PubKeyECDSACompressed, PubKeyECDSACompressed, [], [2], false),
    spDleq: PSBTInfo(0x1e, PubKeyECDSACompressed, Bytes64, [], [2], false),
    spSpendBip32Derivation: PSBTInfo(0x1f, PubKeyECDSACompressed, BIP32Der, [], [2], false),
    spTweak: PSBTInfo(0x20, false, Bytes32, [], [2], false),
    proprietary: PSBTInfo(0xfc, ProprietaryKey, BytesInf, [], [0, 2], false),
}))();
export const PSBTInputFinalKeys =   Object.freeze([
    'txid',
    'sequence',
    'index',
    'witnessUtxo',
    'nonWitnessUtxo',
    'requiredTimeLocktime',
    'requiredHeightLocktime',
    'finalScriptSig',
    'finalScriptWitness',
    'unknown',
]);
export const PSBTInputSignatureKeys =   Object.freeze([
    'partialSig',
    'finalScriptSig',
    'finalScriptWitness',
    'tapKeySig',
    'tapScriptSig',
]);
export const PSBTInputUnsignedKeys = PSBTInputSignatureKeys;
export const PSBTOutput =   (() => Object.freeze({
    redeemScript: PSBTInfo(0x00, false, BytesInf, [], [0, 2], false),
    witnessScript: PSBTInfo(0x01, false, BytesInf, [], [0, 2], false),
    bip32Derivation: PSBTInfo(0x02, PubKeyECDSA, BIP32Der, [], [0, 2], false),
    amount: PSBTInfo(0x03, false, P.I64LE, [2], [2], true),
    script: PSBTInfo(0x04, false, BytesInf, [2], [2], true),
    tapInternalKey: PSBTInfo(0x05, false, PubKeySchnorr, [], [0, 2], false),
    tapTree: PSBTInfo(0x06, false, tapTree, [], [0, 2], false),
    tapBip32Derivation: PSBTInfo(0x07, PubKeySchnorr, TaprootBIP32Der, [], [0, 2], false),
    musig2ParticipantPubkeys: PSBTInfo(0x08, PubKeyECDSACompressed, MuSig2Participants, [], [0, 2], false),
    spV0Info: PSBTInfo(0x09, false, SilentPaymentInfo, [], [2], false),
    spV0Label: PSBTInfo(0x0a, false, P.U32LE, [], [2], false),
    dnssecProof: PSBTInfo(0x35, false, DNSSECProof, [], [0, 2], false),
    proprietary: PSBTInfo(0xfc, ProprietaryKey, BytesInf, [], [0, 2], false),
}))();
export const PSBTOutputUnsignedKeys =   Object.freeze([]);
const PSBTKeyPair =   (() => P.array(P.NULL, P.struct({
    key: P.prefix(CompactSizeLen, P.struct({ type: CompactSizeLen, key: P.bytes(null) })),
    value: P.bytes(CompactSizeLen),
})))();
function PSBTKeyInfo(info) {
    const [type, kc, vc, reqInc, allowInc, silentIgnore] = info;
    return { type, kc, vc, reqInc, allowInc, silentIgnore };
}
const PSBTUnknownKey =   (() =>
P.struct({ type: CompactSizeLen, key: P.bytes(null) }))();
function PSBTKeyMap(psbtEnum) {
    const byType = {};
    for (const k in psbtEnum) {
        const [num, kc, vc] = psbtEnum[k];
        byType[num] = [k, kc, vc];
    }
    return P.wrap({
        encodeStream: (w, value) => {
            const _value = value;
            let out = [];
            const seen = {};
            const add = (key, value) => {
                const _value = value;
                const kStr = hex.encode(PSBTUnknownKey.encode(key));
                if (seen[kStr])
                    throw new Error(`PSBT: duplicate key=${kStr}`);
                seen[kStr] = true;
                out.push({ key, value: _value });
            };
            for (const name in psbtEnum) {
                const val = _value[name];
                if (val === undefined)
                    continue;
                const [type, kc, vc] = psbtEnum[name];
                if (!kc) {
                    add({ type, key: P.EMPTY }, vc.encode(val));
                }
                else {
                    const kv = val.map(([k, v]) => [
                        kc.encode(k),
                        vc.encode(v),
                    ]);
                    kv.sort((a, b) => compareBytes(a[0], b[0]));
                    for (const [key, value] of kv)
                        add({ key, type }, value);
                }
            }
            if (_value.unknown) {
                _value.unknown.sort((a, b) => compareBytes(a[0].key, b[0].key));
                for (const [k, v] of _value.unknown)
                    add(k, v);
            }
            PSBTKeyPair.encodeStream(w, out);
        },
        decodeStream: (r) => {
            const raw = PSBTKeyPair.decodeStream(r);
            const out = {};
            const noKey = {};
            const seen = {};
            for (const elm of raw) {
                const kStr = hex.encode(PSBTUnknownKey.encode(elm.key));
                if (seen[kStr])
                    throw new Error(`PSBT: duplicate key=${kStr}`);
                seen[kStr] = true;
                let name = 'unknown';
                let key = elm.key.key;
                let value = elm.value;
                if (byType[elm.key.type]) {
                    const [_name, kc, vc] = byType[elm.key.type];
                    name = _name;
                    if (!kc && key.length) {
                        throw new Error(`PSBT: Non-empty key for ${name} (key=${hex.encode(key)} value=${hex.encode(value)}`);
                    }
                    key = kc ? kc.decode(key) : undefined;
                    value = vc.decode(value);
                    if (!kc) {
                        if (out[name])
                            throw new Error(`PSBT: Same keys: ${name} (key=${key} value=${value})`);
                        out[name] = value;
                        noKey[name] = true;
                        continue;
                    }
                }
                else {
                    key = { type: elm.key.type, key: elm.key.key };
                }
                if (noKey[name])
                    throw new Error(`PSBT: Key type with empty key and no key=${name} val=${value}`);
                if (!out[name])
                    out[name] = [];
                out[name].push([key, value]);
            }
            return out;
        },
    });
}
export const PSBTInputCoder =   (() => Object.freeze(P.validate(PSBTKeyMap(PSBTInput), (i) => {
    if (i.finalScriptWitness && !i.finalScriptWitness.length)
        throw new Error('validateInput: empty finalScriptWitness');
    if (i.partialSig && !i.partialSig.length)
        throw new Error('Empty partialSig');
    if (i.partialSig)
        for (const [k] of i.partialSig)
            validatePubkey(k, PubT.ecdsa);
    if (i.bip32Derivation)
        for (const [k] of i.bip32Derivation)
            validatePubkey(k, PubT.ecdsa);
    if (i.requiredTimeLocktime !== undefined && i.requiredTimeLocktime < 500000000)
        throw new Error(`validateInput: wrong timeLocktime=${i.requiredTimeLocktime}`);
    if (i.requiredHeightLocktime !== undefined &&
        (i.requiredHeightLocktime <= 0 || i.requiredHeightLocktime >= 500000000))
        throw new Error(`validateInput: wrong heighLocktime=${i.requiredHeightLocktime}`);
    if (i.tapLeafScript) {
        for (const [k, v] of i.tapLeafScript) {
            if ((k.version & 0b1111_1110) !== v[v.length - 1])
                throw new Error('validateInput: tapLeafScript version mimatch');
            if (v[v.length - 1] & 1)
                throw new Error('validateInput: tapLeafScript version has parity bit!');
        }
    }
    return i;
})))();
export const PSBTOutputCoder =   (() => Object.freeze(P.validate(PSBTKeyMap(PSBTOutput), (o) => {
    if (o.amount !== undefined && o.amount < _0n)
        throw new Error(`validateOutput: wrong amount=${o.amount}`);
    if (o.bip32Derivation)
        for (const [k] of o.bip32Derivation)
            validatePubkey(k, PubT.ecdsa);
    return o;
})))();
const PSBTGlobalCoder =   (() => P.validate(PSBTKeyMap(PSBTGlobal), (g) => {
    const version = g.version || 0;
    if (version === 0) {
        if (!g.unsignedTx)
            throw new Error('PSBTv0: missing unsignedTx');
        for (const inp of g.unsignedTx.inputs)
            if (inp.finalScriptSig && inp.finalScriptSig.length)
                throw new Error('PSBTv0: input scriptSig found in unsignedTx');
    }
    for (const [xpub, der] of g.xpub || []) {
        if (xpub.depth !== der.path.length)
            throw new Error(`PSBT_GLOBAL_XPUB: xpub depth=${xpub.depth} must match derivation path length=${der.path.length}`);
    }
    return g;
}))();
export const _RawPSBTV0 =   (() => Object.freeze(P.struct({
    magic: P.magic(P.string(new Uint8Array([0xff])), 'psbt'),
    global: PSBTGlobalCoder,
    inputs: P.array('global/unsignedTx/inputs/length', PSBTInputCoder),
    outputs: P.array(null, PSBTOutputCoder),
})))();
export const _RawPSBTV2 =   (() => Object.freeze(P.struct({
    magic: P.magic(P.string(new Uint8Array([0xff])), 'psbt'),
    global: PSBTGlobalCoder,
    inputs: P.array('global/inputCount', PSBTInputCoder),
    outputs: P.array('global/outputCount', PSBTOutputCoder),
})))();
export const _DebugPSBT =   (() => Object.freeze(P.struct({
    magic: P.magic(P.string(new Uint8Array([0xff])), 'psbt'),
    items: P.array(null, P.apply(P.array(P.NULL, P.tuple([P.hex(CompactSizeLen), P.bytes(CompactSize)])), P.coders.dict())),
})))();
function validatePSBTFields(version, info, lst) {
    const _lst = lst;
    for (const k in _lst) {
        if (k === 'unknown')
            continue;
        if (!info[k])
            continue;
        const { allowInc } = PSBTKeyInfo(info[k]);
        if (!allowInc.includes(version))
            throw new Error(`PSBTv${version}: field ${k} is not allowed`);
    }
    for (const k in info) {
        const { reqInc } = PSBTKeyInfo(info[k]);
        if (reqInc.includes(version) && _lst[k] === undefined)
            throw new Error(`PSBTv${version}: missing required field ${k}`);
    }
}
export function cleanPSBTFields(version, info, lst) {
    anumber(version, 'version');
    validateObject(info, {}, {}, 'info');
    validateObject(lst, {}, {}, 'lst');
    const _lst = lst;
    const out = {};
    for (const _k in _lst) {
        const k = _k;
        if (k !== 'unknown') {
            if (!info[k])
                continue;
            const { allowInc, silentIgnore } = PSBTKeyInfo(info[k]);
            if (!allowInc.includes(version)) {
                if (silentIgnore)
                    continue;
                throw new Error(`Failed to serialize in PSBTv${version}: ${k} but versions allows inclusion=${allowInc}`);
            }
        }
        out[k] = _lst[k];
    }
    return out;
}
function validatePSBT(tx) {
    const version = (tx && tx.global && tx.global.version) || 0;
    validatePSBTFields(version, PSBTGlobal, tx.global);
    for (const i of tx.inputs)
        validatePSBTFields(version, PSBTInput, i);
    for (const o of tx.outputs)
        validatePSBTFields(version, PSBTOutput, o);
    const inputCount = !version ? tx.global.unsignedTx.inputs.length : tx.global.inputCount;
    if (tx.inputs.length !== inputCount)
        throw new Error(`Wrong number of input maps=${tx.inputs.length}, expected=${inputCount}`);
    const outputCount = !version ? tx.global.unsignedTx.outputs.length : tx.global.outputCount;
    if (tx.outputs.length < outputCount)
        throw new Error('Not outputs inputs');
    const hasBip174InputMap = version === 0 &&
        inputCount === 0 &&
        Object.keys(tx.outputs[0] || {}).length === 0 &&
        ((outputCount > 0 && tx.outputs.length === outputCount + 1) ||
            (outputCount === 0 && tx.outputs.length === 2 && Object.keys(tx.outputs[1]).length === 0));
    if (hasBip174InputMap)
        return tx;
    const outputsLeft = tx.outputs.slice(outputCount);
    if (outputsLeft.length > 1 ||
        (outputsLeft.length && (version !== 0 || Object.keys(outputsLeft[0]).length)))
        throw new Error(`Unexpected outputs left in tx=${outputsLeft}`);
    return tx;
}
export function mergeKeyMap(psbtEnum, val, cur, allowedFields, unknown = 'strip', proprietary = 'strip') {
    validateObject(psbtEnum, {}, {}, 'psbtEnum');
    validateObject(val, {}, {}, 'val');
    if (cur !== undefined)
        validateObject(cur, {}, {}, 'cur');
    if (allowedFields !== undefined)
        aarray(allowedFields, 'allowedFields');
    const _val = val;
    const _cur = cur;
    const _allowedFields = allowedFields;
    const unknownMode = unknowns(unknown, 'unknown');
    const proprietaryMode = unknowns(proprietary, 'proprietary');
    for (const [name, mode] of [
        ['unknown', unknownMode],
        ['proprietary', proprietaryMode],
    ]) {
        if (mode !== 'strict')
            continue;
        if (_val[name]?.length ||
            _cur?.[name]?.length)
            throw new Error(`PSBT: ${name} PSBT field is not allowed in strict mode`);
    }
    const res = { ..._cur, ..._val };
    for (const k in psbtEnum) {
        const key = k;
        if (k === 'proprietary' && proprietaryMode !== 'ignore')
            continue;
        const [_, kC, vC] = psbtEnum[key];
        const cannotChange = _allowedFields && !_allowedFields.includes(k);
        if (_val[k] === undefined && k in _val) {
            if (cannotChange)
                throw new Error(`Cannot remove signed field=${k}`);
            delete res[k];
        }
        else if (kC) {
            const oldKV = (_cur && _cur[k] ? _cur[k] : []);
            let newKV = _val[key];
            if (newKV) {
                if (!Array.isArray(newKV))
                    throw new Error(`keyMap(${k}): KV pairs should be [k, v][]`);
                newKV = newKV.map((val) => {
                    if (val.length !== 2)
                        throw new Error(`keyMap(${k}): KV pairs should be [k, v][]`);
                    return [
                        typeof val[0] === 'string' ? kC.decode(hex.decode(val[0])) : val[0],
                        typeof val[1] === 'string' ? vC.decode(hex.decode(val[1])) : val[1],
                    ];
                });
                const map = {};
                const add = (kStr, k, v) => {
                    if (map[kStr] === undefined) {
                        map[kStr] = [k, v];
                        return;
                    }
                    const oldVal = hex.encode(vC.encode(map[kStr][1]));
                    const newVal = hex.encode(vC.encode(v));
                    if (oldVal !== newVal)
                        throw new Error(`keyMap(${key}): same key=${kStr} oldVal=${oldVal} newVal=${newVal}`);
                };
                for (const [k, v] of oldKV) {
                    const kStr = hex.encode(kC.encode(k));
                    add(kStr, k, v);
                }
                for (const [k, v] of newKV) {
                    const kStr = hex.encode(kC.encode(k));
                    if (v === undefined) {
                        if (cannotChange)
                            throw new Error(`Cannot remove signed field=${key}/${k}`);
                        delete map[kStr];
                    }
                    else {
                        if (cannotChange && map[kStr] === undefined)
                            throw new Error(`Cannot add signed field=${key}/${kStr}`);
                        add(kStr, k, v);
                    }
                }
                res[key] = Object.values(map);
            }
        }
        else {
            if (typeof res[k] === 'string')
                res[k] = vC.decode(hex.decode(res[k]));
            if (cannotChange && k in _val) {
                if (!_cur || _cur[k] === undefined)
                    throw new Error(`Cannot add signed field=${k}`);
                let current = _cur[k];
                if (typeof current === 'string')
                    current = vC.decode(hex.decode(current));
                if (!equalBytes(vC.encode(res[k]), vC.encode(current)))
                    throw new Error(`Cannot change signed field=${k}`);
            }
        }
    }
    if (unknownMode === 'ignore' && _val.unknown) {
        const map = {};
        for (const [k, v] of _cur?.unknown || [])
            map[hex.encode(PSBTUnknownKey.encode(k))] = [k, v];
        for (const [k, v] of _val.unknown) {
            const kStr = hex.encode(PSBTUnknownKey.encode(k));
            if (map[kStr] === undefined) {
                map[kStr] = [k, v];
                continue;
            }
            const oldVal = hex.encode(BytesInf.encode(map[kStr][1]));
            const newVal = hex.encode(BytesInf.encode(v));
            if (oldVal !== newVal)
                throw new Error(`keyMap(unknown): same key=${kStr} oldVal=${oldVal} newVal=${newVal}`);
        }
        res.unknown = Object.values(map);
    }
    for (const k in res) {
        if (!psbtEnum[k]) {
            if (unknownMode === 'ignore' && k === 'unknown')
                continue;
            delete res[k];
        }
    }
    if (unknownMode !== 'ignore')
        delete res.unknown;
    if (proprietaryMode !== 'ignore')
        delete res.proprietary;
    return res;
}
export function combineKeyMap(psbtEnum, current, other, unknown = 'strip', proprietary = 'strip') {
    validateObject(psbtEnum, {}, {}, 'psbtEnum');
    validateObject(current, {}, {}, 'current');
    validateObject(other, {}, {}, 'other');
    const _current = current;
    const _other = other;
    for (const k in psbtEnum) {
        const key = k;
        const [_, keyCoder, valueCoder] = psbtEnum[key];
        if (keyCoder || _current[key] === undefined || _other[key] === undefined)
            continue;
        let a = _current[key];
        let b = _other[key];
        if (typeof a === 'string')
            a = valueCoder.decode(hex.decode(a));
        if (typeof b === 'string')
            b = valueCoder.decode(hex.decode(b));
        if (!equalBytes(valueCoder.encode(a), valueCoder.encode(b)))
            throw new Error(`Cannot combine conflicting field=${k}`);
    }
    return mergeKeyMap(psbtEnum, _other, _current, undefined, unknown, proprietary);
}
export const RawPSBTV0 =   (() => Object.freeze(P.validate(_RawPSBTV0, validatePSBT)))();
export const RawPSBTV2 =   (() => Object.freeze(P.validate(_RawPSBTV2, validatePSBT)))();
