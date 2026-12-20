import { hex } from './b_bs_index.js';
import * as P from './b_mp_index.js';
import { Address, OutScript, _WitnessOutScript, checkScript, tapLeafHash, } from "./b_sc_payment.js";
import * as psbt from "./b_sc_psbt.js";
import { CompactSizeLen, RawWitness, Script } from "./b_sc_script.js";
import { SignatureHash, Transaction, getInputType, getPrevOut, inputBeforeSign, normalizeInput, toVsize, } from "./b_sc_transaction.js";
import { abigint, aarray, astring, NETWORK, PubT, compareBytes, equalBytes, isBytes, sha256, taprootNumsKey, taprootTweakPubkey, validatePubkey, validateObject, } from "./b_sc_utils.js";
const encodeTapBlock = (item) => psbt.TaprootControlBlock.encode(item);
const _0n =   BigInt(0), _3n =   BigInt(3);
const varLen = (dataLen) => CompactSizeLen.encode(dataLen).length + dataLen;
const tapLeafWitness = (leaf, sigSize, customScripts, pubkeys, unknownError = 'Finalize: Unknown tapLeafScript') => {
    const [cb, _script] = leaf;
    const _customScripts = customScripts;
    const script = _script.slice(0, -1);
    const ver = _script[_script.length - 1];
    const outs = OutScript.decode(script);
    const available = (pubkey) => !pubkeys || pubkeys.has(hex.encode(pubkey));
    const empty = () => new Uint8Array(sigSize);
    let signatures = [];
    if (outs.type === 'tr_ms') {
        let added = 0;
        for (const pubkey of outs.pubkeys) {
            if (added === outs.m || !available(pubkey))
                signatures.push(P.EMPTY);
            else {
                signatures.push(empty());
                added++;
            }
        }
        if (added !== outs.m)
            return;
    }
    else if (outs.type === 'tr_ns') {
        for (const pubkey of outs.pubkeys) {
            if (!available(pubkey))
                return;
            signatures.push(empty());
        }
    }
    else {
        if (!_customScripts)
            throw new Error(unknownError);
        const leafHash = tapLeafHash(script, ver);
        const scriptDecoded = Script.decode(script);
        const scriptPubkeys = scriptDecoded.filter((i) => {
            if (!isBytes(i))
                return false;
            try {
                validatePubkey(i, PubT.schnorr);
                return true;
            }
            catch (e) {
                return false;
            }
        });
        const availablePubkeys = scriptPubkeys.filter(available);
        if (pubkeys && scriptPubkeys.length && !availablePubkeys.length)
            return;
        let recognized = false;
        for (const c of _customScripts) {
            if (!c.finalizeTaproot)
                continue;
            const csEncoded = c.encode(scriptDecoded);
            if (csEncoded === undefined)
                continue;
            recognized = true;
            const finalized = c.finalizeTaproot(script, csEncoded, availablePubkeys.map((pubKey) => [{ pubKey, leafHash }, empty()]));
            if (finalized)
                return finalized.concat(encodeTapBlock(cb));
        }
        if (recognized && pubkeys)
            return;
        throw new Error(unknownError);
    }
    return signatures.reverse().concat([script, encodeTapBlock(cb)]);
};
function iterLeafs(tapLeafScript, sigSize, customScripts) {
    const _tapLeafScript = tapLeafScript;
    const _customScripts = customScripts;
    if (!_tapLeafScript || !_tapLeafScript.length)
        throw new Error('no leafs');
    const leafs = _tapLeafScript
        .slice()
        .sort((a, b) => encodeTapBlock(a[0]).length - encodeTapBlock(b[0]).length);
    let smallest;
    let smallestSize = Number.POSITIVE_INFINITY;
    for (const leaf of leafs) {
        const witness = tapLeafWitness(leaf, sigSize, _customScripts);
        if (!witness)
            continue;
        const size = RawWitness.encode(witness).length;
        if (size >= smallestSize)
            continue;
        smallest = witness;
        smallestSize = size;
    }
    if (!smallest)
        throw new Error('there was no witness');
    return smallest;
}
export function filterTaproot(inputs, pubkeys) {
    aarray(inputs, 'inputs');
    aarray(pubkeys, 'pubkeys');
    const _inputs = inputs;
    const _pubkeys = pubkeys;
    const keys = new Set();
    for (const pubkey of _pubkeys)
        keys.add(hex.encode(validatePubkey(pubkey, PubT.schnorr)));
    const res = [];
    for (const input of _inputs) {
        const filtered = { ...input };
        const prevScript = _WitnessOutScript.decode(getPrevOut(filtered).script);
        if (prevScript.type !== 'tr') {
            res.push(filtered);
            continue;
        }
        if (filtered.tapInternalKey) {
            const hasRoot = filtered.tapMerkleRoot !== undefined ||
                equalBytes(taprootTweakPubkey(filtered.tapInternalKey, P.EMPTY)[0], prevScript.pubkey);
            if (!hasRoot ||
                equalBytes(filtered.tapInternalKey, taprootNumsKey()) ||
                (!keys.has(hex.encode(filtered.tapInternalKey)) && !keys.has(hex.encode(prevScript.pubkey))))
                delete filtered.tapInternalKey;
        }
        if (filtered.tapLeafScript) {
            const sigSize = filtered.sighashType !== undefined && filtered.sighashType !== SignatureHash.DEFAULT
                ? 65
                : 64;
            const leafs = filtered.tapLeafScript.filter((leaf) => tapLeafWitness(leaf, sigSize, undefined, keys, 'filterTaproot: unknown Taproot leaf'));
            if (leafs.length)
                filtered.tapLeafScript = leafs;
            else
                delete filtered.tapLeafScript;
        }
        if (filtered.tapInternalKey || filtered.tapLeafScript)
            res.push(filtered);
    }
    return res;
}
function estimateInput(inputType, input, opts) {
    const _input = input;
    const _opts = opts;
    let script = P.EMPTY;
    let witness;
    if (inputType.txType === 'taproot') {
        const SCHNORR_SIG_SIZE = inputType.sighash !== SignatureHash.DEFAULT ? 65 : 64;
        if (_input.tapInternalKey && !equalBytes(_input.tapInternalKey, taprootNumsKey())) {
            witness = [new Uint8Array(SCHNORR_SIG_SIZE)];
        }
        else if (_input.tapLeafScript) {
            witness = iterLeafs(_input.tapLeafScript, SCHNORR_SIG_SIZE, _opts.customScripts);
        }
        else
            throw new Error('estimateInput/taproot: unknown input');
    }
    else {
        const empty = () => new Uint8Array(72);
        const emptyPub = () => new Uint8Array(33);
        let inputScript = P.EMPTY;
        let inputWitness = [];
        const ltype = inputType.last.type;
        if (ltype === 'ms') {
            const m = inputType.last.m;
            const sig = [0];
            for (let i = 0; i < m; i++)
                sig.push(empty());
            inputScript = Script.encode(sig);
        }
        else if (ltype === 'pk') {
            inputScript = Script.encode([empty()]);
        }
        else if (ltype === 'pkh') {
            inputScript = Script.encode([empty(), emptyPub()]);
        }
        else if (ltype === 'wpkh') {
            inputScript = P.EMPTY;
            inputWitness = [empty(), emptyPub()];
        }
        else if (ltype === 'unknown' && !_opts.allowUnknownInputs)
            throw new Error('Unknown inputs are not allowed');
        if (inputType.type.includes('wsh-')) {
            if (inputScript.length && inputType.lastScript.length) {
                inputWitness = Script.decode(inputScript).map((i) => {
                    if (i === 0)
                        return P.EMPTY;
                    if (isBytes(i))
                        return i;
                    throw new Error(`Wrong witness op=${i}`);
                });
            }
            inputWitness = inputWitness.concat(inputType.lastScript);
        }
        if (inputType.txType === 'segwit')
            witness = inputWitness;
        if (inputType.type.startsWith('sh-wsh-')) {
            script = Script.encode([Script.encode([0, new Uint8Array(sha256.outputLen)])]);
        }
        else if (inputType.type.startsWith('sh-')) {
            script = Script.encode([...Script.decode(inputScript), inputType.lastScript]);
        }
        else if (inputType.type.startsWith('wsh-')) {
        }
        else if (inputType.txType !== 'segwit')
            script = inputScript;
    }
    let weight = 160 + 4 * varLen(script.length);
    let hasWitnesses = false;
    if (witness) {
        weight += CompactSizeLen.encode(witness.length).length;
        for (const w of witness)
            weight += varLen(w.length);
        hasWitnesses = true;
    }
    return { weight, hasWitnesses };
}
export const _cmpBig = (a, b) => {
    const n = a - b;
    if (n < _0n)
        return -1;
    else if (n > _0n)
        return 1;
    return 0;
};
function getScript(o, opts = {}, network = NETWORK) {
    validateObject(o, {}, {}, 'output');
    const _o = o;
    const _opts = opts;
    let script;
    if ('script' in _o && isBytes(_o.script)) {
        script = _o.script;
    }
    if ('address' in _o) {
        astring(_o.address, 'output.address');
        script = OutScript.encode(Address(network).decode(_o.address));
    }
    if (!script)
        throw new Error('Estimator: wrong output script');
    abigint(_o.amount, 'output.amount');
    if (script && !_opts.allowUnknownOutputs && _WitnessOutScript.decode(script).type === 'unknown') {
        throw new Error('Estimator: unknown output script type, there is a chance that input is unspendable. Pass allowUnknownOutputs=true, if you sure');
    }
    if (!_opts.disableScriptCheck)
        checkScript(script);
    return script;
}
export class _Estimator {
    baseWeight;
    changeWeight;
    amount;
    requiredIndices = [];
    normalizedInputs;
    dust;
    outputs;
    opts;
    constructor(inputs, outputs, opts) {
        opts = new Transaction(opts).opts;
        this.outputs = outputs;
        this.opts = opts;
        abigint(opts.feePerByte, 'opts.feePerByte');
        const inputsDust = 32 + 4 + 1 + 107 + 4;
        const outputDust = 34;
        const dustBytes = opts.dust === undefined ? BigInt(inputsDust + outputDust) : opts.dust;
        abigint(dustBytes, 'opts.dust');
        const dustFee = opts.dustRelayFeeRate === undefined ? _3n : opts.dustRelayFeeRate;
        abigint(dustFee, 'opts.dustRelayFeeRate');
        this.dust = dustBytes * dustFee;
        if (opts.requiredInputs !== undefined && !Array.isArray(opts.requiredInputs))
            throw new Error(`Estimator: wrong required inputs=${opts.requiredInputs}`);
        const network = opts.network || NETWORK;
        let amount = _0n;
        let baseWeight = 32;
        for (const o of outputs) {
            const script = getScript(o, opts, opts.network);
            baseWeight += 32 + 4 * varLen(script.length);
            amount += o.amount;
        }
        astring(opts.changeAddress, 'opts.changeAddress');
        let changeWeight = baseWeight +
            32 +
            4 *
                varLen(OutScript.encode(Address(network).decode(opts.changeAddress)).length);
        baseWeight += 4 * CompactSizeLen.encode(outputs.length).length;
        changeWeight += 4 * CompactSizeLen.encode(outputs.length + 1).length;
        this.baseWeight = baseWeight;
        this.changeWeight = changeWeight;
        this.amount = amount;
        const allInputs = Array.from(inputs);
        if (opts.requiredInputs) {
            for (let i = 0; i < opts.requiredInputs.length; i++)
                this.requiredIndices.push(allInputs.push(opts.requiredInputs[i]) - 1);
        }
        const inputKeys = new Set();
        this.normalizedInputs = allInputs.map((i) => {
            const normalized = normalizeInput(i, undefined, undefined, opts.disableScriptCheck, opts.unknown, opts.proprietary);
            inputBeforeSign(normalized);
            const key = `${hex.encode(normalized.txid)}:${normalized.index}`;
            if (!opts.allowSameUtxo && inputKeys.has(key))
                throw new Error(`Estimator: same input passed multiple times: ${key}`);
            inputKeys.add(key);
            const inputType = getInputType(normalized, opts.allowLegacyWitnessUtxo);
            const prev = getPrevOut(normalized);
            const estimate = estimateInput(inputType, normalized, this.opts);
            const value = prev.amount - opts.feePerByte * BigInt(toVsize(estimate.weight));
            return { inputType, normalized, amount: prev.amount, value, estimate };
        });
    }
    checkInputIdx(idx) {
        if (!Number.isSafeInteger(idx) || 0 > idx || idx >= this.normalizedInputs.length)
            throw new Error(`Wrong input index=${idx}`);
        return idx;
    }
    sortIndices(indices) {
        return indices.slice().sort((a, b) => {
            const ai = this.normalizedInputs[this.checkInputIdx(a)];
            const bi = this.normalizedInputs[this.checkInputIdx(b)];
            const out = compareBytes(ai.normalized.txid, bi.normalized.txid);
            if (out !== 0)
                return out;
            return ai.normalized.index - bi.normalized.index;
        });
    }
    sortOutputs(outputs) {
        const scripts = outputs.map((o) => getScript(o, this.opts, this.opts.network));
        const indices = outputs.map((_, j) => j);
        return indices.sort((a, b) => {
            const aa = outputs[a].amount;
            const ba = outputs[b].amount;
            const out = _cmpBig(aa, ba);
            if (out !== 0)
                return out;
            return compareBytes(scripts[a], scripts[b]);
        });
    }
    getSatoshi(weight) {
        return this.opts.feePerByte * BigInt(toVsize(weight));
    }
    get biggest() {
        return this.normalizedInputs
            .map((_i, j) => j)
            .sort((a, b) => _cmpBig(this.normalizedInputs[b].value, this.normalizedInputs[a].value));
    }
    get smallest() {
        return this.biggest.reverse();
    }
    get oldest() {
        return this.normalizedInputs.map((_i, j) => j);
    }
    get newest() {
        return this.oldest.reverse();
    }
    accumulate(indices, exact = false, skipNegative = true, all = false) {
        let weight = this.opts.alwaysChange ? this.changeWeight : this.baseWeight;
        let hasWitnesses = false;
        let num = 0;
        let inputsAmount = _0n;
        const targetAmount = this.amount;
        const res = new Set();
        let fee;
        const getTotal = (newWeight, newNum) => {
            const totalWeight = newWeight + 4 * CompactSizeLen.encode(newNum).length;
            return { totalWeight, fee: this.getSatoshi(totalWeight) };
        };
        for (const idx of this.requiredIndices) {
            this.checkInputIdx(idx);
            if (res.has(idx))
                throw new Error('required input encountered multiple times');
            const { estimate, amount } = this.normalizedInputs[idx];
            let newWeight = weight + estimate.weight;
            if (!hasWitnesses && estimate.hasWitnesses)
                newWeight += 2;
            const newNum = num + 1;
            const total = getTotal(newWeight, newNum);
            fee = total.fee;
            weight = newWeight;
            if (estimate.hasWitnesses)
                hasWitnesses = true;
            num = newNum;
            inputsAmount += amount;
            res.add(idx);
            if (!all && targetAmount + fee <= inputsAmount && num >= this.requiredIndices.length)
                return { indices: Array.from(res), fee, weight: total.totalWeight, total: inputsAmount };
        }
        for (const idx of indices) {
            this.checkInputIdx(idx);
            if (res.has(idx))
                continue;
            const { estimate, amount, value } = this.normalizedInputs[idx];
            let newWeight = weight + estimate.weight;
            if (!hasWitnesses && estimate.hasWitnesses)
                newWeight += 2;
            const newNum = num + 1;
            const total = getTotal(newWeight, newNum);
            fee = total.fee;
            if (exact && amount + inputsAmount > targetAmount + fee + this.dust)
                continue;
            if (skipNegative && value <= _0n)
                continue;
            weight = newWeight;
            if (estimate.hasWitnesses)
                hasWitnesses = true;
            num = newNum;
            inputsAmount += amount;
            res.add(idx);
            if (!all && targetAmount + fee <= inputsAmount)
                return { indices: Array.from(res), fee, weight: total.totalWeight, total: inputsAmount };
        }
        if (all) {
            const total = getTotal(weight, num);
            if (targetAmount + total.fee > inputsAmount)
                return undefined;
            return {
                indices: Array.from(res),
                fee: total.fee,
                weight: total.totalWeight,
                total: inputsAmount,
            };
        }
        return undefined;
    }
    default() {
        const { biggest } = this;
        const exact = this.accumulate(biggest, true, false);
        if (exact)
            return exact;
        return this.accumulate(biggest);
    }
    select(strategy) {
        if (strategy === 'all') {
            return this.accumulate(this.normalizedInputs.map((_, j) => j), false, true, true);
        }
        if (strategy === 'default')
            return this.default();
        const data = {
            Oldest: () => this.oldest,
            Newest: () => this.newest,
            Smallest: () => this.smallest,
            Biggest: () => this.biggest,
        };
        if (strategy.startsWith('exact')) {
            const parts = strategy.split('/');
            if (parts.length !== 2)
                throw new Error(`Estimator.select: wrong strategy=${strategy}`);
            const [exactStrategy, left] = parts;
            const exactData = exactStrategy.slice(5);
            if (!data[exactData])
                throw new Error(`Estimator.select: wrong strategy=${strategy}`);
            if (!left.startsWith('accum'))
                throw new Error(`Estimator.select: wrong strategy=${strategy}`);
            strategy = left;
            const exact = this.accumulate(data[exactData](), true, true);
            if (exact)
                return exact;
        }
        if (strategy.startsWith('accum')) {
            const accumData = strategy.slice(5);
            if (!data[accumData])
                throw new Error(`Estimator.select: wrong strategy=${strategy}`);
            return this.accumulate(data[accumData]());
        }
        throw new Error(`Estimator.select: wrong strategy=${strategy}`);
    }
    result(strategy) {
        const s = this.select(strategy);
        if (!s)
            return;
        const { indices, weight, total } = s;
        let needChange = this.opts.alwaysChange;
        const changeWeight = this.opts.alwaysChange
            ? weight
            : weight + (this.changeWeight - this.baseWeight);
        const changeFee = this.getSatoshi(changeWeight);
        let fee = s.fee;
        const change = total - this.amount - changeFee;
        if (change > this.dust)
            needChange = true;
        else if (!needChange)
            fee = total - this.amount;
        let inputs = indices;
        let outputs = Array.from(this.outputs);
        if (needChange) {
            fee = changeFee;
            if (change < _0n)
                throw new Error(`Estimator.result: negative change=${change}`);
            outputs.push({ address: this.opts.changeAddress, amount: change });
        }
        if (this.opts.bip69) {
            inputs = this.sortIndices(inputs);
            outputs = this.sortOutputs(outputs).map((i) => outputs[i]);
        }
        const res = {
            inputs: inputs.map((i) => this.normalizedInputs[i].normalized),
            outputs,
            fee,
            weight: needChange ? changeWeight : s.weight,
            change: !!needChange,
        };
        let tx;
        if (this.opts.createTx) {
            const { inputs, outputs } = res;
            tx = new Transaction(this.opts);
            for (const i of inputs)
                tx.addInput(i);
            for (const o of outputs)
                tx.addOutput({ ...o, script: getScript(o, this.opts, this.opts.network) });
        }
        return Object.assign(res, { tx });
    }
}
export function selectUTXO(inputs, outputs, strategy, opts) {
    aarray(inputs, 'inputs');
    aarray(outputs, 'outputs');
    validateObject(opts, {}, {}, 'opts');
    astring(strategy, 'strategy');
    const _opts = { createTx: true, bip69: true, ...opts };
    let candidates = inputs;
    if (_opts.filterTaproot !== undefined) {
        candidates = filterTaproot(candidates, _opts.filterTaproot);
        if (_opts.requiredInputs) {
            const requiredInputs = filterTaproot(_opts.requiredInputs, _opts.filterTaproot);
            if (requiredInputs.length !== _opts.requiredInputs.length)
                throw new Error('filterTaproot: required input has no available Taproot path');
            _opts.requiredInputs = requiredInputs;
        }
    }
    const est = new _Estimator(candidates, outputs, _opts);
    return est.result(strategy);
}
