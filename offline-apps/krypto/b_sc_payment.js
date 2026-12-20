import { bech32, bech32m, createBase58check, hex } from './b_bs_index.js';
import { anumber } from './b_nh_utils.js';
import { abytes } from './b_nc_utils.js';
import * as P from './b_mp_index.js';
import { TaprootControlBlock } from "./b_sc_psbt.js";
import { MAX_SCRIPT_BYTE_LENGTH, OpToNum, Script, VarBytes } from "./b_sc_script.js";
import * as u from "./b_sc_utils.js";
import { NETWORK } from "./b_sc_utils.js";
const P2A_PROGRAM =   Uint8Array.from([0x4e, 0x73]);
const OutP2A = {
    encode(from) {
        if (from.length !== 2 ||
            from[0] !== 1 ||
            !u.isBytes(from[1]) ||
            !u.equalBytes(from[1], P2A_PROGRAM))
            return;
        return { type: 'p2a', script: Script.encode(from) };
    },
    decode: (to) => {
        if (to.type !== 'p2a')
            return;
        return [1, Uint8Array.from(P2A_PROGRAM)];
    },
};
function isValidPubkey(pub, type) {
    try {
        u.validatePubkey(pub, type);
        return true;
    }
    catch (e) {
        return false;
    }
}
const OutPK = {
    encode(from) {
        if (from.length !== 2 ||
            !u.isBytes(from[0]) ||
            !isValidPubkey(from[0], u.PubT.ecdsa) ||
            from[1] !== 'CHECKSIG')
            return;
        return { type: 'pk', pubkey: from[0] };
    },
    decode: (to) => {
        if (to.type !== 'pk')
            return;
        return [to.pubkey, 'CHECKSIG'];
    },
};
const OutPKH = {
    encode(from) {
        if (from.length !== 5 || from[0] !== 'DUP' || from[1] !== 'HASH160' || !u.isBytes(from[2]))
            return;
        if (from[2].length !== 20)
            return;
        if (from[3] !== 'EQUALVERIFY' || from[4] !== 'CHECKSIG')
            return;
        return { type: 'pkh', hash: from[2] };
    },
    decode: (to) => (to.type === 'pkh'
        ? ['DUP', 'HASH160', to.hash, 'EQUALVERIFY', 'CHECKSIG']
        : undefined),
};
const OutSH = {
    encode(from) {
        if (from.length !== 3 || from[0] !== 'HASH160' || !u.isBytes(from[1]) || from[2] !== 'EQUAL')
            return;
        if (from[1].length !== 20)
            return;
        return { type: 'sh', hash: from[1] };
    },
    decode: (to) => (to.type === 'sh' ? ['HASH160', to.hash, 'EQUAL'] : undefined),
};
const OutWSH = {
    encode(from) {
        if (from.length !== 2 || from[0] !== 0 || !u.isBytes(from[1]))
            return;
        if (from[1].length !== 32)
            return;
        return { type: 'wsh', hash: from[1] };
    },
    decode: (to) => (to.type === 'wsh' ? [0, to.hash] : undefined),
};
const OutWPKH = {
    encode(from) {
        if (from.length !== 2 || from[0] !== 0 || !u.isBytes(from[1]))
            return;
        if (from[1].length !== 20)
            return;
        return { type: 'wpkh', hash: from[1] };
    },
    decode: (to) => (to.type === 'wpkh' ? [0, to.hash] : undefined),
};
const OutMS = {
    encode(from) {
        const last = from.length - 1;
        if (from[last] !== 'CHECKMULTISIG')
            return;
        const m = from[0];
        const n = from[last - 1];
        if (typeof m !== 'number' || typeof n !== 'number')
            return;
        const pubkeys = from.slice(1, -2);
        if (n !== pubkeys.length)
            return;
        for (const pub of pubkeys)
            if (!u.isBytes(pub) || !isValidPubkey(pub, u.PubT.ecdsa))
                return;
        if (!Number.isSafeInteger(m) || m < 1 || m > n)
            return;
        return { type: 'ms', m, pubkeys: pubkeys };
    },
    decode: (to) => 
    (to.type === 'ms'
        ? [to.m, ...to.pubkeys, to.pubkeys.length, 'CHECKMULTISIG']
        : undefined),
};
const OutTR = {
    encode(from) {
        if (from.length !== 2 || from[0] !== 1 || !u.isBytes(from[1]) || from[1].length !== 32)
            return;
        if (!isValidPubkey(from[1], u.PubT.schnorr))
            return;
        return { type: 'tr', pubkey: from[1] };
    },
    decode: (to) => (to.type === 'tr' ? [1, to.pubkey] : undefined),
};
const OutTRNS = {
    encode(from) {
        const last = from.length - 1;
        if (from[last] !== 'CHECKSIG')
            return;
        const pubkeys = [];
        for (let i = 0; i < last; i++) {
            const elm = from[i];
            if (i & 1) {
                if (elm !== 'CHECKSIGVERIFY' || i === last - 1)
                    return;
                continue;
            }
            if (!u.isBytes(elm) || !isValidPubkey(elm, u.PubT.schnorr))
                return;
            pubkeys.push(elm);
        }
        if (!pubkeys.length || pubkeys.length > 999)
            return;
        return { type: 'tr_ns', pubkeys };
    },
    decode: (to) => {
        if (to.type !== 'tr_ns')
            return;
        const out = [];
        for (let i = 0; i < to.pubkeys.length - 1; i++)
            out.push(to.pubkeys[i], 'CHECKSIGVERIFY');
        out.push(to.pubkeys[to.pubkeys.length - 1], 'CHECKSIG');
        return out;
    },
};
const OutTRMS = {
    encode(from) {
        const last = from.length - 1;
        if (from[last] !== 'NUMEQUAL' || from[1] !== 'CHECKSIG')
            return;
        const pubkeys = [];
        const m = OpToNum(from[last - 1]);
        if (typeof m !== 'number')
            return;
        for (let i = 0; i < last - 1; i++) {
            const elm = from[i];
            if (i & 1) {
                if (elm !== (i === 1 ? 'CHECKSIG' : 'CHECKSIGADD'))
                    return;
                continue;
            }
            if (!u.isBytes(elm) || !isValidPubkey(elm, u.PubT.schnorr))
                return;
            pubkeys.push(elm);
        }
        if (!Number.isSafeInteger(m) || m < 1 || m > pubkeys.length || pubkeys.length > 999)
            return;
        return { type: 'tr_ms', pubkeys, m };
    },
    decode: (to) => {
        if (to.type !== 'tr_ms')
            return;
        const out = [to.pubkeys[0], 'CHECKSIG'];
        for (let i = 1; i < to.pubkeys.length; i++)
            out.push(to.pubkeys[i], 'CHECKSIGADD');
        out.push(to.m, 'NUMEQUAL');
        return out;
    },
};
const OutUnknown = {
    encode(from) {
        return { type: 'unknown', script: Script.encode(from) };
    },
    decode: (to) => 
    (to.type === 'unknown' ? Script.decode(to.script) : undefined),
};
const OutScripts =   (() => [
    OutP2A,
    OutPK,
    OutPKH,
    OutSH,
    OutWSH,
    OutWPKH,
    OutMS,
    OutTR,
    OutTRNS,
    OutTRMS,
    OutUnknown,
])();
const _OutScript =   (() => P.apply(Script, P.coders.match(OutScripts)))();
export const OutScript =   (() => Object.freeze(P.validate(_OutScript, (i) => {
    if (i.type === 'pk' && !isValidPubkey(i.pubkey, u.PubT.ecdsa))
        throw new Error('OutScript/pk: wrong key');
    if ((i.type === 'pkh' || i.type === 'sh' || i.type === 'wpkh') &&
        (!u.isBytes(i.hash) || i.hash.length !== 20))
        throw new Error(`OutScript/${i.type}: wrong hash`);
    if (i.type === 'wsh' && (!u.isBytes(i.hash) || i.hash.length !== 32))
        throw new Error(`OutScript/wsh: wrong hash`);
    if (i.type === 'tr' && (!u.isBytes(i.pubkey) || !isValidPubkey(i.pubkey, u.PubT.schnorr)))
        throw new Error('OutScript/tr: wrong taproot public key');
    if (i.type === 'ms' || i.type === 'tr_ns' || i.type === 'tr_ms')
        if (!Array.isArray(i.pubkeys))
            throw new Error('OutScript/multisig: wrong pubkeys array');
    if (i.type === 'ms') {
        const n = i.pubkeys.length;
        for (const p of i.pubkeys)
            if (!isValidPubkey(p, u.PubT.ecdsa))
                throw new Error('OutScript/multisig: wrong pubkey');
        anumber(i.m, 'm');
        if (i.m <= 0 || n > 16 || i.m > n)
            throw new Error('OutScript/multisig: invalid params');
    }
    if (i.type === 'tr_ns' || i.type === 'tr_ms') {
        const n = i.pubkeys.length;
        if (n > 999)
            throw new Error(`OutScript/${i.type}: invalid params`);
        for (const p of i.pubkeys)
            if (!isValidPubkey(p, u.PubT.schnorr))
                throw new Error(`OutScript/${i.type}: wrong pubkey`);
    }
    if (i.type === 'tr_ms') {
        const n = i.pubkeys.length;
        anumber(i.m, 'm');
        if (i.m <= 0 || i.m > n)
            throw new Error('OutScript/tr_ms: invalid params');
    }
    return i;
})))();
export const _WitnessOutScript =   (() => Object.freeze(P.wrap({
    encodeStream: (w, value) => OutScript.encodeStream(w, value),
    decodeStream: (r) => {
        const raw = r.bytes(r.leftBytes);
        const out = OutScript.decode(raw);
        if (out &&
            (out.type === 'p2a' || out.type === 'wpkh' || out.type === 'wsh' || out.type === 'tr') &&
            !u.equalBytes(raw, OutScript.encode(out)))
            throw new Error('OutScript: non-canonical witness program');
        return out;
    },
})))();
function checkWSH(s, witnessScript) {
    if (!u.equalBytes(s.hash, u.sha256(witnessScript)))
        throw new Error('checkScript: wsh wrong witnessScript hash');
    const w = OutScript.decode(witnessScript);
    if (w.type === 'tr' || w.type === 'tr_ns' || w.type === 'tr_ms')
        throw new Error(`checkScript: P2${w.type} cannot be wrapped in P2SH`);
    if (w.type === 'wpkh' || w.type === 'wsh' || w.type === 'sh')
        throw new Error(`checkScript: P2${w.type} cannot be wrapped in P2WSH`);
}
export function checkScript(script, redeemScript, witnessScript) {
    let hasWsh = false;
    let r = undefined;
    if (script) {
        const s = _WitnessOutScript.decode(script);
        if (s.type === 'tr_ns' || s.type === 'tr_ms' || s.type === 'ms' || s.type == 'pk')
            throw new Error(`checkScript: non-wrapped ${s.type}`);
        if (redeemScript) {
            if (s.type !== 'sh')
                throw new Error('checkScript: redeemScript without P2SH');
            if (!u.equalBytes(s.hash, u.hash160(redeemScript)))
                throw new Error('checkScript: sh wrong redeemScript hash');
            r = _WitnessOutScript.decode(redeemScript);
            if (r?.type === 'tr' || r?.type === 'tr_ns' || r?.type === 'tr_ms')
                throw new Error(`checkScript: P2${r.type} cannot be wrapped in P2SH`);
            if (r?.type === 'sh')
                throw new Error('checkScript: P2SH cannot be wrapped in P2SH');
        }
        if (s.type === 'wsh') {
            hasWsh = true;
            if (witnessScript)
                checkWSH(s, witnessScript);
        }
    }
    if (redeemScript) {
        if (r === undefined)
            r = _WitnessOutScript.decode(redeemScript);
        if (r?.type === 'wsh') {
            hasWsh = true;
            if (witnessScript)
                checkWSH(r, witnessScript);
        }
    }
    if (witnessScript && !hasWsh)
        throw new Error('checkScript: witnessScript without P2WSH');
}
function uniqPubkey(pubkeys, type) {
    const map = {};
    for (const pub of pubkeys) {
        u.validatePubkey(pub, type);
        let normalized = pub;
        if (type === u.PubT.ecdsa && pub.length === 65) {
            normalized = new Uint8Array(33);
            normalized[0] = 2 | (pub[64] & 1);
            normalized.set(pub.subarray(1, 33), 1);
        }
        const key = hex.encode(normalized);
        if (map[key])
            throw new Error(`Multisig: non-uniq pubkey: ${pubkeys.map(hex.encode)}`);
        map[key] = true;
    }
}
export const p2pk = (pubkey, _network = NETWORK) => {
    if (!isValidPubkey(pubkey, u.PubT.ecdsa))
        throw new Error('P2PK: invalid publicKey');
    return {
        type: 'pk',
        script: OutScript.encode({ type: 'pk', pubkey }),
    };
};
export const p2pkh = (publicKey, network = NETWORK) => {
    if (!isValidPubkey(publicKey, u.PubT.ecdsa))
        throw new Error('P2PKH: invalid publicKey');
    const hash = u.hash160(publicKey);
    return {
        type: 'pkh',
        script: OutScript.encode({ type: 'pkh', hash }),
        address: Address(network).encode({ type: 'pkh', hash }),
        hash,
    };
};
const checkCanonicalScript = (script, name, allowNonCanonicalScript) => {
    if (allowNonCanonicalScript)
        return;
    const decoded = Script.decode(script);
    const nonMinimalNumber = decoded.some((op) => u.isBytes(op) && op.length === 1 && ((1 <= op[0] && op[0] <= 16) || op[0] === 0x81));
    if (nonMinimalNumber || !u.equalBytes(script, Script.encode(decoded))) {
        const wrapper = name === 'redeemScript' ? 'P2SH' : 'P2WSH';
        throw new Error(`${wrapper}: non-canonical ${name}`);
    }
};
export const p2sh = (child, network = NETWORK, allowNonCanonicalScript = false) => {
    u.validateObject(child, {}, {}, 'child');
    const c = child;
    const cs = c.script;
    if (!u.isBytes(cs))
        throw new Error(`Wrong script: ${typeof c.script}, expected Uint8Array`);
    if (cs.length > MAX_SCRIPT_BYTE_LENGTH)
        throw new Error(`P2SH: redeemScript exceeds ${MAX_SCRIPT_BYTE_LENGTH}-byte push limit: len=${cs.length}`);
    checkCanonicalScript(cs, 'redeemScript', allowNonCanonicalScript);
    const hash = u.hash160(cs);
    const out = { type: 'sh', hash };
    const script = OutScript.encode(out);
    const address = Address(network).encode(out);
    checkScript(script, cs, c.witnessScript);
    if (c.witnessScript) {
        return {
            type: 'sh',
            redeemScript: cs,
            script,
            address,
            hash,
            witnessScript: c.witnessScript,
        };
    }
    else {
        return {
            type: 'sh',
            redeemScript: cs,
            script,
            address,
            hash,
        };
    }
};
export const p2wsh = (child, network = NETWORK, allowNonCanonicalScript = false) => {
    u.validateObject(child, {}, {}, 'child');
    const cs = child.script;
    if (!u.isBytes(cs))
        throw new Error(`Wrong script: ${typeof cs}, expected Uint8Array`);
    if (cs.length > 10000)
        throw new Error('P2WSH: witnessScript exceeds 10,000 bytes');
    checkCanonicalScript(cs, 'witnessScript', allowNonCanonicalScript);
    const hash = u.sha256(cs);
    const script = OutScript.encode({ type: 'wsh', hash });
    checkScript(script, undefined, cs);
    return {
        type: 'wsh',
        witnessScript: cs,
        script,
        address: Address(network).encode({ type: 'wsh', hash }),
        hash,
    };
};
export const p2wpkh = (publicKey, network = NETWORK) => {
    if (!isValidPubkey(publicKey, u.PubT.ecdsa))
        throw new Error('P2WPKH: invalid publicKey');
    if (publicKey.length === 65)
        throw new Error('P2WPKH: uncompressed public key');
    const hash = u.hash160(publicKey);
    return {
        type: 'wpkh',
        script: OutScript.encode({ type: 'wpkh', hash }),
        address: Address(network).encode({ type: 'wpkh', hash }),
        hash,
    };
};
export const p2ms = (m, pubkeys, allowSamePubkeys = false) => {
    if (!allowSamePubkeys)
        uniqPubkey(pubkeys, u.PubT.ecdsa);
    return {
        type: 'ms',
        script: OutScript.encode({ type: 'ms', pubkeys, m }),
    };
};
function checkTaprootScript(script, internalPubKey, allowUnknownOutputs = false, customScripts) {
    const out = OutScript.decode(script);
    if (out.type === 'unknown') {
        if (customScripts) {
            const cs = P.apply(Script, P.coders.match(customScripts));
            let c;
            try {
                c = cs.decode(script);
            }
            catch (e) {
                c = undefined;
            }
            if (c !== undefined) {
                if (!u.astring(c.type, 'c.type').startsWith('tr_'))
                    throw new Error(`P2TR: invalid custom type=${c.type}`);
                return;
            }
        }
        if (allowUnknownOutputs)
            return;
    }
    if (!['tr_ns', 'tr_ms'].includes(out.type))
        throw new Error(`P2TR: invalid leaf script=${out.type}`);
    const outms = out;
    if (!allowUnknownOutputs && outms.pubkeys) {
        for (const p of outms.pubkeys) {
            if (u.equalBytes(p, u.taprootNumsKey()))
                throw new Error('Unspendable taproot key in leaf script');
            if (u.equalBytes(p, internalPubKey)) {
                throw new Error('Using P2TR with leaf script with same key as internal key is not supported');
            }
        }
    }
}
export function taprootListToTree(taprootList) {
    u.aarray(taprootList, 'taprootList', (leaf, title) => {
        if (Array.isArray(leaf))
            return;
        u.validateObject(leaf, {}, {}, title);
        if (leaf.weight !== undefined)
            anumber(leaf.weight, title + '.weight');
    });
    if (!taprootList.length)
        throw new Error('taprootListToTree: empty tree');
    const lst = Array.from(taprootList);
    while (lst.length >= 2) {
        lst.sort((a, b) => (b.weight || 1) - (a.weight || 1));
        const b = lst.pop();
        const a = lst.pop();
        const weight = (a?.weight || 1) + (b?.weight || 1);
        lst.push({
            weight,
            childs: [a?.childs || a, b?.childs || b],
        });
    }
    const last = lst[0];
    return (last?.childs || last);
}
function taprootAddPath(tree, path = []) {
    if (!tree)
        throw new Error(`taprootAddPath: empty tree`);
    if (tree.type === 'leaf')
        return { ...tree, path };
    if (tree.type !== 'branch')
        throw new Error(`taprootAddPath: wrong type=${tree}`);
    return {
        ...tree,
        path,
        left: taprootAddPath(tree.left, [tree.right.hash, ...path]),
        right: taprootAddPath(tree.right, [tree.left.hash, ...path]),
    };
}
function taprootWalkTree(tree) {
    if (!tree)
        throw new Error(`taprootAddPath: empty tree`);
    if (tree.type === 'leaf')
        return [tree];
    if (tree.type !== 'branch')
        throw new Error(`taprootWalkTree: wrong type=${tree}`);
    return [...taprootWalkTree(tree.left), ...taprootWalkTree(tree.right)];
}
const TAPROOT_MAX_DEPTH = 128;
function taprootHashTree(tree, internalPubKey, allowUnknownOutputs = false, customScripts, depth = 0) {
    if (depth > TAPROOT_MAX_DEPTH)
        throw new RangeError(`P2TR: tree depth exceeds ${TAPROOT_MAX_DEPTH}`);
    if (tree === undefined)
        throw new Error('taprootHashTree: empty tree');
    if (!Array.isArray(tree) && !P.utils.isPlainObject(tree))
        throw new TypeError('"tree" expected object or array, got type=' + typeof tree);
    if (Array.isArray(tree) && tree.length === 1)
        tree = tree[0];
    if (!Array.isArray(tree)) {
        u.validateObject(tree, {}, {}, 'tree');
        const version = tree.leafVersion;
        const { script: leafScript } = tree;
        if (tree.tapLeafScript || (tree.tapMerkleRoot && !u.equalBytes(tree.tapMerkleRoot, P.EMPTY)))
            throw new Error('P2TR: tapRoot leafScript cannot have tree');
        const script = typeof leafScript === 'string'
            ? hex.decode(leafScript)
            : abytes(leafScript, undefined, 'tree.script');
        checkTaprootScript(script, internalPubKey, allowUnknownOutputs, customScripts);
        return {
            type: 'leaf',
            version,
            script,
            hash: tapLeafHash(script, tapLeafVersion(version)),
        };
    }
    if (tree.length !== 2)
        tree = taprootListToTree(tree);
    if (tree.length !== 2)
        throw new Error('hashTree: non binary tree!');
    const left = taprootHashTree(tree[0], internalPubKey, allowUnknownOutputs, customScripts, depth + 1);
    const right = taprootHashTree(tree[1], internalPubKey, allowUnknownOutputs, customScripts, depth + 1);
    let [lH, rH] = [left.hash, right.hash];
    if (u.compareBytes(rH, lH) === -1)
        [lH, rH] = [rH, lH];
    return {
        type: 'branch',
        left,
        right,
        hash: u.tagSchnorr('TapBranch', lH, rH),
    };
}
export const TAP_LEAF_VERSION = 0xc0;
const tapLeafVersion = (version) => {
    if (version === undefined)
        return TAP_LEAF_VERSION;
    anumber(version, 'leafVersion');
    if (version > 0xfe || version === 0x50 || !!(version & 1))
        throw new Error(`P2TR: invalid leafVersion=${version}`);
    return version;
};
export const tapLeafHash = (script, version = TAP_LEAF_VERSION) => u.tagSchnorr('TapLeaf', new Uint8Array([tapLeafVersion(version)]), VarBytes.encode(script));
export function p2tr(internalPubKey, tree, network = NETWORK, allowUnknownOutputs = false, customScripts) {
    if (!internalPubKey && !tree)
        throw new Error('p2tr: should have pubKey or scriptTree (or both)');
    const pubKey = typeof internalPubKey === 'string'
        ? hex.decode(internalPubKey)
        : (internalPubKey ?? u.taprootNumsKey());
    if (!isValidPubkey(pubKey, u.PubT.schnorr))
        throw new Error('p2tr: non-schnorr pubkey');
    if (tree) {
        let hashedTree = taprootAddPath(taprootHashTree(tree, pubKey, allowUnknownOutputs, customScripts));
        const tapMerkleRoot = hashedTree.hash;
        const [tweakedPubkey, parity] = u.taprootTweakPubkey(pubKey, tapMerkleRoot);
        const tapLeafScript = [];
        const leaves = taprootWalkTree(hashedTree).map((l) => {
            const version = tapLeafVersion(l.version);
            const controlBlock = {
                version: version + parity,
                internalKey: pubKey,
                merklePath: l.path,
            };
            tapLeafScript.push([controlBlock, u.concatBytes(l.script, new Uint8Array([version]))]);
            return { ...l, controlBlock: TaprootControlBlock.encode(controlBlock) };
        });
        return {
            type: 'tr',
            script: OutScript.encode({ type: 'tr', pubkey: tweakedPubkey }),
            address: Address(network).encode({ type: 'tr', pubkey: tweakedPubkey }),
            tweakedPubkey,
            tapInternalKey: pubKey,
            leaves,
            tapLeafScript,
            tapMerkleRoot,
        };
    }
    else {
        const tweakedPubkey = u.taprootTweakPubkey(pubKey, P.EMPTY)[0];
        return {
            type: 'tr',
            script: OutScript.encode({ type: 'tr', pubkey: tweakedPubkey }),
            address: Address(network).encode({ type: 'tr', pubkey: tweakedPubkey }),
            tweakedPubkey,
            tapInternalKey: pubKey,
        };
    }
}
export const MAX_COMBINATIONS = 4096;
const combinationCount = (n, m) => {
    const k = Math.min(m, n - m);
    let count = 1;
    for (let i = 1; i <= k; i++) {
        count = (count * (n - k + i)) / i;
        if (!Number.isSafeInteger(count))
            return Number.POSITIVE_INFINITY;
    }
    return count;
};
export function combinations(m, list, maxCombinations = MAX_COMBINATIONS) {
    const res = [];
    if (!Array.isArray(list))
        throw new Error('combinations: lst arg should be array');
    const n = list.length;
    anumber(m, 'm');
    anumber(maxCombinations, 'maxCombinations');
    if (m < 1 || m > n)
        throw new Error('combinations: m must satisfy 1 <= m <= lst.length');
    if (maxCombinations < 1)
        throw new Error('combinations: maxCombinations must be >= 1');
    const count = combinationCount(n, m);
    if (count > maxCombinations)
        throw new RangeError(`combinations: C(${n}, ${m}) exceeds materialization limit=${maxCombinations}`);
    const idx = Array.from({ length: m }, (_, i) => i);
    const last = idx.length - 1;
    main: for (;;) {
        res.push(idx.map((i) => list[i]));
        idx[last] += 1;
        let i = last;
        for (; i >= 0 && idx[i] > n - m + i; i--) {
            idx[i] = 0;
            if (i === 0)
                break main;
            idx[i - 1] += 1;
        }
        for (i += 1; i < idx.length; i++)
            idx[i] = idx[i - 1] + 1;
    }
    return res;
}
export const p2tr_ns = (m, pubkeys, allowSamePubkeys = false) => {
    anumber(m, 'm');
    if (m > 999)
        throw new Error('OutScript/tr_ns: invalid params');
    const keySets = combinations(m, pubkeys);
    if (allowSamePubkeys) {
        for (const pubkey of pubkeys)
            u.validatePubkey(pubkey, u.PubT.schnorr);
    }
    else
        uniqPubkey(pubkeys, u.PubT.schnorr);
    return keySets.map((keys) => {
        const ops = [];
        for (let i = 0; i < keys.length - 1; i++)
            ops.push(keys[i], 'CHECKSIGVERIFY');
        ops.push(keys[keys.length - 1], 'CHECKSIG');
        return {
            type: 'tr_ns',
            script: Script.encode(ops),
        };
    });
};
export const p2tr_pk = (pubkey) => p2tr_ns(1, [pubkey], undefined)[0];
export function p2tr_ms(m, pubkeys, allowSamePubkeys = false) {
    if (!allowSamePubkeys)
        uniqPubkey(pubkeys, u.PubT.schnorr);
    return {
        type: 'tr_ms',
        script: OutScript.encode({ type: 'tr_ms', pubkeys, m }),
    };
}
export function getAddress(type, privKey, network = NETWORK) {
    u.astring(type, 'type');
    if (type === 'tr') {
        return p2tr(u.pubSchnorr(privKey), undefined, network).address;
    }
    const pubKey = u.pubECDSA(privKey);
    if (type === 'pkh')
        return p2pkh(pubKey, network).address;
    if (type === 'wpkh')
        return p2wpkh(pubKey, network).address;
    throw new Error(`getAddress: unknown type=${type}`);
}
export const _sortPubkeys = (pubkeys) => Array.from(pubkeys).sort(u.compareBytes);
export function multisig(m, pubkeys, sorted = false, witness = false, network = NETWORK) {
    const ms = p2ms(m, sorted ? _sortPubkeys(pubkeys) : pubkeys);
    return (witness ? p2wsh(ms, network) : p2sh(ms, network));
}
export function sortedMultisig(m, pubkeys, witness = false, network = NETWORK) {
    return multisig(m, pubkeys, true, witness, network);
}
const base58check =   createBase58check(u.sha256);
function validateWitness(version, data) {
    if (data.length < 2 || data.length > 40)
        throw new Error('Witness: invalid length');
    if (version > 16)
        throw new Error('Witness: invalid version');
    if (version === 0 && !(data.length === 20 || data.length === 32))
        throw new Error('Witness: invalid length for version');
}
function programToWitness(version, data, network = NETWORK) {
    validateWitness(version, data);
    const coder = version === 0 ? bech32 : bech32m;
    return coder.encode(network.bech32, [version].concat(coder.toWords(data)));
}
function formatKey(hashed, prefix) {
    return base58check.encode(u.concatBytes(Uint8Array.from(prefix), hashed));
}
export function WIF(network = NETWORK) {
    return {
        encode(privKey) {
            abytes(privKey, 32, 'privKey');
            const compressed = u.concatBytes(privKey, new Uint8Array([0x01]));
            return formatKey(compressed.subarray(0, 33), [network.wif]);
        },
        decode(wif) {
            let parsed = base58check.decode(wif);
            if (parsed[0] !== network.wif)
                throw new Error('Wrong WIF prefix');
            parsed = parsed.subarray(1);
            if (parsed.length !== 33)
                throw new Error('Wrong WIF length');
            if (parsed[32] !== 0x01)
                throw new Error('Wrong WIF postfix');
            return parsed.subarray(0, -1);
        },
    };
}
export function Address(network = NETWORK) {
    u.validateObject(network, {}, {}, 'network');
    return {
        encode(from) {
            u.validateObject(from, {}, {}, 'from');
            const { type } = from;
            u.astring(type, 'from.type');
            if (type === 'wpkh')
                return programToWitness(0, from.hash, network);
            else if (type === 'wsh')
                return programToWitness(0, from.hash, network);
            else if (type === 'tr')
                return programToWitness(1, from.pubkey, network);
            else if (type === 'p2a')
                return programToWitness(1, P2A_PROGRAM, network);
            else if (type === 'pkh')
                return formatKey(from.hash, [network.pubKeyHash]);
            else if (type === 'sh')
                return formatKey(from.hash, [network.scriptHash]);
            throw new Error(`Unknown address type=${type}`);
        },
        decode(address) {
            u.astring(address, 'address');
            if (address.length < 14 || address.length > 74)
                throw new Error('Invalid address length');
            if (network.bech32 && address.toLowerCase().startsWith(`${network.bech32}1`)) {
                let res;
                try {
                    res = bech32.decode(address);
                    if (res.words[0] !== 0)
                        throw new Error(`bech32: wrong version=${res.words[0]}`);
                }
                catch (_) {
                    res = bech32m.decode(address);
                    if (res.words[0] === 0)
                        throw new Error(`bech32m: wrong version=${res.words[0]}`);
                }
                if (res.prefix !== network.bech32)
                    throw new Error(`wrong bech32 prefix=${res.prefix}`);
                const [version, ...program] = res.words;
                const data = bech32.fromWords(program);
                validateWitness(version, data);
                if (version === 0 && data.length === 32)
                    return { type: 'wsh', hash: data };
                else if (version === 0 && data.length === 20)
                    return { type: 'wpkh', hash: data };
                else if (version === 1 && data.length === 32)
                    return { type: 'tr', pubkey: data };
                else if (version === 1 && u.equalBytes(data, P2A_PROGRAM))
                    return { type: 'p2a', script: Script.encode([1, data]) };
                else
                    throw new Error('Unknown witness program');
            }
            const data = base58check.decode(address);
            if (data.length !== 21)
                throw new Error('Invalid base58 address');
            if (data[0] === network.pubKeyHash) {
                return { type: 'pkh', hash: data.slice(1) };
            }
            else if (data[0] === network.scriptHash) {
                return {
                    type: 'sh',
                    hash: data.slice(1),
                };
            }
            throw new Error(`Invalid address prefix=${data[0]}`);
        },
    };
}
