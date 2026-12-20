import { hex } from './b_bs_index.js';
import { anumber } from './b_nh_utils.js';
import * as P from './b_mp_index.js';
import { Address, OutScript, _WitnessOutScript, checkScript, tapLeafHash, } from "./b_sc_payment.js";
import * as psbt from "./b_sc_psbt.js";
import { CompactSizeLen, OP, RawOldTx, RawInput, RawOutput, RawTx, RawWitness, Script, scriptPushLen, VarBytes, } from "./b_sc_script.js";
import * as u from "./b_sc_utils.js";
import { NETWORK, abigint, concatBytes, equalBytes, isBytes, validateObject, } from "./b_sc_utils.js";
const _0n =   BigInt(0), _1n =   BigInt(1);
const U64_MAX =   BigInt('0xffffffffffffffff');
const EMPTY32 =   new Uint8Array(32);
const EMPTY_OUTPUT = {
    amount: U64_MAX,
    script: P.EMPTY,
};
export const toVsize = (weight) => Math.ceil(weight / 4);
const stripCodeSeparator = (script) => {
    let start = 0;
    const out = [];
    for (let i = 0; i < script.length;) {
        const pos = i;
        const op = script[i++];
        if (op === OP.CODESEPARATOR) {
            if (start < pos)
                out.push(script.subarray(start, pos));
            start = i;
            continue;
        }
        const len = scriptPushLen(op, (bytes) => {
            if (i + bytes > script.length)
                throw new Error('Unexpected end of script');
            let len = 0;
            for (let j = 0; j < bytes; j++)
                len |= script[i + j] << (8 * j);
            i += bytes;
            return len;
        });
        if (len === undefined)
            continue;
        i += len;
        if (i > script.length)
            throw new Error('Unexpected end of script');
    }
    if (start === 0)
        return script;
    if (start < script.length)
        out.push(script.subarray(start));
    return (out.length ? concatBytes(...out) : P.EMPTY);
};
export const PRECISION = 8;
export const DEFAULT_VERSION = 2;
export const DEFAULT_LOCKTIME = 0;
export const DEFAULT_SEQUENCE = 4294967295;
export const Decimal =   (() => Object.freeze(P.coders.decimal(PRECISION)))();
export const def = (value, def) => (value === undefined ? def : value);
export function cloneDeep(obj) {
    if (Array.isArray(obj))
        return obj.map((i) => cloneDeep(i));
    else if (isBytes(obj))
        return Uint8Array.from(obj);
    else if (['number', 'bigint', 'boolean', 'string', 'undefined'].includes(typeof obj))
        return obj;
    else if (obj === null)
        return obj;
    else if (typeof obj === 'object') {
        return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, cloneDeep(v)]));
    }
    throw new Error(`cloneDeep: unknown type=${typeof obj}`);
}
export const SignatureHash =   (() => Object.freeze({
    DEFAULT: 0,
    ALL: 1,
    NONE: 2,
    SINGLE: 3,
    ANYONECANPAY: 0x80,
}))();
export const SigHash =   (() => Object.freeze({
    DEFAULT: SignatureHash.DEFAULT,
    ALL: SignatureHash.ALL,
    NONE: SignatureHash.NONE,
    SINGLE: SignatureHash.SINGLE,
    ALL_ANYONECANPAY: SignatureHash.ALL | SignatureHash.ANYONECANPAY,
    NONE_ANYONECANPAY: SignatureHash.NONE | SignatureHash.ANYONECANPAY,
    SINGLE_ANYONECANPAY: SignatureHash.SINGLE | SignatureHash.ANYONECANPAY,
}))();
export const SigHashNames =   (() => Object.freeze(u.reverseObject(SigHash)))();
function getTaprootKeys(privKey, pubKey, internalKey, merkleRoot = P.EMPTY) {
    if (equalBytes(internalKey, pubKey)) {
        privKey = u.taprootTweakPrivKey(privKey, merkleRoot);
        pubKey = u.pubSchnorr(privKey);
    }
    return { privKey, pubKey };
}
function outputBeforeSign(i) {
    if (i.script === undefined || i.amount === undefined)
        throw new Error('Transaction/output: script and amount required');
    return { script: i.script, amount: i.amount };
}
export function inputBeforeSign(i) {
    validateObject(i, {}, {}, 'i');
    if (i.txid === undefined || i.index === undefined)
        throw new Error('Transaction/input: txid and index required');
    const res = {
        txid: i.txid,
        index: i.index,
        sequence: def(i.sequence, DEFAULT_SEQUENCE),
        finalScriptSig: def(i.finalScriptSig, P.EMPTY),
    };
    RawInput.encode(res);
    return res;
}
const cleanExtensions = (map, unknownMode, proprietaryMode, rejectStrip = false) => {
    const out = { ...map };
    for (const [name, mode] of [
        ['unknown', unknownMode],
        ['proprietary', proprietaryMode],
    ]) {
        const value = out[name];
        if (value !== undefined)
            u.aarray(value, `${name} PSBT field`);
        const rows = value;
        if (!rows?.length) {
            delete out[name];
            continue;
        }
        if (mode === 'strict')
            throw new Error(`PSBT: ${name} PSBT field is not allowed in strict mode`);
        if (mode === 'strip') {
            if (rejectStrip)
                throw new Error(`PSBT: ${name} PSBT field cannot be supplied when policy is strip`);
            delete out[name];
        }
    }
    return out;
};
const cleanTxModifiable = (value, mode) => {
    if (value === undefined || !(value & ~0b111))
        return value;
    if (mode === 'strict')
        throw new Error('PSBT: unknown txModifiable bits in strict mode');
    return mode === 'strip' ? value & 0b111 : value;
};
function cleanFinalInput(i, unknownMode = 'strip', proprietaryMode = 'strip') {
    const _i = i;
    const extensions = cleanExtensions(_i, unknownMode, proprietaryMode);
    if (extensions.unknown)
        _i.unknown = extensions.unknown;
    else
        delete _i.unknown;
    if (extensions.proprietary)
        _i.proprietary = extensions.proprietary;
    else
        delete _i.proprietary;
    for (const _k in _i) {
        const k = _k;
        if (proprietaryMode === 'ignore' && k === 'proprietary' && _i.proprietary?.length)
            continue;
        if (!psbt.PSBTInputFinalKeys.includes(k))
            delete _i[k];
    }
}
const TxHashIdx =   (() => P.struct({ txid: P.bytes(32, true), index: P.U32LE }))();
function validateSigHash(s) {
    if (typeof s !== 'number' || typeof SigHashNames[s] !== 'string')
        throw new Error(`Invalid SigHash=${s}`);
    return s;
}
function unpackSighash(hashType) {
    const masked = hashType & 0b0011111;
    return {
        isAny: !!(hashType & SignatureHash.ANYONECANPAY),
        isNone: masked === SignatureHash.NONE,
        isSingle: masked === SignatureHash.SINGLE,
    };
}
const sighashScope = (sighash) => ({
    sigInputs: sighash & SignatureHash.ANYONECANPAY,
    sigOutputs: sighash === SignatureHash.DEFAULT ? SignatureHash.ALL : sighash & 0b11,
});
const normalizeUnknowns = (name, mode, legacy, fallback = 'strip') => {
    const alias = legacy === undefined ? undefined : legacy ? 'ignore' : 'strip';
    if (mode !== undefined && mode !== 'ignore' && mode !== 'strip' && mode !== 'strict')
        throw new Error(`Transaction options wrong value: ${name}=${mode}`);
    if (mode !== undefined && alias !== undefined && mode !== alias)
        throw new Error(`Transaction options: conflicting ${name} options`);
    return mode || alias || fallback;
};
function validateOpts(opts) {
    if (opts !== undefined)
        validateObject(opts, {}, {}, 'opts');
    const _opts = {
        ...opts,
        version: def(opts.version, DEFAULT_VERSION),
        lockTime: def(opts.lockTime, 0),
        PSBTVersion: def(opts.PSBTVersion, 0),
    };
    if (typeof _opts.allowUnknowInput !== 'undefined')
        _opts.allowUnknownInputs = _opts.allowUnknowInput;
    if (typeof _opts.allowUnknowOutput !== 'undefined')
        _opts.allowUnknownOutputs = _opts.allowUnknowOutput;
    if (_opts.allowMissingTxModifiable === undefined)
        _opts.allowMissingTxModifiable = true;
    if (typeof _opts.lockTime !== 'number')
        throw new Error('Transaction lock time should be number');
    P.U32LE.encode(_opts.lockTime);
    if (_opts.PSBTVersion !== 0 && _opts.PSBTVersion !== 2)
        throw new Error(`Unknown PSBT version ${_opts.PSBTVersion}`);
    for (const k of [
        'allowUnknownVersion',
        'allowUnknownOutputs',
        'allowUnknownInputs',
        'disableScriptCheck',
        'bip174jsCompat',
        'allowLegacyWitnessUtxo',
        'strictPrevoutValidation',
        'lowR',
        'allowUnknown',
        'allowMissingTxModifiable',
    ]) {
        const v = _opts[k];
        if (v === undefined)
            continue;
        if (typeof v !== 'boolean')
            throw new Error(`Transation options wrong type: ${k}=${v} (${typeof v})`);
    }
    _opts.unknown = normalizeUnknowns('unknown', _opts.unknown, _opts.allowUnknown);
    _opts.proprietary = normalizeUnknowns('proprietary', _opts.proprietary, undefined, _opts.unknown);
    if (_opts.allowUnknownVersion
        ? typeof _opts.version !== 'number'
        : ![-1, 0, 1, 2, 3].includes(_opts.version))
        throw new Error(`Unknown version: ${_opts.version}`);
    P.I32LE.encode(_opts.version);
    if (_opts.customScripts !== undefined) {
        const cs = _opts.customScripts;
        if (!Array.isArray(cs)) {
            throw new Error(`wrong custom scripts type (expected array): customScripts=${cs} (${typeof cs})`);
        }
        for (const s of cs) {
            if (typeof s.encode !== 'function' || typeof s.decode !== 'function')
                throw new Error(`wrong script=${s} (${typeof s})`);
            if (s.finalizeTaproot !== undefined && typeof s.finalizeTaproot !== 'function')
                throw new Error(`wrong script=${s} (${typeof s})`);
        }
    }
    return Object.freeze(_opts);
}
function checkTaprootInputCommitments(input, prevScript) {
    const output = _WitnessOutScript.decode(prevScript);
    const hasTaprootCommitments = input.tapInternalKey !== undefined ||
        input.tapMerkleRoot !== undefined ||
        !!input.tapLeafScript?.length;
    if (output.type !== 'tr') {
        if (hasTaprootCommitments)
            throw new Error('validateInput: Taproot metadata without P2TR previous output');
        return;
    }
    const checkOutputKey = (internalKey, merkleRoot, parity) => {
        const [outputKey, outputParity] = u.taprootTweakPubkey(internalKey, merkleRoot);
        if (!equalBytes(outputKey, output.pubkey))
            throw new Error('validateInput: Taproot commitment does not match previous output');
        if (parity !== undefined && outputParity !== parity)
            throw new Error('validateInput: Taproot control-block parity does not match previous output');
    };
    if (input.tapLeafScript) {
        for (const [controlBlock, scriptWithVersion] of input.tapLeafScript) {
            const leafVersion = scriptWithVersion[scriptWithVersion.length - 1];
            const script = scriptWithVersion.subarray(0, -1);
            let merkleRoot = tapLeafHash(script, leafVersion);
            for (const sibling of controlBlock.merklePath) {
                merkleRoot =
                    u.compareBytes(sibling, merkleRoot) === -1
                        ? u.tagSchnorr('TapBranch', sibling, merkleRoot)
                        : u.tagSchnorr('TapBranch', merkleRoot, sibling);
            }
            checkOutputKey(controlBlock.internalKey, merkleRoot, controlBlock.version & 1);
            if (input.tapInternalKey && !equalBytes(input.tapInternalKey, controlBlock.internalKey))
                throw new Error('validateInput: tapInternalKey does not match Taproot control block');
            if (input.tapMerkleRoot && !equalBytes(input.tapMerkleRoot, merkleRoot))
                throw new Error('validateInput: tapMerkleRoot does not match Taproot control block');
        }
    }
    if (input.tapInternalKey && (input.tapMerkleRoot || !input.tapLeafScript?.length))
        checkOutputKey(input.tapInternalKey, input.tapMerkleRoot || P.EMPTY);
}
const LOCKTIME_THRESHOLD = 500_000_000;
function validateRequiredLocktimes(input) {
    const height = input.requiredHeightLocktime;
    if (height !== undefined) {
        anumber(height, 'requiredHeightLocktime');
        if (height === 0 || height >= LOCKTIME_THRESHOLD)
            throw new RangeError(`requiredHeightLocktime must be between 1 and ${LOCKTIME_THRESHOLD - 1}, got ${height}`);
    }
    const time = input.requiredTimeLocktime;
    if (time !== undefined) {
        anumber(time, 'requiredTimeLocktime');
        if (time < LOCKTIME_THRESHOLD || time > 0xffffffff)
            throw new RangeError(`requiredTimeLocktime must be between ${LOCKTIME_THRESHOLD} and 4294967295, got ${time}`);
    }
}
function resolvePSBTLocktime(inputs, fallback = DEFAULT_LOCKTIME) {
    let height = DEFAULT_LOCKTIME;
    let time = DEFAULT_LOCKTIME;
    let hasRequirements = false;
    let heightSupported = true;
    let timeSupported = true;
    for (const input of inputs) {
        validateRequiredLocktimes(input);
        const hasHeight = input.requiredHeightLocktime !== undefined;
        const hasTime = input.requiredTimeLocktime !== undefined;
        if (!hasHeight && !hasTime)
            continue;
        hasRequirements = true;
        if (hasHeight)
            height = Math.max(height, input.requiredHeightLocktime);
        else
            heightSupported = false;
        if (hasTime)
            time = Math.max(time, input.requiredTimeLocktime);
        else
            timeSupported = false;
    }
    if (!hasRequirements)
        return fallback;
    if (heightSupported)
        return height;
    if (timeSupported)
        return time;
    throw new Error('PSBTv2: incompatible height-based and time-based locktime requirements');
}
function validateInput(i, disableScriptCheck = false) {
    validateObject(i, {}, {}, 'i');
    const _i = i;
    validateRequiredLocktimes(_i);
    let prevOut;
    if (_i.nonWitnessUtxo && _i.index !== undefined) {
        const last = _i.nonWitnessUtxo.outputs.length - 1;
        if (_i.index > last)
            throw new Error(`validateInput: index(${_i.index}) not in nonWitnessUtxo`);
        prevOut = _i.nonWitnessUtxo.outputs[_i.index];
        if (_i.witnessUtxo &&
            (!equalBytes(_i.witnessUtxo.script, prevOut.script) ||
                _i.witnessUtxo.amount !== prevOut.amount))
            throw new Error('validateInput: witnessUtxo different from nonWitnessUtxo');
        if (_i.txid) {
            const outputs = _i.nonWitnessUtxo.outputs;
            if (outputs.length - 1 < _i.index)
                throw new Error('nonWitnessUtxo: incorect output index');
            const tx = Transaction.fromRaw(RawTx.encode(_i.nonWitnessUtxo), {
                allowUnknownOutputs: true,
                disableScriptCheck: true,
                allowUnknownInputs: true,
                allowUnknownVersion: true,
            });
            const txid = hex.encode(_i.txid);
            if (tx.id !== txid)
                throw new Error(`nonWitnessUtxo: wrong txid, exp=${txid} got=${tx.id}`);
        }
    }
    else if (_i.witnessUtxo)
        prevOut = _i.witnessUtxo;
    if (prevOut && !disableScriptCheck) {
        checkScript(prevOut.script, _i.redeemScript, _i.witnessScript);
        checkTaprootInputCommitments(_i, prevOut.script);
    }
    return _i;
}
const inputSignatures = (input) => {
    const _input = input;
    const res = [];
    const add = (signature, taproot, scriptPath = false) => {
        const sig = signature;
        if (!sig.length)
            return;
        const sighash = taproot && sig.length === 64 ? SignatureHash.DEFAULT : sig[sig.length - 1];
        res.push({ sighash, taproot, scriptPath });
    };
    for (const [, signature] of _input.partialSig || [])
        add(signature, false);
    if (_input.tapKeySig)
        add(_input.tapKeySig, true);
    for (const [, signature] of _input.tapScriptSig || [])
        add(signature, true, true);
    return res;
};
const inputSignedKeys = {
    self: ['txid', 'index', 'sequence', 'nonWitnessUtxo', 'witnessUtxo', 'sighashType'],
    ecdsa: ['redeemScript', 'witnessScript'],
    tapscript: ['tapLeafScript'],
    cross: ['txid', 'index'],
    prevout: ['nonWitnessUtxo', 'witnessUtxo'],
};
export function getPrevOut(input) {
    validateObject(input, {}, {}, 'input');
    const _input = input;
    if (_input.nonWitnessUtxo) {
        if (_input.index === undefined)
            throw new Error('Unknown input index');
        if (!Number.isSafeInteger(_input.index) ||
            _input.index < 0 ||
            _input.index >= _input.nonWitnessUtxo.outputs.length)
            throw new Error(`Wrong input index=${_input.index}`);
        return _input.nonWitnessUtxo.outputs[_input.index];
    }
    else if ('witnessUtxo' in _input) {
        const prev = _input.witnessUtxo;
        validateObject(prev, {}, {}, 'input.witnessUtxo');
        abigint(prev.amount, 'input.witnessUtxo.amount');
        if (!isBytes(prev.script))
            throw new TypeError('"input.witnessUtxo.script" expected Uint8Array, got type=' + typeof prev.script);
        return prev;
    }
    else
        throw new Error('Cannot find previous output info');
}
export function normalizeInput(i, cur, allowedFields, disableScriptCheck = false, unknown = 'strip', proprietary = 'strip') {
    validateObject(i, {}, {}, 'i');
    if (cur !== undefined)
        validateObject(cur, {}, {}, 'cur');
    if (allowedFields !== undefined)
        u.aarray(allowedFields, 'allowedFields');
    const _i = i;
    const _cur = cur;
    const _allowedFields = allowedFields;
    let { nonWitnessUtxo, txid } = _i;
    if (typeof nonWitnessUtxo === 'string')
        nonWitnessUtxo = hex.decode(nonWitnessUtxo);
    if (isBytes(nonWitnessUtxo))
        nonWitnessUtxo = RawTx.decode(nonWitnessUtxo);
    if (!('nonWitnessUtxo' in _i) && nonWitnessUtxo === undefined)
        nonWitnessUtxo = _cur?.nonWitnessUtxo;
    if (typeof txid === 'string')
        txid = hex.decode(txid);
    if (txid === undefined)
        txid = _cur?.txid;
    let res = { ..._cur, ..._i, nonWitnessUtxo, txid };
    if (!('nonWitnessUtxo' in _i) && res.nonWitnessUtxo === undefined)
        delete res.nonWitnessUtxo;
    if (res.sequence === undefined)
        res.sequence = DEFAULT_SEQUENCE;
    if (res.tapMerkleRoot === null)
        delete res.tapMerkleRoot;
    res = psbt.mergeKeyMap(psbt.PSBTInput, res, _cur, _allowedFields, unknown, proprietary);
    if (Array.isArray(res.tapLeafScript) && !res.tapLeafScript.length)
        delete res.tapLeafScript;
    validateRequiredLocktimes(res);
    psbt.PSBTInputCoder.encode(res);
    return validateInput(res, disableScriptCheck);
}
export function getInputType(input, allowLegacyWitnessUtxo = false) {
    const _input = input;
    let txType = 'legacy';
    let defaultSighash = SignatureHash.ALL;
    const prevOut = getPrevOut(_input);
    const first = _WitnessOutScript.decode(prevOut.script);
    let type = first.type;
    let cur = first;
    const stack = [first];
    let lastScript = prevOut.script;
    if (first.type === 'tr') {
        defaultSighash = SignatureHash.DEFAULT;
        return {
            txType: 'taproot',
            type: 'tr',
            last: first,
            lastScript: prevOut.script,
            defaultSighash,
            sighash: _input.sighashType || defaultSighash,
        };
    }
    else {
        if (first.type === 'wpkh' || first.type === 'wsh')
            txType = 'segwit';
        if (first.type === 'sh') {
            if (!_input.redeemScript)
                throw new Error('inputType: sh without redeemScript');
            let child = _WitnessOutScript.decode(_input.redeemScript);
            if (child.type === 'wpkh' || child.type === 'wsh')
                txType = 'segwit';
            stack.push(child);
            cur = child;
            lastScript = _input.redeemScript;
            type += `-${child.type}`;
        }
        if (cur.type === 'wsh') {
            if (!_input.witnessScript)
                throw new Error('inputType: wsh without witnessScript');
            let child = OutScript.decode(_input.witnessScript);
            if (child.type === 'wsh')
                txType = 'segwit';
            stack.push(child);
            cur = child;
            lastScript = _input.witnessScript;
            type += `-${child.type}`;
        }
        const last = stack[stack.length - 1];
        if (last.type === 'sh' || last.type === 'wsh')
            throw new Error('inputType: sh/wsh cannot be terminal type');
        const res = {
            type,
            txType,
            last,
            lastScript,
            defaultSighash,
            sighash: _input.sighashType || defaultSighash,
        };
        if (txType === 'legacy' && !allowLegacyWitnessUtxo && !_input.nonWitnessUtxo) {
            throw new Error(`Transaction/sign: legacy input without nonWitnessUtxo, can result in attack that forces paying higher fees. Pass allowLegacyWitnessUtxo=true, if you sure`);
        }
        return res;
    }
}
export class Transaction {
    global = {};
    inputs = [];
    outputs = [];
    opts;
    constructor(opts = {}) {
        const _opts = (this.opts = validateOpts(opts));
        this.global.fallbackLocktime = _opts.lockTime;
        this.global.txVersion = _opts.version;
        if (_opts.PSBTVersion === 2)
            this.global.txModifiable = 0b011;
    }
    isPSBTv2() {
        return (this.global.version ?? this.opts.PSBTVersion) === 2;
    }
    requireTxModifiable(bit, kind) {
        if (!this.isPSBTv2())
            return;
        if (!(this.txModifiablePolicy() & bit))
            throw new Error(`PSBTv2: ${kind} are not modifiable`);
    }
    txModifiablePolicy(allowMissing = this.opts.allowMissingTxModifiable, unknownMode = this.opts.unknown) {
        if (!this.isPSBTv2())
            return 0b011;
        if (this.global.txModifiable !== undefined)
            return cleanTxModifiable(this.global.txModifiable, unknownMode);
        return allowMissing ? 0b011 : 0;
    }
    modifiable(allowMissing = this.opts.allowMissingTxModifiable, unknownMode = this.opts.unknown) {
        let flags = this.txModifiablePolicy(allowMissing, unknownMode);
        let hasOpaqueFinal = false;
        let hasSingle = false;
        for (let idx = 0; idx < this.inputs.length; idx++) {
            const signatures = inputSignatures(this.inputs[idx]);
            if (!signatures.length && this.inputStatus(idx) === 'finalized')
                hasOpaqueFinal = true;
            for (const { sighash } of signatures) {
                const { isAny, isNone, isSingle } = unpackSighash(sighash);
                if (!isAny)
                    flags &= ~0b001;
                if (!isNone)
                    flags &= ~0b010;
                if (isSingle)
                    hasSingle = true;
            }
        }
        if (hasSingle)
            flags |= 0b100;
        if (hasOpaqueFinal && this.global.txModifiable === undefined)
            flags &= ~0b011;
        return flags;
    }
    get txModifiable() {
        return this.modifiable();
    }
    static fromRaw(raw, opts = {}) {
        const parsed = RawTx.decode(raw);
        const tx = new Transaction({ ...opts, version: parsed.version, lockTime: parsed.lockTime });
        for (const o of parsed.outputs)
            tx.addOutput(o);
        tx.outputs = parsed.outputs;
        tx.inputs = parsed.inputs;
        if (parsed.witnesses) {
            for (let i = 0; i < parsed.witnesses.length; i++)
                tx.inputs[i].finalScriptWitness = parsed.witnesses[i];
        }
        return tx;
    }
    static fromPSBT(psbt_, opts = {}) {
        let parsed;
        try {
            parsed = psbt.RawPSBTV0.decode(psbt_);
        }
        catch (e0) {
            try {
                parsed = psbt.RawPSBTV2.decode(psbt_);
            }
            catch (e2) {
                throw e0;
            }
        }
        const PSBTVersion = parsed.global.version || 0;
        if (PSBTVersion !== 0 && PSBTVersion !== 2)
            throw new Error(`Wrong PSBT version=${PSBTVersion}`);
        const unsigned = parsed.global.unsignedTx;
        const version = PSBTVersion === 0 ? unsigned?.version : parsed.global.txVersion;
        const lockTime = PSBTVersion === 0 ? unsigned?.lockTime : parsed.global.fallbackLocktime;
        const tx = new Transaction({ ...opts, version, lockTime, PSBTVersion });
        const inputCount = PSBTVersion === 0 ? unsigned?.inputs.length : parsed.global.inputCount;
        tx.inputs = parsed.inputs.slice(0, inputCount).map((i, j) => {
            const input = {
                ...parsed.global.unsignedTx?.inputs[j],
                ...i,
            };
            if (!i.finalScriptSig?.length)
                delete input.finalScriptSig;
            return validateInput(input, tx.opts.disableScriptCheck);
        });
        const outputCount = PSBTVersion === 0 ? unsigned?.outputs.length : parsed.global.outputCount;
        const hasBip174InputMap = PSBTVersion === 0 &&
            inputCount === 0 &&
            Object.keys(parsed.outputs[0] || {}).length === 0 &&
            ((outputCount > 0 && parsed.outputs.length === outputCount + 1) ||
                (outputCount === 0 &&
                    parsed.outputs.length === 2 &&
                    Object.keys(parsed.outputs[1]).length === 0));
        const outputStart = hasBip174InputMap ? 1 : 0;
        tx.outputs = parsed.outputs.slice(outputStart, outputStart + outputCount).map((i, j) => ({
            ...i,
            ...parsed.global.unsignedTx?.outputs[j],
        }));
        const unknownMode = tx.opts.unknown;
        const proprietaryMode = tx.opts.proprietary;
        tx.global = cleanExtensions({ ...parsed.global, txVersion: version }, unknownMode, proprietaryMode);
        tx.inputs = tx.inputs.map((input) => cleanExtensions(input, unknownMode, proprietaryMode));
        tx.outputs = tx.outputs.map((output) => cleanExtensions(output, unknownMode, proprietaryMode));
        if (tx.global.txModifiable !== undefined)
            tx.global.txModifiable = cleanTxModifiable(tx.global.txModifiable, unknownMode);
        resolvePSBTLocktime(tx.inputs, tx.global.fallbackLocktime ?? DEFAULT_LOCKTIME);
        if (PSBTVersion === 0)
            tx.global.fallbackLocktime = def(lockTime, DEFAULT_LOCKTIME);
        return tx;
    }
    toPSBT(PSBTVersion = this.global.version || this.opts.PSBTVersion) {
        if (PSBTVersion !== undefined)
            anumber(PSBTVersion, 'PSBTVersion');
        if (PSBTVersion !== 0 && PSBTVersion !== 2)
            throw new Error(`Wrong PSBT version=${PSBTVersion}`);
        const inputs = this.inputs.map((i) => cleanExtensions(
        psbt.cleanPSBTFields(PSBTVersion, psbt.PSBTInput, validateInput(i, this.opts.disableScriptCheck)), this.opts.unknown, this.opts.proprietary));
        for (const inp of inputs) {
            if (inp.partialSig && !inp.partialSig.length)
                delete inp.partialSig;
            if (inp.finalScriptSig && !inp.finalScriptSig.length)
                delete inp.finalScriptSig;
            if (inp.finalScriptWitness && !inp.finalScriptWitness.length)
                delete inp.finalScriptWitness;
        }
        const outputs = this.outputs.map((i) => cleanExtensions(psbt.cleanPSBTFields(PSBTVersion, psbt.PSBTOutput, i), this.opts.unknown, this.opts.proprietary));
        const global = cleanExtensions({ ...this.global }, this.opts.unknown, this.opts.proprietary);
        if (global.txModifiable !== undefined)
            global.txModifiable = cleanTxModifiable(global.txModifiable, this.opts.unknown);
        if (PSBTVersion === 0) {
            global.unsignedTx = RawOldTx.decode(RawOldTx.encode({
                version: this.version,
                lockTime: this.lockTime,
                inputs: this.inputs
                    .map((i) => inputBeforeSign(i))
                    .map((i) => ({
                    ...i,
                    finalScriptSig: P.EMPTY,
                })),
                outputs: this.outputs.map((o) => outputBeforeSign(o)),
            }));
            delete global.fallbackLocktime;
            delete global.txVersion;
            delete global.inputCount;
            delete global.outputCount;
            delete global.version;
            delete global.txModifiable;
        }
        else {
            delete global.unsignedTx;
            global.version = PSBTVersion;
            global.txVersion = this.version;
            global.inputCount = this.inputs.length;
            global.outputCount = this.outputs.length;
            if (!this.isPSBTv2() ||
                (global.txModifiable === undefined && this.opts.allowMissingTxModifiable))
                global.txModifiable = this.txModifiable;
        }
        if (this.opts.bip174jsCompat && PSBTVersion === 0 && !outputs.length)
            outputs.push({});
        const raw = { global, inputs, outputs };
        return PSBTVersion === 0
            ? psbt.RawPSBTV0.encode(raw)
            : psbt.RawPSBTV2.encode(raw);
    }
    get lockTime() {
        return resolvePSBTLocktime(this.inputs, this.global.fallbackLocktime ?? DEFAULT_LOCKTIME);
    }
    get version() {
        if (this.global.txVersion === undefined)
            throw new Error('No global.txVersion');
        return this.global.txVersion;
    }
    inputStatus(idx) {
        this.checkInputIdx(idx);
        const input = this.inputs[idx];
        if (input.finalScriptSig && input.finalScriptSig.length)
            return 'finalized';
        if (input.finalScriptWitness && input.finalScriptWitness.length)
            return 'finalized';
        if (input.tapKeySig)
            return 'signed';
        if (input.tapScriptSig && input.tapScriptSig.length)
            return 'signed';
        if (input.partialSig && input.partialSig.length)
            return 'signed';
        return 'unsigned';
    }
    cleanFinalInput(input) {
        cleanFinalInput(input, this.opts.unknown, this.opts.proprietary);
        if (this.global.txModifiable !== undefined)
            this.global.txModifiable = cleanTxModifiable(this.global.txModifiable, this.opts.unknown);
    }
    inputSighash(idx) {
        this.checkInputIdx(idx);
        const inputSighash = this.inputs[idx].sighashType;
        const sighash = inputSighash === undefined ? SignatureHash.DEFAULT : inputSighash;
        return sighashScope(sighash);
    }
    signatures() {
        const res = [];
        for (let idx = 0; idx < this.inputs.length; idx++) {
            const actual = inputSignatures(this.inputs[idx]);
            for (const signature of actual)
                res.push({ idx, ...signature });
            if (actual.length || this.inputStatus(idx) !== 'finalized')
                continue;
            let taproot = true;
            try {
                taproot = _WitnessOutScript.decode(getPrevOut(this.inputs[idx]).script).type === 'tr';
            }
            catch {
            }
            const declared = this.inputs[idx].sighashType;
            const sighash = declared === undefined ? SignatureHash.DEFAULT : declared;
            res.push({ idx, sighash, taproot, scriptPath: taproot });
        }
        return res;
    }
    signedInputKeys(idx, signatures = this.signatures()) {
        const res = new Set();
        const add = (keys) => {
            for (const key of keys)
                res.add(key);
        };
        for (const signature of signatures) {
            const { isAny, isNone, isSingle } = unpackSighash(signature.sighash);
            if (signature.idx === idx) {
                add(inputSignedKeys.self);
                if (signature.taproot) {
                    if (signature.scriptPath)
                        add(inputSignedKeys.tapscript);
                }
                else
                    add(inputSignedKeys.ecdsa);
            }
            else if (!isAny) {
                add(inputSignedKeys.cross);
                if (signature.taproot || (!isNone && !isSingle))
                    res.add('sequence');
                if (signature.taproot)
                    add(inputSignedKeys.prevout);
            }
        }
        return [...res];
    }
    signStatus(signatures = this.signatures()) {
        let addInput = true, addOutput = true;
        let inputs = [], outputs = [];
        for (const { idx, sighash } of signatures) {
            const { sigInputs, sigOutputs } = sighashScope(sighash);
            if (sigInputs === SignatureHash.ANYONECANPAY) {
                if (!inputs.includes(idx))
                    inputs.push(idx);
            }
            else
                addInput = false;
            if (sigOutputs === SignatureHash.ALL)
                addOutput = false;
            else if (sigOutputs === SignatureHash.SINGLE) {
                if (!outputs.includes(idx))
                    outputs.push(idx);
            }
            else if (sigOutputs === SignatureHash.NONE) {
            }
            else
                throw new Error(`Wrong signature hash output type: ${sigOutputs}`);
        }
        return { addInput, addOutput, inputs, outputs };
    }
    get isFinal() {
        for (let idx = 0; idx < this.inputs.length; idx++)
            if (this.inputStatus(idx) !== 'finalized')
                return false;
        return true;
    }
    get hasWitnesses() {
        for (const i of this.inputs)
            if (i.finalScriptWitness && i.finalScriptWitness.length)
                return true;
        return false;
    }
    get weight() {
        if (!this.isFinal)
            throw new Error('Transaction is not finalized');
        const varLen = (dataLen) => CompactSizeLen.encode(dataLen).length + dataLen;
        const hasWitnesses = this.hasWitnesses;
        let out = 32;
        const outputs = this.outputs.map(outputBeforeSign);
        out += 4 * CompactSizeLen.encode(this.outputs.length).length;
        for (const o of outputs)
            out += 32 + 4 * varLen(o.script.length);
        if (hasWitnesses)
            out += 2;
        out += 4 * CompactSizeLen.encode(this.inputs.length).length;
        for (const i of this.inputs) {
            out += 160 + 4 * varLen((i.finalScriptSig || P.EMPTY).length);
            if (hasWitnesses) {
                const witness = i.finalScriptWitness || [];
                out += CompactSizeLen.encode(witness.length).length;
                for (const w of witness)
                    out += varLen(w.length);
            }
        }
        return out;
    }
    get vsize() {
        return toVsize(this.weight);
    }
    toBytes(withScriptSig = false, withWitness = false) {
        return RawTx.encode({
            version: this.version,
            lockTime: this.lockTime,
            inputs: this.inputs.map(inputBeforeSign).map((i) => ({
                ...i,
                finalScriptSig: (withScriptSig && i.finalScriptSig) || P.EMPTY,
            })),
            outputs: this.outputs.map(outputBeforeSign),
            witnesses: this.inputs.map((i) => i.finalScriptWitness || []),
            segwitFlag: withWitness && this.hasWitnesses,
        });
    }
    get unsignedTx() {
        return this.toBytes(false, false);
    }
    get hex() {
        return hex.encode(this.toBytes(true, this.hasWitnesses));
    }
    get hash() {
        return hex.encode(u.sha256x2(this.toBytes(true)));
    }
    get id() {
        return hex.encode(u.sha256x2(this.toBytes(true)).reverse());
    }
    checkInputIdx(idx) {
        anumber(idx, 'idx');
        if (idx >= this.inputs.length)
            throw new Error(`Wrong input index=${idx}`);
    }
    validatePrevoutsForSigning() {
        if (!this.opts.strictPrevoutValidation)
            return;
        for (let i = 0; i < this.inputs.length; i++) {
            const input = this.inputs[i];
            if (!input.nonWitnessUtxo) {
                throw new Error(`Transaction/sign: strictPrevoutValidation requires nonWitnessUtxo for input=${i}`);
            }
            if (input.txid === undefined || input.index === undefined) {
                throw new Error(`Transaction/sign: strictPrevoutValidation requires an outpoint for input=${i}`);
            }
            validateInput(input, this.opts.disableScriptCheck);
        }
    }
    getInput(idx) {
        this.checkInputIdx(idx);
        return cloneDeep(this.inputs[idx]);
    }
    get inputsLength() {
        return this.inputs.length;
    }
    addInput(input, _ignoreSignStatus = false) {
        validateObject(input, {}, {}, 'input');
        cleanExtensions(input, this.opts.unknown, this.opts.proprietary, true);
        this.requireTxModifiable(0b001, 'inputs');
        const signatures = _ignoreSignStatus ? undefined : this.signatures();
        const status = signatures && this.signStatus(signatures);
        if (status && !status.addInput)
            throw new Error('Tx has signed inputs, cannot add new one');
        const normalized = cloneDeep(normalizeInput(input, undefined, undefined, this.opts.disableScriptCheck, this.opts.unknown, this.opts.proprietary));
        const nextLockTime = resolvePSBTLocktime([...this.inputs, normalized], this.global.fallbackLocktime ?? DEFAULT_LOCKTIME);
        if (signatures?.length && nextLockTime !== this.lockTime)
            throw new Error('Tx has signed inputs, cannot change lockTime');
        this.inputs.push(normalized);
        return this.inputs.length - 1;
    }
    updateInput(idx, input, _ignoreSignStatus = false) {
        this.checkInputIdx(idx);
        cleanExtensions(input, this.opts.unknown, this.opts.proprietary, true);
        let allowedFields;
        const signatures = _ignoreSignStatus ? undefined : this.signatures();
        if (signatures?.length) {
            if (this.inputStatus(idx) === 'finalized') {
                allowedFields = psbt.PSBTInputSignatureKeys.filter((key) => this.inputs[idx][key] !== undefined);
            }
            else {
                const signed = new Set(this.signedInputKeys(idx, signatures));
                if (signed.size)
                    allowedFields = Object.keys(psbt.PSBTInput).filter((key) => !signed.has(key));
            }
        }
        const normalized = cloneDeep(normalizeInput(input, this.inputs[idx], allowedFields, this.opts.disableScriptCheck, this.opts.unknown, this.opts.proprietary));
        const inputs = this.inputs.slice();
        inputs[idx] = normalized;
        const nextLockTime = resolvePSBTLocktime(inputs, this.global.fallbackLocktime ?? DEFAULT_LOCKTIME);
        if (signatures?.length && nextLockTime !== this.lockTime)
            throw new Error('Tx has signed inputs, cannot change lockTime');
        const current = this.inputs[idx];
        const transactionChanged = current.index !== normalized.index ||
            def(current.sequence, DEFAULT_SEQUENCE) !== def(normalized.sequence, DEFAULT_SEQUENCE) ||
            (current.txid === undefined
                ? normalized.txid !== undefined
                : normalized.txid === undefined || !equalBytes(current.txid, normalized.txid)) ||
            nextLockTime !== this.lockTime;
        if (transactionChanged)
            this.requireTxModifiable(0b001, 'inputs');
        this.inputs[idx] = normalized;
    }
    checkOutputIdx(idx) {
        anumber(idx, 'idx');
        if (idx >= this.outputs.length)
            throw new Error(`Wrong output index=${idx}`);
    }
    getOutput(idx) {
        this.checkOutputIdx(idx);
        return cloneDeep(this.outputs[idx]);
    }
    getOutputAddress(idx, network = NETWORK) {
        const out = this.getOutput(idx);
        if (!out.script)
            return;
        return Address(network).encode(_WitnessOutScript.decode(out.script));
    }
    get outputsLength() {
        return this.outputs.length;
    }
    normalizeOutput(o, cur, allowedFields) {
        validateObject(o, {}, {}, 'o');
        let { amount, script } = o;
        if (amount === undefined)
            amount = cur?.amount;
        amount = abigint(amount, 'o.amount');
        if (typeof script === 'string')
            script = hex.decode(script);
        if (script === undefined)
            script = cur?.script;
        let res = { ...cur, ...o, amount, script };
        if (res.amount === undefined)
            delete res.amount;
        res = psbt.mergeKeyMap(psbt.PSBTOutput, res, cur, allowedFields, this.opts.unknown, this.opts.proprietary);
        psbt.PSBTOutputCoder.encode(res);
        if (res.script &&
            !this.opts.allowUnknownOutputs &&
            _WitnessOutScript.decode(res.script).type === 'unknown') {
            throw new Error('Transaction/output: unknown output script type, there is a chance that input is unspendable. Pass allowUnknownOutputs=true, if you sure');
        }
        if (!this.opts.disableScriptCheck)
            checkScript(res.script, res.redeemScript, res.witnessScript);
        return res;
    }
    addOutput(o, _ignoreSignStatus = false) {
        cleanExtensions(o, this.opts.unknown, this.opts.proprietary, true);
        this.requireTxModifiable(0b010, 'outputs');
        const status = _ignoreSignStatus ? undefined : this.signStatus();
        if (status && (!status.addOutput || status.outputs.includes(this.outputs.length)))
            throw new Error('Tx has signed outputs, cannot add new one');
        this.outputs.push(cloneDeep(this.normalizeOutput(o)));
        return this.outputs.length - 1;
    }
    updateOutput(idx, output, _ignoreSignStatus = false) {
        this.checkOutputIdx(idx);
        cleanExtensions(output, this.opts.unknown, this.opts.proprietary, true);
        let allowedFields = undefined;
        if (!_ignoreSignStatus) {
            const status = this.signStatus();
            if (!status.addOutput || status.outputs.includes(idx))
                allowedFields = psbt.PSBTOutputUnsignedKeys;
        }
        const current = this.outputs[idx];
        const normalized = cloneDeep(this.normalizeOutput(output, current, allowedFields));
        const transactionChanged = current.amount !== normalized.amount ||
            (current.script === undefined
                ? normalized.script !== undefined
                : normalized.script === undefined || !equalBytes(current.script, normalized.script));
        if (transactionChanged)
            this.requireTxModifiable(0b010, 'outputs');
        this.outputs[idx] = normalized;
    }
    addOutputAddress(address, amount, network = NETWORK) {
        return this.addOutput({
            script: OutScript.encode(Address(network).decode(address)),
            amount,
        });
    }
    get fee() {
        let res = _0n;
        for (const i of this.inputs) {
            const prevOut = getPrevOut(i);
            if (!prevOut)
                throw new Error('Empty input amount');
            res += prevOut.amount;
        }
        const outputs = this.outputs.map(outputBeforeSign);
        for (const o of outputs)
            res -= o.amount;
        return res;
    }
    preimageLegacy(idx, prevOutScript, hashType) {
        const { isAny, isNone, isSingle } = unpackSighash(hashType);
        if (idx < 0 || !Number.isSafeInteger(idx))
            throw new Error(`Invalid input idx=${idx}`);
        if ((isSingle && idx >= this.outputs.length) || idx >= this.inputs.length)
            return P.U256LE.encode(_1n);
        prevOutScript = stripCodeSeparator(prevOutScript);
        let inputs = this.inputs
            .map(inputBeforeSign)
            .map((input, inputIdx) => ({
            ...input,
            finalScriptSig: inputIdx === idx ? prevOutScript : P.EMPTY,
        }));
        if (isAny)
            inputs = [inputs[idx]];
        else if (isNone || isSingle) {
            inputs = inputs.map((input, inputIdx) => ({
                ...input,
                sequence: inputIdx === idx ? input.sequence : 0,
            }));
        }
        let outputs = this.outputs.map(outputBeforeSign);
        if (isNone)
            outputs = [];
        else if (isSingle) {
            outputs = outputs
                .slice(0, idx)
                .fill(EMPTY_OUTPUT)
                .concat([outputs[idx]]);
        }
        const tmpTx = RawTx.encode({
            lockTime: this.lockTime,
            version: this.version,
            segwitFlag: false,
            inputs,
            outputs,
        });
        return u.sha256x2(tmpTx, P.I32LE.encode(hashType));
    }
    preimageWitnessV0(idx, prevOutScript, hashType, amount) {
        anumber(idx, 'idx');
        if (idx >= this.inputs.length)
            throw new Error(`Invalid input idx=${idx}`);
        const { isAny, isNone, isSingle } = unpackSighash(hashType);
        let inputHash = EMPTY32;
        let sequenceHash = EMPTY32;
        let outputHash = EMPTY32;
        const inputs = this.inputs.map(inputBeforeSign);
        const outputs = this.outputs.map(outputBeforeSign);
        if (!isAny)
            inputHash = u.sha256x2(...inputs.map(TxHashIdx.encode));
        if (!isAny && !isSingle && !isNone)
            sequenceHash = u.sha256x2(...inputs.map((i) => P.U32LE.encode(i.sequence)));
        if (!isSingle && !isNone) {
            outputHash = u.sha256x2(...outputs.map(RawOutput.encode));
        }
        else if (isSingle && idx < outputs.length)
            outputHash = u.sha256x2(RawOutput.encode(outputs[idx]));
        const input = inputs[idx];
        return u.sha256x2(P.I32LE.encode(this.version), inputHash, sequenceHash, P.bytes(32, true).encode(input.txid), P.U32LE.encode(input.index), VarBytes.encode(prevOutScript), P.U64LE.encode(amount), P.U32LE.encode(input.sequence), outputHash, P.U32LE.encode(this.lockTime), P.U32LE.encode(hashType));
    }
    preimageWitnessV1(idx, prevOutScript, hashType, amount, codeSeparator = -1, leafScript, leafVer = 0xc0, annex) {
        anumber(idx, 'idx');
        if (idx >= this.inputs.length)
            throw new Error(`Invalid input idx=${idx}`);
        u.aarray(amount, 'amount');
        u.aarray(prevOutScript, 'prevOutScript');
        if (this.inputs.length !== amount.length)
            throw new Error(`Invalid amounts array=${amount}`);
        if (this.inputs.length !== prevOutScript.length)
            throw new Error(`Invalid prevOutScript array=${prevOutScript}`);
        const out = [
            P.U8.encode(0),
            P.U8.encode(hashType),
            P.I32LE.encode(this.version),
            P.U32LE.encode(this.lockTime),
        ];
        const outType = hashType === SignatureHash.DEFAULT ? SignatureHash.ALL : hashType & 0b11;
        const inType = hashType & SignatureHash.ANYONECANPAY;
        const inputs = this.inputs.map(inputBeforeSign);
        const outputs = this.outputs.map(outputBeforeSign);
        if (outType === SignatureHash.SINGLE && idx >= outputs.length) {
            throw new Error(`Input with sighash SINGLE, but there is no output with corresponding index=${idx}`);
        }
        if (inType !== SignatureHash.ANYONECANPAY) {
            out.push(...[
                inputs.map(TxHashIdx.encode),
                amount.map(P.U64LE.encode),
                prevOutScript.map(VarBytes.encode),
                inputs.map((i) => P.U32LE.encode(i.sequence)),
            ].map((i) => u.sha256(concatBytes(...i))));
        }
        if (outType === SignatureHash.ALL) {
            out.push(u.sha256(concatBytes(...outputs.map(RawOutput.encode))));
        }
        const spendType = (annex ? 1 : 0) | (leafScript ? 2 : 0);
        out.push(new Uint8Array([spendType]));
        if (inType === SignatureHash.ANYONECANPAY) {
            const inp = inputs[idx];
            out.push(TxHashIdx.encode(inp), P.U64LE.encode(amount[idx]), VarBytes.encode(prevOutScript[idx]), P.U32LE.encode(inp.sequence));
        }
        else
            out.push(P.U32LE.encode(idx));
        if (spendType & 1)
            out.push(u.sha256(VarBytes.encode(annex || P.EMPTY)));
        if (outType === SignatureHash.SINGLE)
            out.push(u.sha256(RawOutput.encode(outputs[idx])));
        if (leafScript)
            out.push(tapLeafHash(leafScript, leafVer), P.U8.encode(0), P.I32LE.encode(codeSeparator));
        return u.tagSchnorr('TapSighash', ...out);
    }
    signIdx(privateKey, idx, allowedSighash, _auxRand) {
        if (!isBytes(privateKey)) {
            if (!privateKey ||
                typeof privateKey !== 'object' ||
                typeof privateKey.deriveChild !== 'function')
                throw new TypeError('"privateKey" expected Uint8Array or HDKey, got type=' + typeof privateKey);
        }
        this.checkInputIdx(idx);
        this.validatePrevoutsForSigning();
        const input = validateInput(this.inputs[idx], this.opts.disableScriptCheck);
        const inputType = getInputType(input, this.opts.allowLegacyWitnessUtxo);
        const canSign = (privateKey) => {
            if (inputType.txType === 'taproot') {
                const pubKey = u.pubSchnorr(privateKey);
                if (input.tapInternalKey && equalBytes(pubKey, input.tapInternalKey))
                    return true;
                if (!input.tapLeafScript)
                    return false;
                for (const [_, leaf] of input.tapLeafScript) {
                    for (const op of Script.decode(leaf.subarray(0, -1))) {
                        if (isBytes(op) && equalBytes(op, pubKey))
                            return true;
                    }
                }
                return false;
            }
            const pubKey = u.pubECDSA(privateKey);
            const pubKeyHash = u.hash160(pubKey);
            for (const op of Script.decode(inputType.lastScript)) {
                if (isBytes(op) && (equalBytes(op, pubKey) || equalBytes(op, pubKeyHash)))
                    return true;
            }
            return false;
        };
        if (!isBytes(privateKey)) {
            const root = privateKey;
            const deriveSigners = (label, rows, pubKey) => {
                if (!rows || !rows.length)
                    throw new Error(`${label}: empty`);
                const signers = rows
                    .filter((row) => row.fingerprint == root.fingerprint)
                    .map((row) => {
                    let s = root;
                    for (const i of row.path)
                        s = s.deriveChild(i);
                    if (!equalBytes(pubKey(s), row.pubKey))
                        throw new Error(`${label}: wrong pubKey`);
                    if (!s.privateKey)
                        throw new Error(`${label}: no privateKey`);
                    return s;
                });
                if (!signers.length)
                    throw new Error(`${label}: no items with fingerprint=${root.fingerprint}`);
                return signers;
            };
            const signers = inputType.txType === 'taproot'
                ?
                    deriveSigners('tapBip32Derivation', input.tapBip32Derivation?.map(([pubKey, { der }]) => ({
                        pubKey,
                        fingerprint: der.fingerprint,
                        path: der.path,
                    })), (s) => s.publicKey.slice(1))
                : deriveSigners('bip32Derivation', input.bip32Derivation?.map(([pubKey, der]) => ({
                    pubKey,
                    fingerprint: der.fingerprint,
                    path: der.path,
                })), (s) => s.publicKey);
            let signed = false;
            for (const s of signers) {
                if (!canSign(s.privateKey))
                    continue;
                if (this.signIdx(s.privateKey, idx, allowedSighash, _auxRand))
                    signed = true;
            }
            if (signed)
                return true;
            if (inputType.txType === 'taproot')
                throw new Error('No taproot scripts signed');
            throw new Error(`Input script doesn't have pubKey: ${inputType.lastScript}`);
        }
        if (!allowedSighash)
            allowedSighash = [inputType.defaultSighash];
        else
            allowedSighash.forEach(validateSigHash);
        const sighash = inputType.sighash;
        if (!allowedSighash.includes(sighash)) {
            throw new Error(`Input with not allowed sigHash=${sighash}. Allowed: ${allowedSighash.join(', ')}`);
        }
        const { sigOutputs } = this.inputSighash(idx);
        if (sigOutputs === SignatureHash.SINGLE && idx >= this.outputs.length) {
            throw new Error(`Input with sighash SINGLE, but there is no output with corresponding index=${idx}`);
        }
        const prevOut = getPrevOut(input);
        if (inputType.txType === 'taproot') {
            const prevOuts = this.inputs.map(getPrevOut);
            const prevOutScript = prevOuts.map((i) => i.script);
            const amount = prevOuts.map((i) => i.amount);
            let signed = false;
            let schnorrPub = u.pubSchnorr(privateKey);
            let merkleRoot = input.tapMerkleRoot || P.EMPTY;
            if (input.tapInternalKey) {
                const { pubKey, privKey } = getTaprootKeys(privateKey, schnorrPub, input.tapInternalKey, merkleRoot);
                const [taprootPubKey, _] = u.taprootTweakPubkey(input.tapInternalKey, merkleRoot);
                if (equalBytes(taprootPubKey, pubKey)) {
                    const hash = this.preimageWitnessV1(idx, prevOutScript, sighash, amount);
                    const sig = concatBytes(u.signSchnorr(hash, privKey, _auxRand), sighash !== SignatureHash.DEFAULT ? new Uint8Array([sighash]) : P.EMPTY);
                    this.updateInput(idx, { tapKeySig: sig }, true);
                    signed = true;
                }
            }
            if (input.tapLeafScript) {
                input.tapScriptSig = input.tapScriptSig || [];
                for (const [_, _script] of input.tapLeafScript) {
                    const script = _script.subarray(0, -1);
                    const scriptDecoded = Script.decode(script);
                    const ver = _script[_script.length - 1];
                    const hash = tapLeafHash(script, ver);
                    const pos = scriptDecoded.findIndex((i) => isBytes(i) && equalBytes(i, schnorrPub));
                    if (pos === -1)
                        continue;
                    const msg = this.preimageWitnessV1(idx, prevOutScript, sighash, amount, undefined, script, ver);
                    const sig = concatBytes(u.signSchnorr(msg, privateKey, _auxRand), sighash !== SignatureHash.DEFAULT ? new Uint8Array([sighash]) : P.EMPTY);
                    this.updateInput(idx, { tapScriptSig: [[{ pubKey: schnorrPub, leafHash: hash }, sig]] }, true);
                    signed = true;
                }
            }
            if (!signed)
                throw new Error('No taproot scripts signed');
            return true;
        }
        else {
            const pubKey = u.pubECDSA(privateKey);
            let hasPubkey = false;
            const pubKeyHash = u.hash160(pubKey);
            for (const i of Script.decode(inputType.lastScript)) {
                if (isBytes(i) && (equalBytes(i, pubKey) || equalBytes(i, pubKeyHash)))
                    hasPubkey = true;
            }
            if (!hasPubkey)
                throw new Error(`Input script doesn't have pubKey: ${inputType.lastScript}`);
            let hash;
            if (inputType.txType === 'legacy') {
                hash = this.preimageLegacy(idx, inputType.lastScript, sighash);
            }
            else if (inputType.txType === 'segwit') {
                let script = inputType.lastScript;
                if (inputType.last.type === 'wpkh')
                    script = OutScript.encode({ type: 'pkh', hash: inputType.last.hash });
                hash = this.preimageWitnessV0(idx, script, sighash, prevOut.amount);
            }
            else
                throw new Error(`Transaction/sign: unknown tx type: ${inputType.txType}`);
            const sig = u.signECDSA(hash, privateKey, this.opts.lowR);
            this.updateInput(idx, {
                partialSig: [[pubKey, concatBytes(sig, new Uint8Array([sighash]))]],
            }, true);
        }
        return true;
    }
    sign(privateKey, allowedSighash, _auxRand) {
        this.validatePrevoutsForSigning();
        let num = 0;
        for (let i = 0; i < this.inputs.length; i++) {
            try {
                if (this.signIdx(privateKey, i, allowedSighash, _auxRand))
                    num++;
            }
            catch (e) { }
        }
        if (!num)
            throw new Error('No inputs signed');
        return num;
    }
    finalizeIdx(idx) {
        this.checkInputIdx(idx);
        if (this.fee < _0n)
            throw new Error('Outputs spends more than inputs amount');
        const input = this.inputs[idx];
        cleanExtensions(input, this.opts.unknown, this.opts.proprietary);
        cleanTxModifiable(this.global.txModifiable, this.opts.unknown);
        const inputType = getInputType(input, this.opts.allowLegacyWitnessUtxo);
        if (inputType.txType === 'taproot') {
            if (input.tapKeySig)
                input.finalScriptWitness = [input.tapKeySig];
            else if (input.tapLeafScript && input.tapScriptSig) {
                const leafs = input.tapLeafScript
                    .slice()
                    .sort((a, b) => psbt.TaprootControlBlock.encode(a[0]).length -
                    psbt.TaprootControlBlock.encode(b[0]).length);
                let smallest;
                let smallestSize = Number.POSITIVE_INFINITY;
                let unsupported = false;
                for (const [cb, _script] of leafs) {
                    const script = _script.slice(0, -1);
                    const ver = _script[_script.length - 1];
                    const outScript = OutScript.decode(script);
                    const hash = tapLeafHash(script, ver);
                    const scriptSig = input.tapScriptSig.filter((i) => equalBytes(i[0].leafHash, hash));
                    let signatures = [];
                    let witness;
                    if (outScript.type === 'tr_ms') {
                        const m = outScript.m;
                        const pubkeys = outScript.pubkeys;
                        let added = 0;
                        for (const pub of pubkeys) {
                            const sigIdx = scriptSig.findIndex((i) => equalBytes(i[0].pubKey, pub));
                            if (added === m || sigIdx === -1) {
                                signatures.push(P.EMPTY);
                                continue;
                            }
                            signatures.push(scriptSig[sigIdx][1]);
                            added++;
                        }
                        if (added !== m)
                            continue;
                    }
                    else if (outScript.type === 'tr_ns') {
                        for (const pub of outScript.pubkeys) {
                            const sigIdx = scriptSig.findIndex((i) => equalBytes(i[0].pubKey, pub));
                            if (sigIdx === -1)
                                continue;
                            signatures.push(scriptSig[sigIdx][1]);
                        }
                        if (signatures.length !== outScript.pubkeys.length)
                            continue;
                    }
                    else if (outScript.type === 'unknown' && this.opts.allowUnknownInputs) {
                        const scriptDecoded = Script.decode(script);
                        signatures = scriptSig
                            .map(([{ pubKey }, signature]) => {
                            const pos = scriptDecoded.findIndex((i) => isBytes(i) && equalBytes(i, pubKey));
                            if (pos === -1)
                                throw new Error('finalize/taproot: cannot find position of pubkey in script');
                            return { signature, pos };
                        })
                            .sort((a, b) => a.pos - b.pos)
                            .map((i) => i.signature);
                        if (!signatures.length)
                            continue;
                    }
                    else {
                        const custom = this.opts.customScripts;
                        let recognized = false;
                        if (custom) {
                            for (const c of custom) {
                                if (!c.finalizeTaproot)
                                    continue;
                                const scriptDecoded = Script.decode(script);
                                const csEncoded = c.encode(scriptDecoded);
                                if (csEncoded === undefined)
                                    continue;
                                recognized = true;
                                const finalized = c.finalizeTaproot(script, csEncoded, scriptSig);
                                if (!finalized)
                                    continue;
                                witness = finalized.concat(psbt.TaprootControlBlock.encode(cb));
                                break;
                            }
                        }
                        if (!witness && !recognized && scriptSig.length)
                            unsupported = true;
                        if (!witness)
                            continue;
                    }
                    witness ||= signatures.reverse().concat([script, psbt.TaprootControlBlock.encode(cb)]);
                    const size = RawWitness.encode(witness).length;
                    if (size >= smallestSize)
                        continue;
                    smallest = witness;
                    smallestSize = size;
                }
                if (!smallest && unsupported)
                    throw new Error('Finalize: Unknown tapLeafScript');
                if (!smallest)
                    throw new Error('finalize/taproot: empty witness');
                input.finalScriptWitness = smallest;
            }
            else
                throw new Error('finalize/taproot: unknown input');
            delete input.finalScriptSig;
            this.cleanFinalInput(input);
            return;
        }
        if (!input.partialSig || !input.partialSig.length)
            throw new Error('Not enough partial sign');
        let inputScript = P.EMPTY;
        let witness = [];
        if (inputType.last.type === 'ms') {
            const m = inputType.last.m;
            const pubkeys = inputType.last.pubkeys;
            let signatures = [];
            for (const pub of pubkeys) {
                const sign = input.partialSig.find((s) => equalBytes(pub, s[0]));
                if (!sign)
                    continue;
                signatures.push(sign[1]);
            }
            signatures = signatures.slice(0, m);
            if (signatures.length !== m) {
                throw new Error(`Multisig: wrong signatures count, m=${m} n=${pubkeys.length} signatures=${signatures.length}`);
            }
            inputScript = Script.encode([0, ...signatures]);
        }
        else if (inputType.last.type === 'pk') {
            inputScript = Script.encode([input.partialSig[0][1]]);
        }
        else if (inputType.last.type === 'pkh') {
            inputScript = Script.encode([input.partialSig[0][1], input.partialSig[0][0]]);
        }
        else if (inputType.last.type === 'wpkh') {
            inputScript = P.EMPTY;
            witness = [input.partialSig[0][1], input.partialSig[0][0]];
        }
        else if (inputType.last.type === 'unknown' && !this.opts.allowUnknownInputs)
            throw new Error('Unknown inputs not allowed');
        let finalScriptSig, finalScriptWitness;
        if (inputType.type.includes('wsh-')) {
            if (inputScript.length && inputType.lastScript.length) {
                witness = Script.decode(inputScript).map((i) => {
                    if (i === 0)
                        return P.EMPTY;
                    if (isBytes(i))
                        return i;
                    throw new Error(`Wrong witness op=${i}`);
                });
            }
            witness = witness.concat(inputType.lastScript);
        }
        if (inputType.txType === 'segwit')
            finalScriptWitness = witness;
        if (inputType.type.startsWith('sh-wsh-')) {
            finalScriptSig = Script.encode([Script.encode([0, u.sha256(inputType.lastScript)])]);
        }
        else if (inputType.type.startsWith('sh-')) {
            finalScriptSig = Script.encode([...Script.decode(inputScript), inputType.lastScript]);
        }
        else if (inputType.type.startsWith('wsh-')) {
        }
        else if (inputType.txType !== 'segwit')
            finalScriptSig = inputScript;
        if (!finalScriptSig && !finalScriptWitness)
            throw new Error('Unknown error finalizing input');
        if (finalScriptSig)
            input.finalScriptSig = finalScriptSig;
        if (finalScriptWitness)
            input.finalScriptWitness = finalScriptWitness;
        this.cleanFinalInput(input);
    }
    finalize() {
        for (let i = 0; i < this.inputs.length; i++)
            this.finalizeIdx(i);
    }
    extract() {
        if (!this.isFinal)
            throw new Error('Transaction has unfinalized inputs');
        if (!this.outputs.length)
            throw new Error('Transaction has no outputs');
        if (this.fee < _0n)
            throw new Error('Outputs spends more than inputs amount');
        return this.toBytes(true, true);
    }
    combine(other) {
        if (!(other instanceof Transaction))
            throw new TypeError('"other" expected Transaction, got type=' + typeof other);
        const opts = this.opts;
        const PSBTVersion = Math.max(this.opts.PSBTVersion || 0, other.opts.PSBTVersion || 0);
        if (this.opts.version !== other.opts.version)
            throw new Error(`Transaction/combine: different version this=${this.opts.version} ` +
                `other=${other.opts.version}`);
        const thisV2 = this.isPSBTv2();
        const otherV2 = other.isPSBTv2();
        if (!thisV2 || !otherV2) {
            const thisLockTime = this.lockTime;
            const otherLockTime = other.lockTime;
            if (thisLockTime !== otherLockTime)
                throw new Error(`Transaction/combine: different lockTime this=${thisLockTime} other=${otherLockTime}`);
        }
        for (const k of ['inputs', 'outputs']) {
            if (this[k].length !== other[k].length) {
                throw new Error(`Transaction/combine: different ${k} length this=${this[k].length} other=${other[k].length}`);
            }
        }
        const unsignedTx = this.unsignedTx;
        if (!equalBytes(unsignedTx, other.unsignedTx))
            throw new Error(`Transaction/combine: different unsigned tx`);
        let txModifiable;
        if (thisV2 && otherV2) {
            const policy = (tx) => {
                if (tx.global.txModifiable !== undefined)
                    return cleanTxModifiable(tx.global.txModifiable, opts.unknown);
                return opts.allowMissingTxModifiable ? tx.modifiable(true, opts.unknown) : 0;
            };
            const a = policy(this);
            const b = policy(other);
            if ((a & ~0b111) !== (b & ~0b111))
                throw new Error('Transaction/combine: conflicting unknown txModifiable flags');
            txModifiable = (a & ~0b111) | (a & b & 0b011) | ((a | b) & 0b100);
            if (txModifiable === 0 &&
                this.global.txModifiable === undefined &&
                other.global.txModifiable === undefined &&
                !opts.allowMissingTxModifiable)
                txModifiable = undefined;
        }
        else if (thisV2)
            txModifiable = this.modifiable(opts.allowMissingTxModifiable, opts.unknown);
        else if (otherV2)
            txModifiable = other.modifiable(opts.allowMissingTxModifiable, opts.unknown);
        const thisGlobal = { ...this.global };
        const otherGlobal = { ...other.global };
        if (thisV2 !== otherV2) {
            if (!thisV2)
                delete thisGlobal.fallbackLocktime;
            if (!otherV2)
                delete otherGlobal.fallbackLocktime;
            if (!thisV2)
                delete thisGlobal.version;
            if (!otherV2)
                delete otherGlobal.version;
        }
        const fallbackLocktime = thisGlobal.fallbackLocktime !== undefined
            ? thisGlobal.fallbackLocktime
            : otherGlobal.fallbackLocktime;
        delete thisGlobal.txModifiable;
        delete otherGlobal.txModifiable;
        delete thisGlobal.fallbackLocktime;
        delete otherGlobal.fallbackLocktime;
        const global = psbt.combineKeyMap(psbt.PSBTGlobal, thisGlobal, otherGlobal, opts.unknown, opts.proprietary);
        if (fallbackLocktime !== undefined)
            global.fallbackLocktime = fallbackLocktime;
        if (PSBTVersion)
            global.version = PSBTVersion;
        if (txModifiable === undefined)
            delete global.txModifiable;
        else
            global.txModifiable = txModifiable;
        let hasOpaqueFinalizedV0 = false;
        const inputs = this.inputs.map((current, i) => {
            const currentFinal = this.inputStatus(i) === 'finalized';
            const otherFinal = other.inputStatus(i) === 'finalized';
            if ((!thisV2 && currentFinal) || (!otherV2 && otherFinal))
                hasOpaqueFinalizedV0 = true;
            if (currentFinal && otherFinal) {
                for (const k of ['finalScriptSig', 'finalScriptWitness']) {
                    const currentHas = !!this.inputs[i][k]?.length;
                    const otherHas = !!other.inputs[i][k]?.length;
                    if (currentHas !== otherHas)
                        throw new Error(`Transaction/combine: different finalized field=${k} input=${i}`);
                }
            }
            const combined = psbt.combineKeyMap(psbt.PSBTInput, current, other.inputs[i], opts.unknown, opts.proprietary);
            if (currentFinal || otherFinal)
                cleanFinalInput(combined, opts.unknown, opts.proprietary);
            return cloneDeep(normalizeInput(combined, undefined, undefined, opts.disableScriptCheck, opts.unknown, opts.proprietary));
        });
        if (hasOpaqueFinalizedV0 && global.txModifiable !== undefined)
            global.txModifiable &= ~0b011;
        const candidate = new Transaction({ ...opts, PSBTVersion });
        const outputs = this.outputs.map((current, i) => {
            const combined = psbt.combineKeyMap(psbt.PSBTOutput, current, other.outputs[i], opts.unknown, opts.proprietary);
            return cloneDeep(candidate.normalizeOutput(combined));
        });
        candidate.global = global;
        candidate.inputs = inputs;
        candidate.outputs = outputs;
        if ((!thisV2 || !otherV2) && candidate.isPSBTv2())
            candidate.global.txModifiable = candidate.txModifiable;
        if (!equalBytes(candidate.unsignedTx, unsignedTx))
            throw new Error('Transaction/combine: combined unsigned tx differs');
        this.global = candidate.global;
        this.inputs = candidate.inputs;
        this.outputs = candidate.outputs;
        return this;
    }
    clone() {
        return Transaction.fromPSBT(this.toPSBT(), this.opts);
    }
}
export function PSBTCombine(psbts, opts = {}) {
    if (!psbts || !Array.isArray(psbts) || !psbts.length)
        throw new Error('PSBTCombine: wrong PSBT list');
    const combineOpts = opts;
    const tx = Transaction.fromPSBT(psbts[0], combineOpts);
    for (let i = 1; i < psbts.length; i++)
        tx.combine(Transaction.fromPSBT(psbts[i], tx.opts));
    return tx.toPSBT(combineOpts.PSBTVersion);
}
const HARDENED_OFFSET = 0x80000000;
export function bip32Path(path) {
    const out = [];
    if (!/^[mM]'?/.test(path))
        throw new Error('Path must start with "m" or "M"');
    if (/^[mM]'?$/.test(path))
        return out;
    const parts = path.replace(/^[mM]'?\//, '').split('/');
    if (parts.length > 255)
        throw new Error('Path depth exceeds 255');
    for (const c of parts) {
        const m = /^(\d+)('?)$/.exec(c);
        if (!m || m.length !== 3)
            throw new Error(`Invalid child index: ${c}`);
        let idx = +m[1];
        if (!Number.isSafeInteger(idx) || idx >= HARDENED_OFFSET)
            throw new Error('Invalid index');
        if (m[2] === "'")
            idx += HARDENED_OFFSET;
        out.push(idx);
    }
    return out;
}
