import * as P from './b_mp_index.js';
import { aarray, abytes, isBytes, reverseObject, } from "./b_sc_utils.js";
export const MAX_SCRIPT_BYTE_LENGTH = 520;
const _0n =   BigInt(0), _1n =   BigInt(1), _2n =   BigInt(2), _8n =   BigInt(8);
const U8_MAX =   BigInt(0xff);
const COMPACT_DIRECT_MAX =   BigInt(0xfc);
export const OP =   Object.freeze({
    OP_0: 0, PUSHDATA1: 76, PUSHDATA2: 77, PUSHDATA4: 78, '1NEGATE': 79,
    RESERVED: 80,
    OP_1: 81, OP_2: 82, OP_3: 83, OP_4: 84, OP_5: 85, OP_6: 86, OP_7: 87, OP_8: 88, OP_9: 89,
    OP_10: 90, OP_11: 91, OP_12: 92, OP_13: 93, OP_14: 94, OP_15: 95, OP_16: 96,
    NOP: 97, VER: 98, IF: 99, NOTIF: 100, VERIF: 101, VERNOTIF: 102, ELSE: 103, ENDIF: 104, VERIFY: 105, RETURN: 106,
    TOALTSTACK: 107, FROMALTSTACK: 108, '2DROP': 109, '2DUP': 110, '3DUP': 111, '2OVER': 112, '2ROT': 113, '2SWAP': 114,
    IFDUP: 115, DEPTH: 116, DROP: 117, DUP: 118, NIP: 119, OVER: 120, PICK: 121, ROLL: 122, ROT: 123, SWAP: 124, TUCK: 125,
    CAT: 126, SUBSTR: 127, LEFT: 128, RIGHT: 129, SIZE: 130,
    INVERT: 131, AND: 132, OR: 133, XOR: 134, EQUAL: 135, EQUALVERIFY: 136, RESERVED1: 137, RESERVED2: 138,
    '1ADD': 139, '1SUB': 140, '2MUL': 141, '2DIV': 142,
    NEGATE: 143, ABS: 144, NOT: 145, '0NOTEQUAL': 146,
    ADD: 147, SUB: 148, MUL: 149, DIV: 150, MOD: 151, LSHIFT: 152, RSHIFT: 153, BOOLAND: 154, BOOLOR: 155,
    NUMEQUAL: 156, NUMEQUALVERIFY: 157, NUMNOTEQUAL: 158, LESSTHAN: 159, GREATERTHAN: 160,
    LESSTHANOREQUAL: 161, GREATERTHANOREQUAL: 162, MIN: 163, MAX: 164, WITHIN: 165,
    RIPEMD160: 166, SHA1: 167, SHA256: 168, HASH160: 169, HASH256: 170, CODESEPARATOR: 171,
    CHECKSIG: 172, CHECKSIGVERIFY: 173, CHECKMULTISIG: 174, CHECKMULTISIGVERIFY: 175,
    NOP1: 176, CHECKLOCKTIMEVERIFY: 177, CHECKSEQUENCEVERIFY: 178, NOP4: 179, NOP5: 180, NOP6: 181, NOP7: 182, NOP8: 183, NOP9: 184, NOP10: 185,
    CHECKSIGADD: 186,
    INVALID: 255,
});
export const OPNames =   (() => Object.freeze(reverseObject(OP)))();
export function ScriptNum(bytesLimit = 6, forceMinimal = false) {
    return P.wrap({
        encodeStream: (w, value) => {
            if (value === _0n)
                return;
            const neg = value < 0;
            const val = BigInt(value);
            const nums = [];
            for (let abs = neg ? -val : val; abs; abs >>= _8n)
                nums.push(Number(abs & U8_MAX));
            if (nums[nums.length - 1] >= 0x80)
                nums.push(neg ? 0x80 : 0);
            else if (neg)
                nums[nums.length - 1] |= 0x80;
            w.bytes(new Uint8Array(nums));
        },
        decodeStream: (r) => {
            const len = r.leftBytes;
            if (len > bytesLimit)
                throw new Error(`ScriptNum: number (${len}) bigger than limit=${bytesLimit}`);
            if (len === 0)
                return _0n;
            const data = r.bytes(len);
            if (forceMinimal) {
                if ((data[len - 1] & 0x7f) === 0) {
                    if (len <= 1 || (data[len - 2] & 0x80) === 0)
                        throw new Error('Non-minimally encoded ScriptNum');
                }
            }
            let res = _0n;
            for (let i = 0; i < len; ++i)
                res |= BigInt(data[i]) << (_8n * BigInt(i));
            if (data[len - 1] >= 0x80) {
                res &= (_2n ** BigInt(len * 8) - _1n) >> _1n;
                res = -res;
            }
            return res;
        },
    });
}
export function OpToNum(op, bytesLimit = 4, forceMinimal = true) {
    if (typeof op === 'number')
        return op;
    if (isBytes(op)) {
        try {
            const val = ScriptNum(bytesLimit, forceMinimal).decode(op);
            if (val > Number.MAX_SAFE_INTEGER || val < -Number.MAX_SAFE_INTEGER)
                return;
            return Number(val);
        }
        catch (e) {
            return;
        }
    }
    return;
}
export const scriptPushLen = (op, read) => {
    if (!(OP.OP_0 < op && op <= OP.PUSHDATA4))
        return;
    if (op < OP.PUSHDATA1)
        return op;
    if (op === OP.PUSHDATA1)
        return read(1);
    if (op === OP.PUSHDATA2)
        return read(2);
    if (op === OP.PUSHDATA4)
        return read(4);
    throw new Error('Should be not possible');
};
export const Script =   (() => Object.freeze(P.wrap({
    encodeStream: (w, value) => {
        aarray(value, 'value');
        for (let o of value) {
            if (typeof o === 'string') {
                const op = OP[o];
                if (typeof op !== 'number')
                    throw new Error(`Unknown opcode=${o}`);
                w.byte(op);
                continue;
            }
            else if (typeof o === 'number') {
                if (o === 0x00) {
                    w.byte(0x00);
                    continue;
                }
                else if (o === -1) {
                    w.byte(OP['1NEGATE']);
                    continue;
                }
                else if (1 <= o && o <= 16) {
                    w.byte(OP.OP_1 - 1 + o);
                    continue;
                }
            }
            if (typeof o === 'number')
                o = ScriptNum().encode(BigInt(o));
            abytes(o, undefined, 'value');
            const len = o.length;
            if (len < OP.PUSHDATA1)
                w.byte(len);
            else if (len <= 0xff) {
                w.byte(OP.PUSHDATA1);
                w.byte(len);
            }
            else if (len <= 0xffff) {
                w.byte(OP.PUSHDATA2);
                w.bytes(P.U16LE.encode(len));
            }
            else {
                w.byte(OP.PUSHDATA4);
                w.bytes(P.U32LE.encode(len));
            }
            w.bytes(o);
        }
    },
    decodeStream: (r) => {
        const out = [];
        while (!r.isEnd()) {
            const cur = r.byte();
            const len = scriptPushLen(cur, (bytes) => {
                if (bytes === 1)
                    return P.U8.decodeStream(r);
                if (bytes === 2)
                    return P.U16LE.decodeStream(r);
                return P.U32LE.decodeStream(r);
            });
            if (len !== undefined) {
                out.push(r.bytes(len));
            }
            else if (cur === 0x00) {
                out.push(0);
            }
            else if (OP.OP_1 <= cur && cur <= OP.OP_16) {
                out.push(cur - (OP.OP_1 - 1));
            }
            else {
                const op = OPNames[cur];
                if (op === undefined)
                    throw new Error(`Unknown opcode=${cur.toString(16)}`);
                out.push(op);
            }
        }
        return out;
    },
})))();
export const CompactSize =   (() => {
    const limits = {
        0xfd: [0xfd, 2, BigInt(0xfd), BigInt(0xffff)],
        0xfe: [0xfe, 4, BigInt(0x10000), BigInt(0xffffffff)],
        0xff: [0xff, 8, BigInt(0x100000000), BigInt('0xffffffffffffffff')],
    };
    const limitsList = Object.values(limits);
    return Object.freeze(P.wrap({
        encodeStream: (w, value) => {
            if (typeof value === 'number')
                value = BigInt(value);
            if (_0n <= value && value <= COMPACT_DIRECT_MAX)
                return w.byte(Number(value));
            for (const [flag, bytes, start, stop] of limitsList) {
                if (start > value || value > stop)
                    continue;
                w.byte(flag);
                for (let i = 0; i < bytes; i++)
                    w.byte(Number((value >> (_8n * BigInt(i))) & U8_MAX));
                return;
            }
            throw w.err(`VarInt too big: ${value}`);
        },
        decodeStream: (r) => {
            const b0 = r.byte();
            if (b0 <= 0xfc)
                return BigInt(b0);
            const [_, bytes, start] = limits[b0];
            let num = _0n;
            for (let i = 0; i < bytes; i++)
                num |= BigInt(r.byte()) << (_8n * BigInt(i));
            if (num < start)
                throw r.err(`Wrong CompactSize(${8 * bytes})`);
            return num;
        },
    }));
})();
export const CompactSizeLen =   (() => Object.freeze(P.apply(CompactSize, P.coders.numberBigint)))();
const _VarBytes =   (() => Object.freeze(P.bytes(CompactSize)))();
export const VarBytes = _VarBytes;
const _RawWitness =   (() => Object.freeze(P.array(CompactSizeLen, _VarBytes)))();
export const RawWitness = _RawWitness;
export const BTCArray = (t) => P.array(CompactSize, t);
export const RawInput =   (() => Object.freeze(P.struct({
    txid: P.bytes(32, true),
    index: P.U32LE,
    finalScriptSig: _VarBytes,
    sequence: P.U32LE,
})))();
export const RawOutput =   (() => Object.freeze(P.struct({ amount: P.U64LE, script: _VarBytes })))();
const _RawTx =   (() => P.struct({
    version: P.I32LE,
    segwitFlag: P.flag(new Uint8Array([0x00, 0x01])),
    inputs: BTCArray(RawInput),
    outputs: BTCArray(RawOutput),
    witnesses: P.flagged('segwitFlag', P.array('inputs/length', _RawWitness)),
    lockTime: P.U32LE,
}))();
function validateRawTx(tx) {
    if (tx.segwitFlag && tx.witnesses && tx.witnesses.every((w) => !w.length))
        throw new Error('Segwit flag with only empty witness fields');
    return tx;
}
export const RawTx =   (() => Object.freeze(P.validate(_RawTx, validateRawTx)))();
export const RawOldTx =   (() => Object.freeze(P.struct({
    version: P.I32LE,
    inputs: BTCArray(RawInput),
    outputs: BTCArray(RawOutput),
    lockTime: P.U32LE,
})))();
