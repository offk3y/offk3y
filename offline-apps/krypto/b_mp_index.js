import { hex as baseHex, utf8 } from './b_bs_index.js';
export const EMPTY =   Uint8Array.of();
export const NULL =   Uint8Array.of(0);
const restrictedKeys =   new Set(['__proto__', 'constructor', 'prototype']);
const validateFieldName = (name, label) => {
    if (typeof name !== 'string')
        throw new Error(`${label} should be string, got ${typeof name}`);
    if (name.includes('..'))
        throw new TypeError(`${label} ${name} cannot contain path parent ..`);
    if (name.includes('/'))
        throw new TypeError(`${label} ${name} cannot contain path separator /`);
    if (restrictedKeys.has(name))
        throw new Error(`${label} ${name} is reserved`);
};
function equalBytes(a, b) {
    if (a.length !== b.length)
        return false;
    for (let i = 0; i < a.length; i++)
        if (a[i] !== b[i])
            return false;
    return true;
}
function createFindBytes(needle) {
    if (needle.length === 1) {
        const byte = needle[0];
        return (data, pos = 0) => {
            const idx = data.indexOf(byte, pos);
            return idx === -1 ? undefined : idx;
        };
    }
    const back = new Uint32Array(needle.length);
    for (let i = 1, j = 0; i < needle.length; i++) {
        while (j && needle[i] !== needle[j])
            j = back[j - 1];
        if (needle[i] === needle[j])
            back[i] = ++j;
    }
    return (data, pos = 0) => {
        for (let i = pos, j = 0; i < data.length; i++) {
            while (j && data[i] !== needle[j])
                j = back[j - 1];
            if (data[i] !== needle[j])
                continue;
            if (++j === needle.length)
                return i - needle.length + 1;
        }
        return undefined;
    };
}
const findBytes = (needle, data, pos = 0) => createFindBytes(needle)(data, pos);
function equal(a, b) {
    const aBytes = isBytes(a);
    const bBytes = isBytes(b);
    if (aBytes || bBytes)
        return aBytes && bBytes && equalBytes(a, b);
    return a === b;
}
function isBytes(a) {
    return (a instanceof Uint8Array ||
        (ArrayBuffer.isView(a) &&
            a.constructor.name === 'Uint8Array' &&
            'BYTES_PER_ELEMENT' in a &&
            a.BYTES_PER_ELEMENT === 1));
}
function concatBytes(...arrays) {
    let sum = 0;
    for (let i = 0; i < arrays.length; i++) {
        const a = arrays[i];
        if (!isBytes(a))
            throw new Error('Uint8Array expected');
        sum += a.length;
    }
    const res = new Uint8Array(sum);
    for (let i = 0, pad = 0; i < arrays.length; i++) {
        const a = arrays[i];
        res.set(a, pad);
        pad += a.length;
    }
    return res;
}
const createView = (arr) => new DataView(arr.buffer, arr.byteOffset, arr.byteLength);
const _0n =   BigInt(0);
const _1n =   BigInt(1);
const _2n =   BigInt(2);
const _8n =   BigInt(8);
const _10n =   BigInt(10);
const _255n =   BigInt(255);
function isPlainObject(obj) {
    return Object.prototype.toString.call(obj) === '[object Object]';
}
function isNum(num) {
    return Number.isSafeInteger(num);
}
const hasOwn = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
export const utils =   Object.freeze({
    equalBytes,
    isBytes,
    isCoder,
    checkBounds,
    concatBytes,
    createView,
    isPlainObject,
});
const lengthCoder = (len) => {
    if (len !== null && typeof len !== 'string' && !isCoder(len) && !isBytes(len) && !isNum(len)) {
        throw new TypeError(`lengthCoder: expected null | number | Uint8Array | CoderType, got ${len} (${typeof len})`);
    }
    if (typeof len === 'number' && len < 0)
        throw new Error(`lengthCoder: wrong length=${len}`);
    if (isBytes(len) && !len.length)
        throw new Error('lengthCoder: empty terminator');
    return {
        encodeStream(w, value) {
            if (len === null)
                return;
            if (isCoder(len))
                return len.encodeStream(w, value);
            let byteLen;
            if (typeof len === 'number')
                byteLen = len;
            else if (typeof len === 'string')
                byteLen = Path.resolve(w.stack, len);
            if (typeof byteLen === 'bigint')
                byteLen = Number(byteLen);
            if (!isNum(byteLen) || byteLen < 0 || byteLen !== value)
                throw w.err(`Wrong length: ${byteLen} len=${len} exp=${value} (${typeof value})`);
        },
        decodeStream(r) {
            let byteLen;
            if (isCoder(len))
                byteLen = len.decodeStream(r);
            else if (typeof len === 'number')
                byteLen = len;
            else if (typeof len === 'string')
                byteLen = Path.resolve(r.stack, len);
            if (typeof byteLen === 'bigint')
                byteLen = Number(byteLen);
            else if (typeof byteLen !== 'number')
                throw r.err(`Wrong length: ${byteLen}`);
            if (!isNum(byteLen) || byteLen < 0)
                throw r.err(`Wrong length: ${byteLen}`);
            return byteLen;
        },
    };
};
const Bitset =   Object.freeze({
    BITS: 32,
    FULL_MASK: -1 >>> 0,
    len: (len) => {
        if (!isNum(len) || len < 0)
            throw new Error(`wrong len=${len}`);
        return Math.ceil(len / 32);
    },
    create: (len) => new Uint32Array(Bitset.len(len)),
    clean: (bs) => bs.fill(0),
    debug: (bs) => Array.from(bs).map((i) => (i >>> 0).toString(2).padStart(32, '0')),
    checkLen: (bs, len) => {
        if (Bitset.len(len) === bs.length)
            return;
        throw new Error(`wrong length=${bs.length}. Expected: ${Bitset.len(len)}`);
    },
    chunkLen: (bsLen, pos, len) => {
        if (!isNum(bsLen) || bsLen < 0)
            throw new Error(`wrong bsLen=${bsLen}`);
        if (!isNum(pos) || pos < 0)
            throw new Error(`wrong pos=${pos}`);
        if (!isNum(len) || len < 0)
            throw new Error(`wrong len=${len}`);
        if (pos > bsLen - len)
            throw new Error(`wrong range=${pos}/${len} of ${bsLen}`);
    },
    set: (bs, chunk, value, allowRewrite = true) => {
        if (!isNum(chunk) || chunk < 0 || chunk >= bs.length)
            return false;
        if (!allowRewrite && (bs[chunk] & value) !== 0)
            return false;
        bs[chunk] |= value;
        return true;
    },
    pos: (pos, i) => ({
        chunk: Math.floor((pos + i) / 32),
        mask: 1 << (32 - ((pos + i) % 32) - 1),
    }),
    indices: (bs, len, invert = false) => {
        Bitset.checkLen(bs, len);
        const { FULL_MASK, BITS } = Bitset;
        const left = BITS - (len % BITS);
        const lastMask = left ? (FULL_MASK >>> left) << left : FULL_MASK;
        const res = [];
        for (let i = 0; i < bs.length; i++) {
            let c = bs[i];
            if (invert)
                c = ~c;
            if (i === bs.length - 1)
                c &= lastMask;
            if (c === 0)
                continue;
            for (let j = 0; j < BITS; j++) {
                const m = 1 << (BITS - j - 1);
                if (c & m)
                    res.push(i * BITS + j);
            }
        }
        return res;
    },
    range: (arr) => {
        const res = [];
        let cur;
        for (const i of arr) {
            if (cur === undefined || i !== cur.pos + cur.length)
                res.push((cur = { pos: i, length: 1 }));
            else
                cur.length += 1;
        }
        return res;
    },
    rangeDebug: (bs, len, invert = false) => `[${Bitset.range(Bitset.indices(bs, len, invert))
        .map((i) => `(${i.pos}/${i.length})`)
        .join(', ')}]`,
    setRange: (bs, bsLen, pos, len, allowRewrite = true) => {
        Bitset.chunkLen(bsLen, pos, len);
        if (len === 0)
            return true;
        const { FULL_MASK, BITS } = Bitset;
        const first = pos % BITS ? Math.floor(pos / BITS) : undefined;
        const lastPos = pos + len;
        const last = lastPos % BITS ? Math.floor(lastPos / BITS) : undefined;
        const canSet = (chunk, value) => chunk >= 0 && chunk < bs.length && (bs[chunk] & value) === 0;
        if (!allowRewrite) {
            if (first !== undefined && first === last) {
                if (!canSet(first, (FULL_MASK >>> (BITS - len)) << (BITS - len - pos)))
                    return false;
            }
            else {
                if (first !== undefined && !canSet(first, FULL_MASK >>> pos % BITS))
                    return false;
                const start = first !== undefined ? first + 1 : pos / BITS;
                const end = last !== undefined ? last : lastPos / BITS;
                for (let i = start; i < end; i++)
                    if (!canSet(i, FULL_MASK))
                        return false;
                if (last !== undefined && first !== last)
                    if (!canSet(last, FULL_MASK << (BITS - (lastPos % BITS))))
                        return false;
            }
        }
        if (first !== undefined && first === last)
            return Bitset.set(bs, first, (FULL_MASK >>> (BITS - len)) << (BITS - len - pos), allowRewrite);
        if (first !== undefined) {
            if (!Bitset.set(bs, first, FULL_MASK >>> pos % BITS, allowRewrite))
                return false;
        }
        const start = first !== undefined ? first + 1 : pos / BITS;
        const end = last !== undefined ? last : lastPos / BITS;
        for (let i = start; i < end; i++)
            if (!Bitset.set(bs, i, FULL_MASK, allowRewrite))
                return false;
        if (last !== undefined && first !== last)
            if (!Bitset.set(bs, last, FULL_MASK << (BITS - (lastPos % BITS)), allowRewrite))
                return false;
        return true;
    },
});
const Path =   Object.freeze({
    pushObj: (stack, obj, objFn) => {
        stack.push({ obj });
        objFn();
        stack.pop();
    },
    path: (stack) => {
        const res = [];
        for (const i of stack)
            if (i.field !== undefined)
                res.push(i.field === '' ? '""' : `${i.field}`);
        return res.join('/');
    },
    err: (name, stack, msg) => {
        const text = `${name}(${Path.path(stack)}): ${typeof msg === 'string' ? msg : msg.message}`;
        const err = msg instanceof TypeError
            ? new TypeError(text)
            : msg instanceof RangeError
                ? new RangeError(text)
                : new Error(text);
        if (msg instanceof Error && msg.stack) {
            const from = `${msg.name}: ${msg.message}`;
            const to = `${err.name}: ${err.message}`;
            err.stack = msg.stack.startsWith(from) ? `${to}${msg.stack.slice(from.length)}` : msg.stack;
        }
        return err;
    },
    resolve: (stack, path) => {
        const parts = path.split('/');
        const objPath = stack.map((i) => i.obj);
        let i = 0;
        for (; i < parts.length; i++) {
            if (parts[i] === '..')
                objPath.pop();
            else
                break;
        }
        let cur = objPath.pop();
        for (; i < parts.length; i++) {
            if (!cur || cur[parts[i]] === undefined)
                return undefined;
            cur = cur[parts[i]];
        }
        return cur;
    },
});
class _Reader {
    pos = 0;
    data;
    opts;
    stack;
    parent;
    parentOffset;
    bitBuf = 0;
    bitPos = 0;
    bs;
    view;
    constructor(data, opts = {}, stack = [], parent = undefined, parentOffset = 0) {
        if (!isBytes(data))
            throw new TypeError(`Reader: expected Uint8Array, got ${typeof data}`);
        if (!isPlainObject(opts))
            throw new TypeError(`ReaderOpts: expected plain object, got ${opts}`);
        if (opts.allowUnreadBytes !== undefined && typeof opts.allowUnreadBytes !== 'boolean')
            throw new TypeError(`ReaderOpts.allowUnreadBytes: expected boolean, got ${typeof opts.allowUnreadBytes}`);
        if (opts.allowMultipleReads !== undefined && typeof opts.allowMultipleReads !== 'boolean')
            throw new TypeError(`ReaderOpts.allowMultipleReads: expected boolean, got ${typeof opts.allowMultipleReads}`);
        this.data = data;
        this.opts = opts;
        this.stack = stack;
        this.parent = parent;
        this.parentOffset = parentOffset;
        this.view = createView(data);
    }
    _enablePointers() {
        if (this.parent)
            return this.parent._enablePointers();
        if (this.bs)
            return;
        this.bs = Bitset.create(this.data.length);
        Bitset.setRange(this.bs, this.data.length, 0, this.pos, this.opts.allowMultipleReads);
    }
    markBytesBS(pos, len) {
        if (this.parent)
            return this.parent.markBytesBS(this.parentOffset + pos, len);
        if (!len)
            return true;
        if (!this.bs)
            return true;
        return Bitset.setRange(this.bs, this.data.length, pos, len, false);
    }
    markBytes(len) {
        const pos = this.pos;
        const res = this.markBytesBS(pos, len);
        if (!this.opts.allowMultipleReads && !res)
            throw this.err(`multiple read pos=${pos} len=${len}`);
        this.pos += len;
        return res;
    }
    pushObj(obj, objFn) {
        return Path.pushObj(this.stack, obj, objFn);
    }
    enterField(field) {
        const last = this.stack[this.stack.length - 1];
        if (last === undefined || last.field !== undefined)
            throw this.err(`enterField: invalid stack state, field=${field}`);
        last.field = field;
    }
    exitField() {
        this.stack[this.stack.length - 1].field = undefined;
    }
    readView(n, fn) {
        if (!isNum(n) || n < 0)
            throw this.err(`readView: wrong length=${n}`);
        if (this.pos + n > this.data.length)
            throw this.err('readView: Unexpected end of buffer');
        const res = fn(this.view, this.pos);
        this.markBytes(n);
        return res;
    }
    absBytes(n) {
        if (!isNum(n) || n < 0 || n > this.data.length)
            throw new Error('Unexpected end of buffer');
        return this.data.subarray(n);
    }
    finish() {
        if (this.opts.allowUnreadBytes)
            return;
        if (this.bitPos) {
            throw this.err(`${this.bitPos} bits left after unpack: ${baseHex.encode(this.data.subarray(this.pos))}`);
        }
        if (this.bs && !this.parent) {
            const notRead = Bitset.indices(this.bs, this.data.length, true);
            if (notRead.length) {
                const formatted = Bitset.range(notRead)
                    .map(({ pos, length }) => `(${pos}/${length})[${baseHex.encode(this.data.subarray(pos, pos + length))}]`)
                    .join(', ');
                throw this.err(`unread byte ranges: ${formatted} (total=${this.data.length})`);
            }
            else
                return;
        }
        if (!this.isEnd()) {
            throw this.err(`${this.leftBytes} bytes ${this.bitPos} bits left after unpack: ${baseHex.encode(this.data.subarray(this.pos))}`);
        }
    }
    err(msg) {
        return Path.err('Reader', this.stack, msg);
    }
    offsetReader(n) {
        if (!isNum(n) || n < 0 || n > this.data.length)
            throw this.err('offsetReader: Unexpected end of buffer');
        return new _Reader(this.absBytes(n), this.opts, this.stack, this, n);
    }
    bytes(n, peek = false) {
        if (this.bitPos)
            throw this.err('readBytes: bitPos not empty');
        if (!isNum(n) || n < 0)
            throw this.err(`readBytes: wrong length=${n}`);
        if (this.pos + n > this.data.length)
            throw this.err('readBytes: Unexpected end of buffer');
        const slice = this.data.subarray(this.pos, this.pos + n);
        if (!peek)
            this.markBytes(n);
        return slice;
    }
    byte(peek = false) {
        if (this.bitPos)
            throw this.err('readByte: bitPos not empty');
        if (this.pos + 1 > this.data.length)
            throw this.err('readByte: Unexpected end of buffer');
        const data = this.data[this.pos];
        if (!peek)
            this.markBytes(1);
        return data;
    }
    get leftBytes() {
        return this.data.length - this.pos;
    }
    get totalBytes() {
        return this.data.length;
    }
    isEnd() {
        return this.pos >= this.data.length && !this.bitPos;
    }
    progress() {
        return this.pos * 8 - this.bitPos;
    }
    bits(bits) {
        if (!isNum(bits) || bits < 0)
            throw this.err(`BitReader: wrong length=${bits}`);
        if (bits > 32)
            throw this.err('BitReader: cannot read more than 32 bits in single call');
        let out = 0;
        while (bits) {
            if (!this.bitPos) {
                this.bitBuf = this.byte();
                this.bitPos = 8;
            }
            const take = Math.min(bits, this.bitPos);
            this.bitPos -= take;
            out = (out << take) | ((this.bitBuf >> this.bitPos) & (2 ** take - 1));
            this.bitBuf &= 2 ** this.bitPos - 1;
            bits -= take;
        }
        return out >>> 0;
    }
    find(needle, pos = this.pos) {
        if (!isBytes(needle))
            throw this.err(`find: needle is not bytes! ${needle}`);
        if (this.bitPos)
            throw this.err('find: bitPos not empty');
        if (!needle.length)
            throw this.err(`find: needle is empty`);
        if (!isNum(pos) || pos < 0)
            throw this.err(`find: wrong pos=${pos}`);
        return findBytes(needle, this.data, pos);
    }
}
class _Writer {
    pos = 0;
    stack;
    buffers = [];
    chunks = [];
    chunk;
    chunkView;
    chunkPos = 0;
    run;
    nextChunkSize = 0;
    ptrs = [];
    bitBuf = 0;
    bitPos = 0;
    finished = false;
    constructor(stack = []) {
        this.stack = stack;
    }
    carve(len) {
        if (this.chunk === undefined || this.chunk.length - this.chunkPos < len) {
            const size = Math.max(len, this.nextChunkSize, 64);
            this.nextChunkSize = Math.min(size * 8, 4096);
            this.chunk = new Uint8Array(size);
            this.chunkView = undefined;
            this.chunkPos = 0;
            this.run = undefined;
            this.chunks.push(this.chunk);
        }
        const pos = this.chunkPos;
        if (this.run === undefined) {
            this.run = { chunk: this.chunk, start: pos, end: pos + len };
            this.buffers.push(this.run);
        }
        else
            this.run.end += len;
        this.chunkPos = pos + len;
        this.pos += len;
        return pos;
    }
    pushObj(obj, objFn) {
        return Path.pushObj(this.stack, obj, objFn);
    }
    enterField(field) {
        const last = this.stack[this.stack.length - 1];
        if (last === undefined || last.field !== undefined)
            throw this.err(`enterField: invalid stack state, field=${field}`);
        last.field = field;
    }
    exitField() {
        this.stack[this.stack.length - 1].field = undefined;
    }
    writeView(len, fn) {
        if (this.finished)
            throw this.err('buffer: finished');
        if (!isNum(len) || len < 0 || len > 8)
            throw new Error(`wrong writeView length=${len}`);
        if (this.bitPos)
            throw this.err('writeBytes: ends with non-empty bit buffer');
        const pos = this.carve(len);
        if (this.chunkView === undefined)
            this.chunkView = createView(this.chunk);
        fn(this.chunkView, pos);
    }
    err(msg) {
        return Path.err('Writer', this.stack, msg);
    }
    bytes(b) {
        if (this.finished)
            throw this.err('buffer: finished');
        if (this.bitPos)
            throw this.err('writeBytes: ends with non-empty bit buffer');
        if (!isBytes(b))
            throw this.err(`writeBytes: expected Uint8Array, got ${typeof b}`);
        this.buffers.push(b);
        this.run = undefined;
        this.pos += b.length;
    }
    byte(b) {
        if (this.finished)
            throw this.err('buffer: finished');
        if (this.bitPos)
            throw this.err('writeByte: ends with non-empty bit buffer');
        if (!isNum(b) || b < 0 || b > 255)
            throw this.err(`writeByte: wrong value=${b}`);
        const pos = this.carve(1);
        this.chunk[pos] = b;
    }
    finish(clean = true) {
        if (this.finished)
            throw this.err('buffer: finished');
        if (this.bitPos)
            throw this.err('buffer: ends with non-empty bit buffer');
        const buffers = this.buffers;
        let sum = 0;
        for (let i = 0; i < buffers.length; i++) {
            const b = buffers[i];
            sum += isBytes(b) ? b.length : b.end - b.start;
        }
        for (let i = 0; i < this.ptrs.length; i++)
            sum += this.ptrs[i].buffer.length;
        const buf = new Uint8Array(sum);
        let pad = 0;
        for (let i = 0; i < buffers.length; i++) {
            const b = buffers[i];
            if (isBytes(b)) {
                buf.set(b, pad);
                pad += b.length;
            }
            else {
                buf.set(b.chunk.subarray(b.start, b.end), pad);
                pad += b.end - b.start;
            }
        }
        for (let i = 0; i < this.ptrs.length; i++) {
            buf.set(this.ptrs[i].buffer, pad);
            pad += this.ptrs[i].buffer.length;
        }
        for (let pos = this.pos, i = 0; i < this.ptrs.length; i++) {
            const ptr = this.ptrs[i];
            buf.set(ptr.ptr.encode(pos), ptr.pos);
            pos += ptr.buffer.length;
        }
        if (clean) {
            for (const c of this.chunks)
                c.fill(0);
            this.chunks = [];
            this.chunk = undefined;
            this.chunkView = undefined;
            this.chunkPos = 0;
            this.run = undefined;
            this.buffers = [];
            for (const p of this.ptrs)
                p.buffer.fill(0);
            this.ptrs = [];
            this.finished = true;
            this.bitBuf = 0;
        }
        return buf;
    }
    bits(value, bits) {
        if (this.finished)
            throw this.err('buffer: finished');
        if (!isNum(bits) || bits < 0)
            throw this.err(`writeBits: wrong length=${bits}`);
        if (bits > 32)
            throw this.err('writeBits: cannot write more than 32 bits in single call');
        if (!isNum(value) || value < 0)
            throw this.err(`writeBits: wrong value=${value}`);
        if (value >= 2 ** bits)
            throw this.err(`writeBits: value (${value}) >= 2**bits (${bits})`);
        while (bits) {
            const take = Math.min(bits, 8 - this.bitPos);
            this.bitBuf = (this.bitBuf << take) | (value >> (bits - take));
            this.bitPos += take;
            bits -= take;
            value &= 2 ** bits - 1;
            if (this.bitPos === 8) {
                this.bitPos = 0;
                const pos = this.carve(1);
                this.chunk[pos] = this.bitBuf;
            }
        }
    }
}
const swapEndianness = (b) => Uint8Array.from(b).reverse();
function checkMinimalBigintBytes(value, le, signed, err) {
    if (!value.length)
        return;
    const b = le ? swapEndianness(value) : value;
    const fail = () => {
        throw err('bigint: non-minimal encoding');
    };
    if (!signed) {
        if (b[0] === 0)
            fail();
        return;
    }
    if (b[0] === 0 && (b.length === 1 || (b[1] & 128) === 0))
        fail();
    if (b.length > 1 && b[0] === 255 && (b[1] & 128) !== 0)
        fail();
}
function checkBounds(value, bits, signed) {
    if (signed) {
        if (bits <= _0n)
            throw new Error(`checkBounds: signed bits must be positive, got ${bits}`);
        const signBit = _2n ** (bits - _1n);
        if (value < -signBit || value >= signBit)
            throw new Error(`value out of signed bounds. Expected ${-signBit} <= ${value} < ${signBit}`);
    }
    else {
        const max = _2n ** bits;
        if (_0n > value || value >= max)
            throw new Error(`value out of unsigned bounds. Expected 0 <= ${value} < ${max}`);
    }
}
function _wrap(inner) {
    const _inner = inner;
    return {
        encodeStream: _inner.encodeStream,
        decodeStream: _inner.decodeStream,
        size: _inner.size,
        encode: (value) => {
            const w = new _Writer();
            _inner.encodeStream(w, value);
            return w.finish();
        },
        decode: (data, opts = {}) => {
            if (!isBytes(data))
                throw new TypeError(`decode: expected Uint8Array, got ${typeof data}`);
            const r = new _Reader(data, opts);
            const res = _inner.decodeStream(r);
            r.finish();
            return res;
        },
    };
}
export function validate(inner, fn) {
    if (!isCoder(inner))
        throw new TypeError(`validate: invalid inner value ${inner}`);
    if (typeof fn !== 'function')
        throw new TypeError('validate: fn should be function');
    return _wrap({
        size: inner.size,
        encodeStream: (w, value) => {
            let res;
            try {
                res = fn(value);
            }
            catch (e) {
                throw w.err(e);
            }
            inner.encodeStream(w, res);
        },
        decodeStream: (r) => {
            const res = inner.decodeStream(r);
            try {
                return fn(res);
            }
            catch (e) {
                throw r.err(e);
            }
        },
    });
}
export const wrap = (inner) => {
    const _inner = inner;
    if (!isPlainObject(_inner))
        throw new TypeError(`wrap: invalid inner value ${_inner}`);
    if (typeof _inner.encodeStream !== 'function')
        throw new TypeError('wrap: encodeStream should be function');
    if (typeof _inner.decodeStream !== 'function')
        throw new TypeError('wrap: decodeStream should be function');
    if (_inner.size !== undefined && (!isNum(_inner.size) || _inner.size < 0))
        throw new TypeError(`wrap: invalid size ${_inner.size}`);
    if (_inner.validate !== undefined && typeof _inner.validate !== 'function')
        throw new TypeError('wrap: validate should be function');
    const res = _wrap(_inner);
    return _inner.validate !== undefined ? validate(res, _inner.validate) : res;
};
const isBaseCoder = (elm) => isPlainObject(elm) && typeof elm.decode === 'function' && typeof elm.encode === 'function';
export function isCoder(elm) {
    return (isPlainObject(elm) &&
        isBaseCoder(elm) &&
        typeof elm.encodeStream === 'function' &&
        typeof elm.decodeStream === 'function' &&
        (elm.size === undefined || (isNum(elm.size) && elm.size >= 0)));
}
function dict() {
    return {
        encode: (from) => {
            if (!Array.isArray(from))
                throw new Error('array expected');
            const to = {};
            const seen = new Set();
            for (const item of from) {
                if (!Array.isArray(item) || item.length !== 2)
                    throw new Error(`array of two elements expected`);
                const name = item[0];
                const value = item[1];
                validateFieldName(name, 'dict: key');
                if (seen.has(name))
                    throw new Error(`key(${name}) appears twice in struct`);
                seen.add(name);
                to[name] = value;
            }
            return to;
        },
        decode: (to) => {
            if (!isPlainObject(to))
                throw new Error(`expected plain object, got ${to}`);
            for (const name in to)
                validateFieldName(name, 'dict: key');
            return Object.entries(to);
        },
    };
}
const numberBigint =   Object.freeze({
    encode: (from) => {
        if (typeof from !== 'bigint')
            throw new Error(`expected bigint, got ${typeof from}`);
        if (from > BigInt(Number.MAX_SAFE_INTEGER))
            throw new Error(`element bigger than MAX_SAFE_INTEGER=${from}`);
        if (from < BigInt(Number.MIN_SAFE_INTEGER))
            throw new Error(`element smaller than MIN_SAFE_INTEGER=${from}`);
        return Number(from);
    },
    decode: (to) => {
        if (!isNum(to))
            throw new Error('element is not a safe integer');
        return BigInt(to);
    },
});
function tsEnum(e) {
    if (!isPlainObject(e))
        throw new Error('plain object expected');
    return {
        encode: (from) => {
            if (!isNum(from) || !(from in e))
                throw new Error(`wrong value ${from}`);
            return e[from];
        },
        decode: (to) => {
            if (typeof to !== 'string')
                throw new Error(`wrong value ${typeof to}`);
            const value = e[to];
            if (!hasOwn(e, to) || !isNum(value))
                throw new Error(`wrong value ${to}`);
            return value;
        },
    };
}
function decimal(precision, round = false) {
    if (!isNum(precision) || precision < 0)
        throw new Error(`decimal/precision: wrong value ${precision}`);
    if (typeof round !== 'boolean')
        throw new Error(`decimal/round: expected boolean, got ${typeof round}`);
    const decimalMask = _10n ** BigInt(precision);
    return {
        encode: (from) => {
            if (typeof from !== 'bigint')
                throw new Error(`expected bigint, got ${typeof from}`);
            let s = (from < _0n ? -from : from).toString(10);
            let sep = s.length - precision;
            if (sep < 0) {
                s = s.padStart(s.length - sep, '0');
                sep = 0;
            }
            let i = s.length - 1;
            for (; i >= sep && s[i] === '0'; i--)
                ;
            let int = s.slice(0, sep);
            let frac = s.slice(sep, i + 1);
            if (!int)
                int = '0';
            if (from < _0n)
                int = '-' + int;
            if (!frac)
                return int;
            return `${int}.${frac}`;
        },
        decode: (to) => {
            if (typeof to !== 'string')
                throw new Error(`expected string, got ${typeof to}`);
            let neg = false;
            if (to.startsWith('-')) {
                neg = true;
                to = to.slice(1);
            }
            if (!/^(0|[1-9]\d*)(\.\d+)?$/.test(to))
                throw new Error(`wrong string value=${to}`);
            let sep = to.indexOf('.');
            sep = sep === -1 ? to.length : sep;
            const intS = to.slice(0, sep);
            const fracS = to.slice(sep + 1).replace(/0+$/, '');
            const int = BigInt(intS) * decimalMask;
            if (!round && fracS.length > precision) {
                throw new Error(`fractional part cannot be represented with this precision (num=${to}, prec=${precision})`);
            }
            const fracLen = Math.min(fracS.length, precision);
            const frac = BigInt(fracS.slice(0, fracLen)) * _10n ** BigInt(precision - fracLen);
            const value = int + frac;
            if (neg && value === _0n)
                throw new Error(`negative zero is not allowed`);
            return neg ? -value : value;
        },
    };
}
function match(lst) {
    if (!Array.isArray(lst))
        throw new Error(`expected array, got ${typeof lst}`);
    for (const i of lst)
        if (!isBaseCoder(i))
            throw new Error(`wrong base coder ${i}`);
    return {
        encode: (from) => {
            for (const c of lst) {
                let elm;
                try {
                    elm = c.encode(from);
                }
                catch {
                    continue;
                }
                if (elm !== undefined)
                    return elm;
            }
            throw new Error(`match/encode: cannot find match in ${from}`);
        },
        decode: (to) => {
            for (const c of lst) {
                let elm;
                try {
                    elm = c.decode(to);
                }
                catch {
                    continue;
                }
                if (elm !== undefined)
                    return elm;
            }
            throw new Error(`match/decode: cannot find match in ${to}`);
        },
    };
}
const reverse = (coder) => {
    if (!isBaseCoder(coder))
        throw new Error('BaseCoder expected');
    return { encode: (to) => coder.decode(to), decode: (from) => coder.encode(from) };
};
export const coders =   Object.freeze({ dict, numberBigint, tsEnum, decimal, match, reverse });
export const bits = (len) => {
    if (!isNum(len) || len < 0 || len > 32)
        throw new Error(`bits: wrong length ${len} (${typeof len})`);
    return wrap({
        encodeStream: (w, value) => w.bits(value, len),
        decodeStream: (r) => r.bits(len),
        validate: (value) => {
            if (!isNum(value))
                throw new Error(`bits: wrong value ${value}`);
            return value;
        },
    });
};
export const bigint = (size, le = false, signed = false, sized = true, minimal = false) => {
    if (!isNum(size) || size <= 0)
        throw new Error(`bigint/size: wrong value ${size}`);
    if (typeof le !== 'boolean')
        throw new Error(`bigint/le: expected boolean, got ${typeof le}`);
    if (typeof signed !== 'boolean')
        throw new Error(`bigint/signed: expected boolean, got ${typeof signed}`);
    if (typeof sized !== 'boolean')
        throw new Error(`bigint/sized: expected boolean, got ${typeof sized}`);
    if (typeof minimal !== 'boolean')
        throw new Error(`bigint/minimal: expected boolean, got ${typeof minimal}`);
    const bLen = BigInt(size);
    const signBit = _2n ** (_8n * bLen - _1n);
    return wrap({
        size: sized ? size : undefined,
        encodeStream: (w, value) => {
            const zero = value === _0n;
            if (signed && value < 0)
                value = value | signBit;
            let res = new Uint8Array(size);
            for (let i = size - 1; i >= 0; i--) {
                res[i] = Number(value & _255n);
                value >>= _8n;
            }
            if (!sized) {
                let pos = 0;
                if (signed) {
                    for (; pos < res.length - 1; pos++) {
                        const next = res[pos + 1];
                        if (res[pos] === 0 && (next & 128) === 0)
                            continue;
                        if (res[pos] === 255 && (next & 128) !== 0)
                            continue;
                        break;
                    }
                    res = zero ? res.subarray(res.length) : res.subarray(pos);
                }
                else {
                    for (; pos < res.length; pos++)
                        if (res[pos] !== 0)
                            break;
                    res = res.subarray(pos);
                }
            }
            w.bytes(le ? res.reverse() : res);
        },
        decodeStream: (r) => {
            const value = r.bytes(sized ? size : Math.min(size, r.leftBytes));
            if (!sized && minimal)
                checkMinimalBigintBytes(value, le, signed, (msg) => r.err(msg));
            let res = _0n;
            if (le)
                for (let i = value.length - 1; i >= 0; i--)
                    res = (res << _8n) | BigInt(value[i]);
            else
                for (let i = 0; i < value.length; i++)
                    res = (res << _8n) | BigInt(value[i]);
            const sBit = sized || !value.length ? signBit : _2n ** (_8n * BigInt(value.length) - _1n);
            if (signed && res & sBit)
                res = (res ^ sBit) - sBit;
            return res;
        },
        validate: (value) => {
            if (typeof value !== 'bigint')
                throw new Error(`bigint: invalid value: ${value}`);
            checkBounds(value, _8n * bLen, !!signed);
            return value;
        },
    });
};
export const U256LE =   Object.freeze(
  bigint(32, true));
export const U256BE =   Object.freeze(
  bigint(32, false));
export const I256LE =   Object.freeze(
  bigint(32, true, true));
export const I256BE =   Object.freeze(
  bigint(32, false, true));
export const U128LE =   Object.freeze(
  bigint(16, true));
export const U128BE =   Object.freeze(
  bigint(16, false));
export const I128LE =   Object.freeze(
  bigint(16, true, true));
export const I128BE =   Object.freeze(
  bigint(16, false, true));
export const U64LE =   Object.freeze(
  bigint(8, true));
export const U64BE =   Object.freeze(
  bigint(8, false));
export const I64LE =   Object.freeze(
  bigint(8, true, true));
export const I64BE =   Object.freeze(
  bigint(8, false, true));
export const int = (size, le = false, signed = false, sized = true, minimal = false) => {
    if (!isNum(size) || size <= 0)
        throw new Error(`int/size: wrong value ${size}`);
    if (typeof le !== 'boolean')
        throw new Error(`int/le: expected boolean, got ${typeof le}`);
    if (typeof signed !== 'boolean')
        throw new Error(`int/signed: expected boolean, got ${typeof signed}`);
    if (typeof sized !== 'boolean')
        throw new Error(`int/sized: expected boolean, got ${typeof sized}`);
    if (typeof minimal !== 'boolean')
        throw new Error(`int/minimal: expected boolean, got ${typeof minimal}`);
    if (size > 6)
        throw new Error('int supports size up to 6 bytes (48 bits): use bigints instead');
    return apply(bigint(size, le, signed, sized, minimal), coders.numberBigint);
};
const view = (len, opts) => wrap({
    size: len,
    encodeStream: (w, value) => w.writeView(len, (view, pos) => opts.write(view, pos, value)),
    decodeStream: (r) => r.readView(len, opts.read),
    validate: (value) => {
        if (typeof value !== 'number')
            throw new TypeError(`viewCoder: expected number, got ${typeof value}`);
        if (opts.validate)
            opts.validate(value);
        return value;
    },
});
const intView = (len, signed, opts) => {
    const bits = len * 8;
    const signBit = 2 ** (bits - 1);
    const validateSigned = (value) => {
        if (!isNum(value))
            throw new TypeError(`sintView: value is not safe integer: ${value}`);
        if (value < -signBit || value >= signBit) {
            throw new RangeError(`sintView: value out of bounds. Expected ${-signBit} <= ${value} < ${signBit}`);
        }
    };
    const maxVal = 2 ** bits;
    const validateUnsigned = (value) => {
        if (!isNum(value))
            throw new TypeError(`uintView: value is not safe integer: ${value}`);
        if (0 > value || value >= maxVal) {
            throw new RangeError(`uintView: value out of bounds. Expected 0 <= ${value} < ${maxVal}`);
        }
    };
    return view(len, {
        write: opts.write,
        read: opts.read,
        validate: signed ? validateSigned : validateUnsigned,
    });
};
export const U32LE =   Object.freeze(
  intView(4, false, {
    read: (view, pos) => view.getUint32(pos, true),
    write: (view, pos, value) => view.setUint32(pos, value, true),
}));
export const U32BE =   Object.freeze(
  intView(4, false, {
    read: (view, pos) => view.getUint32(pos, false),
    write: (view, pos, value) => view.setUint32(pos, value, false),
}));
export const I32LE =   Object.freeze(
  intView(4, true, {
    read: (view, pos) => view.getInt32(pos, true),
    write: (view, pos, value) => view.setInt32(pos, value, true),
}));
export const I32BE =   Object.freeze(
  intView(4, true, {
    read: (view, pos) => view.getInt32(pos, false),
    write: (view, pos, value) => view.setInt32(pos, value, false),
}));
export const U16LE =   Object.freeze(
  intView(2, false, {
    read: (view, pos) => view.getUint16(pos, true),
    write: (view, pos, value) => view.setUint16(pos, value, true),
}));
export const U16BE =   Object.freeze(
  intView(2, false, {
    read: (view, pos) => view.getUint16(pos, false),
    write: (view, pos, value) => view.setUint16(pos, value, false),
}));
export const I16LE =   Object.freeze(
  intView(2, true, {
    read: (view, pos) => view.getInt16(pos, true),
    write: (view, pos, value) => view.setInt16(pos, value, true),
}));
export const I16BE =   Object.freeze(
  intView(2, true, {
    read: (view, pos) => view.getInt16(pos, false),
    write: (view, pos, value) => view.setInt16(pos, value, false),
}));
export const U8 =   Object.freeze(
  intView(1, false, {
    read: (view, pos) => view.getUint8(pos),
    write: (view, pos, value) => view.setUint8(pos, value),
}));
export const I8 =   Object.freeze(
  intView(1, true, {
    read: (view, pos) => view.getInt8(pos),
    write: (view, pos, value) => view.setInt8(pos, value),
}));
const canonicalNaN = (len, le) => {
    const buf = new Uint8Array(len);
    const v = createView(buf);
    if (len === 4)
        v.setFloat32(0, NaN, le);
    else
        v.setFloat64(0, NaN, le);
    return buf;
};
const f32 = (le = false) => {
    const nan = canonicalNaN(4, le);
    const nanBits = createView(nan).getUint32(0, le);
    return wrap({
        size: 4,
        encodeStream: (w, value) => {
            if (Number.isNaN(value))
                return w.bytes(nan);
            return w.writeView(4, (view, pos) => view.setFloat32(pos, value, le));
        },
        decodeStream: (r) => {
            const _r = r;
            return _r.readView(4, (view, pos) => {
                const value = view.getFloat32(pos, le);
                if (Number.isNaN(value) && view.getUint32(pos, le) !== nanBits)
                    throw _r.err('f32: non-canonical NaN');
                return value;
            });
        },
        validate: (value) => {
            if (typeof value !== 'number')
                throw new TypeError(`viewCoder: expected number, got ${typeof value}`);
            if (Math.fround(value) !== value && !Number.isNaN(value))
                throw new Error(`f32: wrong value=${value}`);
            return value;
        },
    });
};
const f64 = (le = false) => {
    const nan = canonicalNaN(8, le);
    const nanLeft = createView(nan).getUint32(0, le);
    const nanRight = createView(nan).getUint32(4, le);
    return wrap({
        size: 8,
        encodeStream: (w, value) => {
            if (Number.isNaN(value))
                return w.bytes(nan);
            return w.writeView(8, (view, pos) => view.setFloat64(pos, value, le));
        },
        decodeStream: (r) => {
            const _r = r;
            return _r.readView(8, (view, pos) => {
                const value = view.getFloat64(pos, le);
                if (Number.isNaN(value) &&
                    (view.getUint32(pos, le) !== nanLeft || view.getUint32(pos + 4, le) !== nanRight))
                    throw _r.err('f64: non-canonical NaN');
                return value;
            });
        },
        validate: (value) => {
            if (typeof value !== 'number')
                throw new TypeError(`viewCoder: expected number, got ${typeof value}`);
            return value;
        },
    });
};
export const F32BE =   Object.freeze(  f32(false));
export const F32LE =   Object.freeze(  f32(true));
export const F64BE =   Object.freeze(  f64(false));
export const F64LE =   Object.freeze(  f64(true));
export const bool =   Object.freeze(
  wrap({
    size: 1,
    encodeStream: (w, value) => w.byte(value ? 1 : 0),
    decodeStream: (r) => {
        const value = r.byte();
        if (value !== 0 && value !== 1)
            throw r.err(`bool: invalid value ${value}`);
        return value === 1;
    },
    validate: (value) => {
        if (typeof value !== 'boolean')
            throw new TypeError(`bool: invalid value ${value}`);
        return value;
    },
}));
const createBytes = (len, le = false) => {
    if (typeof le !== 'boolean')
        throw new TypeError(`bytes/le: expected boolean, got ${typeof le}`);
    const _length = lengthCoder(len);
    const _isb = isBytes(len);
    const terminator = _isb ? Uint8Array.from(len) : undefined;
    const findTerminator = terminator && terminator.length ? createFindBytes(terminator) : undefined;
    return wrap({
        size: typeof len === 'number' ? len : undefined,
        encodeStream: (w, value) => {
            if (!_isb)
                _length.encodeStream(w, value.length);
            w.bytes((le ? swapEndianness(value) : value));
            if (terminator)
                w.bytes(terminator);
        },
        decodeStream: (r) => {
            let bytes;
            if (terminator) {
                const tPos = r.find(terminator);
                if (tPos === undefined)
                    throw r.err(`bytes: cannot find terminator`);
                bytes = r.bytes(tPos - r.pos);
                r.bytes(terminator.length);
            }
            else {
                bytes = r.bytes(len === null ? r.leftBytes : _length.decodeStream(r));
            }
            return (le ? swapEndianness(bytes) : bytes);
        },
        validate: (value) => {
            if (!isBytes(value))
                throw new TypeError(`bytes: invalid value ${value}`);
            if (findTerminator) {
                const data = le ? swapEndianness(value) : value;
                if (findTerminator(data) !== undefined)
                    throw new Error('bytes: value contains terminator');
            }
            return value;
        },
    });
};
export { createBytes as bytes, createHex as hex };
export function prefix(len, inner) {
    if (!isCoder(inner))
        throw new TypeError(`prefix: invalid inner value ${inner}`);
    return apply(createBytes(len), reverse(inner));
}
export const string = (len, le = false) => validate(apply(createBytes(len, le), utf8), (value) => {
    if (typeof value !== 'string')
        throw new Error(`expected string, got ${typeof value}`);
    return value;
});
export const cstring =   Object.freeze(
  string(NULL));
const createHex = (len, options = { isLE: false, with0x: false }) => {
    const isLE = options.isLE === undefined ? false : options.isLE;
    const prefix = options.with0x === undefined ? false : options.with0x;
    if (typeof isLE !== 'boolean')
        throw new Error(`hex/isLE: expected boolean, got ${typeof isLE}`);
    if (typeof prefix !== 'boolean')
        throw new Error(`hex/with0x: expected boolean, got ${typeof prefix}`);
    let inner = apply(createBytes(len, isLE), baseHex);
    if (prefix) {
        inner = apply(inner, {
            encode: (value) => `0x${value}`,
            decode: (value) => {
                if (!value.startsWith('0x'))
                    throw new Error('hex(with0x=true).encode input should start with 0x');
                return value.slice(2);
            },
        });
    }
    return inner;
};
export function apply(inner, base) {
    if (!isCoder(inner))
        throw new TypeError(`apply: invalid inner value ${inner}`);
    if (!isBaseCoder(base))
        throw new TypeError(`apply: invalid base value ${base}`);
    return wrap({
        size: inner.size,
        encodeStream: (w, value) => {
            let innerValue;
            try {
                innerValue = base.decode(value);
            }
            catch (e) {
                throw w.err('' + e);
            }
            return inner.encodeStream(w, innerValue);
        },
        decodeStream: (r) => {
            const innerValue = inner.decodeStream(r);
            try {
                return base.encode(innerValue);
            }
            catch (e) {
                throw r.err('' + e);
            }
        },
    });
}
export function lazy(fn) {
    if (typeof fn !== 'function')
        throw new TypeError(`lazy: expected function, got ${typeof fn}`);
    return wrap({
        encodeStream: (w, value) => fn().encodeStream(w, value),
        decodeStream: (r) => fn().decodeStream(r),
    });
}
export const flag = (flagValue, xor = false) => {
    if (!isBytes(flagValue))
        throw new TypeError(`flag/flagValue: expected Uint8Array, got ${typeof flagValue}`);
    if (flagValue.length === 0)
        throw new Error('flag/flagValue: empty marker');
    if (typeof xor !== 'boolean')
        throw new TypeError(`flag/xor: expected boolean, got ${typeof xor}`);
    const marker = Uint8Array.from(flagValue);
    return wrap({
        size: undefined,
        encodeStream: (w, value) => {
            if (!!value !== xor)
                w.bytes(marker);
        },
        decodeStream: (r) => {
            let hasFlag = r.leftBytes >= marker.length;
            if (hasFlag) {
                hasFlag = equalBytes(r.bytes(marker.length, true), marker);
                if (hasFlag)
                    r.bytes(marker.length);
            }
            return hasFlag !== xor;
        },
        validate: (value) => {
            if (value !== undefined && typeof value !== 'boolean')
                throw new Error(`flag: expected boolean value or undefined, got ${typeof value}`);
            return value;
        },
    });
};
function validateDefaultSlot(r, value, def) {
    const valueObj = value !== null && typeof value === 'object' && !isBytes(value);
    const defObj = def !== null && typeof def === 'object' && !isBytes(def);
    const nan = typeof value === 'number' &&
        typeof def === 'number' &&
        Number.isNaN(value) &&
        Number.isNaN(def);
    if ((!valueObj || !defObj) && !equal(value, def) && !nan)
        throw r.err(`default: invalid value ${value} !== ${def}`);
}
export function flagged(path, inner, def) {
    if (typeof path !== 'string' && !isCoder(path))
        throw new TypeError(`flagged: wrong path=${path}`);
    if (!isCoder(inner))
        throw new TypeError(`flagged: invalid inner value ${inner}`);
    const hasDef = def !== undefined;
    return wrap({
        encodeStream: (w, value) => {
            if (typeof path === 'string') {
                if (Path.resolve(w.stack, path))
                    inner.encodeStream(w, value);
                else if (hasDef)
                    inner.encodeStream(w, def);
            }
            else {
                const present = value !== undefined;
                path.encodeStream(w, present);
                if (present)
                    inner.encodeStream(w, value);
                else if (hasDef)
                    inner.encodeStream(w, def);
            }
        },
        decodeStream: (r) => {
            let hasFlag = false;
            if (typeof path === 'string')
                hasFlag = !!Path.resolve(r.stack, path);
            else
                hasFlag = path.decodeStream(r);
            if (hasFlag)
                return inner.decodeStream(r);
            else if (hasDef)
                validateDefaultSlot(r, inner.decodeStream(r), def);
            return;
        },
    });
}
export function optional(flag, inner, def) {
    if (!isCoder(flag) || !isCoder(inner))
        throw new TypeError(`optional: invalid flag or inner value flag=${flag} inner=${inner}`);
    const hasDef = def !== undefined;
    return wrap({
        size: hasDef && flag.size !== undefined && inner.size !== undefined
            ? flag.size + inner.size
            : undefined,
        encodeStream: (w, value) => {
            const present = value !== undefined;
            flag.encodeStream(w, present);
            if (present)
                inner.encodeStream(w, value);
            else if (hasDef)
                inner.encodeStream(w, def);
        },
        decodeStream: (r) => {
            if (flag.decodeStream(r))
                return inner.decodeStream(r);
            else if (hasDef)
                validateDefaultSlot(r, inner.decodeStream(r), def);
            return;
        },
    });
}
export function magic(inner, constant, check = true) {
    if (!isCoder(inner))
        throw new TypeError(`magic: invalid inner value ${inner}`);
    if (typeof check !== 'boolean')
        throw new TypeError(`magic: expected boolean, got ${typeof check}`);
    return wrap({
        size: inner.size,
        encodeStream: (w, _value) => inner.encodeStream(w, constant),
        decodeStream: (r) => {
            const value = inner.decodeStream(r);
            const valueObj = value !== null && typeof value === 'object' && !isBytes(value);
            const constantObj = constant !== null && typeof constant === 'object' && !isBytes(constant);
            const canCompare = !valueObj || !constantObj;
            if (check && canCompare && !equal(value, constant)) {
                throw r.err(`magic: invalid value: ${value} !== ${constant}`);
            }
            return;
        },
        validate: (value) => {
            if (value !== undefined)
                throw new Error(`magic: wrong value=${typeof value}`);
            return value;
        },
    });
}
export const magicBytes = (constant) => {
    if (typeof constant !== 'string' && !isBytes(constant))
        throw new TypeError(`magicBytes: expected Uint8Array or string, got ${typeof constant}`);
    const c = typeof constant === 'string' ? utf8.decode(constant) : Uint8Array.from(constant);
    return magic(createBytes(c.length), c);
};
export function constant(c) {
    return wrap({
        size: 0,
        encodeStream: (_w, value) => {
            if (value !== c)
                throw new TypeError(`constant: invalid value ${value} (exp: ${c})`);
        },
        decodeStream: (_r) => c,
    });
}
function sizeof(fields) {
    let size = 0;
    for (const f of fields) {
        if (f.size === undefined)
            return;
        if (!isNum(f.size))
            throw new Error(`sizeof: wrong element size=${f.size}`);
        size += f.size;
    }
    return size;
}
export function struct(fields) {
    if (!isPlainObject(fields))
        throw new TypeError(`struct: expected plain object, got ${fields}`);
    const coders = [];
    for (const name in fields) {
        validateFieldName(name, 'struct: field');
        if (!isCoder(fields[name]))
            throw new TypeError(`struct: field ${name} is not CoderType`);
        coders.push(fields[name]);
    }
    return wrap({
        size: sizeof(coders),
        encodeStream: (w, value) => {
            const _w = w;
            _w.pushObj(value, () => {
                for (const name in fields) {
                    _w.enterField(name);
                    fields[name].encodeStream(w, value[name]);
                    _w.exitField();
                }
            });
        },
        decodeStream: (r) => {
            const res = {};
            const _r = r;
            _r.pushObj(res, () => {
                for (const name in fields) {
                    _r.enterField(name);
                    res[name] = fields[name].decodeStream(r);
                    _r.exitField();
                }
            });
            return res;
        },
        validate: (value) => {
            if (typeof value !== 'object' || value === null)
                throw new Error(`struct: invalid value ${value}`);
            return value;
        },
    });
}
export function tuple(fields) {
    if (!Array.isArray(fields))
        throw new TypeError(`Packed.Tuple: got ${typeof fields} instead of array`);
    for (let i = 0; i < fields.length; i++) {
        if (!isCoder(fields[i]))
            throw new TypeError(`tuple: field ${i} is not CoderType`);
    }
    return wrap({
        size: sizeof(fields),
        encodeStream: (w, value) => {
            if (!Array.isArray(value))
                throw w.err(`tuple: invalid value ${value}`);
            const _w = w;
            _w.pushObj(value, () => {
                for (let i = 0; i < fields.length; i++) {
                    _w.enterField(i);
                    fields[i].encodeStream(w, value[i]);
                    _w.exitField();
                }
            });
        },
        decodeStream: (r) => {
            const res = [];
            const _r = r;
            _r.pushObj(res, () => {
                for (let i = 0; i < fields.length; i++) {
                    _r.enterField(i);
                    res.push(fields[i].decodeStream(r));
                    _r.exitField();
                }
            });
            return res;
        },
        validate: (value) => {
            if (!Array.isArray(value))
                throw new Error(`tuple: invalid value ${value}`);
            if (value.length !== fields.length)
                throw new Error(`tuple: wrong length=${value.length}, expected ${fields.length}`);
            return value;
        },
    });
}
export function array(len, inner) {
    if (!isCoder(inner))
        throw new TypeError(`array: invalid inner value ${inner}`);
    const terminator = isBytes(len) ? Uint8Array.from(len) : undefined;
    const _length = lengthCoder(typeof len === 'string' ? `../${len}` : terminator || len);
    if (len === null && inner.size === 0)
        throw new Error('array: null length cannot use zero-size inner');
    if ((isCoder(len) || typeof len === 'string') && inner.size === 0)
        throw new Error('array: dynamic length cannot use zero-size inner');
    return wrap({
        size: typeof len === 'number' && inner.size !== undefined ? len * inner.size : undefined,
        encodeStream: (w, value) => {
            const _w = w;
            _w.pushObj(value, () => {
                if (!terminator)
                    _length.encodeStream(w, value.length);
                for (let i = 0; i < value.length; i++) {
                    _w.enterField(i);
                    const elm = value[i];
                    const startPos = _w.pos;
                    inner.encodeStream(w, elm);
                    if (terminator && terminator.length <= _w.pos - startPos) {
                        const data = _w.finish(false).subarray(startPos, _w.pos);
                        if (equalBytes(data.subarray(0, terminator.length), terminator))
                            throw _w.err(`array: inner element encoding same as separator. elm=${elm} data=${data}`);
                    }
                    _w.exitField();
                }
            });
            if (terminator)
                w.bytes(terminator);
        },
        decodeStream: (r) => {
            const res = [];
            const _r = r;
            _r.pushObj(res, () => {
                if (len === null) {
                    for (let i = 0; !r.isEnd(); i++) {
                        _r.enterField(i);
                        const progress = _r.progress();
                        res.push(inner.decodeStream(r));
                        if (_r.progress() === progress)
                            throw r.err('array: inner decoder did not consume input');
                        _r.exitField();
                        if (inner.size && r.leftBytes < inner.size)
                            break;
                    }
                }
                else if (terminator) {
                    for (let i = 0;; i++) {
                        if (equalBytes(r.bytes(terminator.length, true), terminator)) {
                            r.bytes(terminator.length);
                            break;
                        }
                        _r.enterField(i);
                        const progress = _r.progress();
                        res.push(inner.decodeStream(r));
                        if (_r.progress() === progress)
                            throw r.err('array: inner decoder did not consume input');
                        _r.exitField();
                    }
                }
                else {
                    _r.enterField('arrayLen');
                    const length = _length.decodeStream(r);
                    _r.exitField();
                    if (inner.size && length * inner.size > r.leftBytes)
                        throw r.err(`array: length=${length} elements of size=${inner.size} exceed ${r.leftBytes} bytes left`);
                    for (let i = 0; i < length; i++) {
                        _r.enterField(i);
                        res.push(inner.decodeStream(r));
                        _r.exitField();
                    }
                }
            });
            return res;
        },
        validate: (value) => {
            if (!Array.isArray(value))
                throw new Error(`array: invalid value ${value}`);
            return value;
        },
    });
}
export function map(inner, variants) {
    if (!isCoder(inner))
        throw new TypeError(`map: invalid inner value ${inner}`);
    if (!isPlainObject(variants))
        throw new TypeError(`map: variants should be plain object`);
    const variantValues = new Map();
    const variantNames = new Map();
    const primitiveTypes = ['string', 'number', 'bigint', 'boolean', 'undefined', 'null'];
    for (const k in variants) {
        const value = variants[k];
        if (!primitiveTypes.includes(value === null ? 'null' : typeof value))
            throw new TypeError(`map: variant ${k} should be primitive`);
        if (variantNames.has(value))
            throw new Error(`map: duplicate value for ${k} and ${variantNames.get(value)}`);
        variantValues.set(k, value);
        variantNames.set(value, k);
    }
    return wrap({
        size: inner.size,
        encodeStream: (w, value) => {
            if (!variantValues.has(value))
                throw w.err(`Map: unknown variant: ${value}`);
            inner.encodeStream(w, variantValues.get(value));
        },
        decodeStream: (r) => {
            const variant = inner.decodeStream(r);
            const name = variantNames.get(variant);
            if (name === undefined)
                throw r.err(`Enum: unknown value: ${variant} ${Array.from(variantNames.keys())}`);
            return name;
        },
        validate: (value) => {
            if (typeof value !== 'string')
                throw new Error(`map: invalid value ${value}`);
            if (!variantValues.has(value))
                throw new Error(`Map: unknown variant: ${value}`);
            return value;
        },
    });
}
export function tag(tag, variants) {
    if (!isCoder(tag))
        throw new TypeError(`tag: invalid tag value ${tag}`);
    if (!isPlainObject(variants))
        throw new TypeError(`tag: variants should be plain object`);
    const variantCoders = new Map();
    for (const name in variants) {
        if (!isCoder(variants[name]))
            throw new TypeError(`tag: variant ${name} is not CoderType`);
        variantCoders.set(name, variants[name]);
        const num = Number(name);
        if (isNum(num) && String(num) === name)
            variantCoders.set(num, variants[name]);
    }
    let size;
    let dataSize;
    let dynamic = tag.size === undefined;
    for (const name in variants) {
        const cur = variants[name].size;
        if (cur === undefined || (dataSize !== undefined && cur !== dataSize))
            dynamic = true;
        dataSize = cur;
    }
    if (!dynamic && dataSize !== undefined)
        size = tag.size + dataSize;
    return wrap({
        size,
        encodeStream: (w, value) => {
            const { TAG, data } = value;
            const dataType = variantCoders.get(TAG);
            if (!dataType)
                throw w.err(`Tag: invalid tag ${TAG.toString()}`);
            tag.encodeStream(w, TAG);
            dataType.encodeStream(w, data);
        },
        decodeStream: (r) => {
            const TAG = tag.decodeStream(r);
            const dataType = variantCoders.get(TAG);
            if (!dataType)
                throw r.err(`Tag: invalid tag ${TAG}`);
            return { TAG, data: dataType.decodeStream(r) };
        },
        validate: (value) => {
            const { TAG } = value;
            const dataType = variantCoders.get(TAG);
            if (!dataType)
                throw new Error(`Tag: invalid tag ${TAG.toString()}`);
            return value;
        },
    });
}
export function mappedTag(tagCoder, variants) {
    if (!isCoder(tagCoder))
        throw new TypeError(`mappedTag: invalid tag value ${tagCoder}`);
    if (!isPlainObject(variants))
        throw new TypeError(`mappedTag: variants should be plain object`);
    const mapValue = new Map();
    const tagValue = new Map();
    for (const key in variants) {
        const v = variants[key];
        mapValue.set(key, v[0]);
        tagValue.set(key, v[1]);
    }
    const mapped = Object.fromEntries(mapValue);
    const tagged = Object.fromEntries(tagValue);
    return tag(map(tagCoder, mapped), tagged);
}
export function bitset(names, pad = false, strict = true) {
    if (typeof pad !== 'boolean')
        throw new TypeError(`bitset/pad: expected boolean, got ${typeof pad}`);
    if (typeof strict !== 'boolean')
        throw new TypeError(`bitset/strict: expected boolean, got ${typeof strict}`);
    if (!Array.isArray(names))
        throw new TypeError('bitset/names: expected array');
    const nameSet = new Set();
    for (const name of names) {
        if (typeof name !== 'string')
            throw new TypeError('bitset/names: expected array of strings');
        if (strict && nameSet.has(name))
            throw new Error(`bitset/names: duplicate name ${name}`);
        validateFieldName(name, 'bitset/names: name');
        nameSet.add(name);
    }
    return wrap({
        size: pad || names.length % 8 === 0 ? Math.ceil(names.length / 8) : undefined,
        encodeStream: (w, value) => {
            const vals = value;
            for (let i = 0; i < names.length; i++)
                w.bits(hasOwn(vals, names[i]) ? +vals[names[i]] : 0, 1);
            if (pad && names.length % 8)
                w.bits(0, 8 - (names.length % 8));
        },
        decodeStream: (r) => {
            const out = {};
            for (let i = 0; i < names.length; i++)
                out[names[i]] = !!r.bits(1);
            if (pad && names.length % 8) {
                const padding = r.bits(8 - (names.length % 8));
                if (strict && padding)
                    throw r.err('bitset: non-zero padding bits');
            }
            return out;
        },
        validate: (value) => {
            if (!isPlainObject(value))
                throw new Error(`bitset: invalid value ${value}`);
            const vals = value;
            for (const name of names) {
                if (!hasOwn(vals, name))
                    continue;
                if (typeof vals[name] !== 'boolean')
                    throw new Error(`bitset: expected boolean for ${name}`);
            }
            return value;
        },
    });
}
export const ZeroPad = (_) => 0;
function padLength(blockSize, len) {
    if (!isNum(len) || len < 0)
        throw new Error(`padLength: wrong length=${len}`);
    if (len % blockSize === 0)
        return 0;
    return blockSize - (len % blockSize);
}
function padByte(label, padFn, i, err) {
    const value = padFn(i);
    if (!isNum(value) || value < 0 || value > 255)
        throw err(`${label}: wrong padding byte at ${i}: ${value}`);
    return value;
}
function writePadding(label, w, padFn, len) {
    for (let i = 0; i < len; i++)
        w.byte(padByte(label, padFn, i, (msg) => w.err(msg)));
}
function checkPadding(label, r, padFn, len) {
    const padding = r.bytes(len);
    for (let i = 0; i < padding.length; i++) {
        const expected = padByte(label, padFn, i, (msg) => r.err(msg));
        if (padding[i] !== expected)
            throw r.err(`${label}: invalid padding byte at ${i}: ${padding[i]} !== ${expected}`);
    }
}
export function padLeft(blockSize, inner, padFn) {
    if (!isNum(blockSize) || blockSize <= 0)
        throw new TypeError(`padLeft: wrong blockSize=${blockSize}`);
    if (!isCoder(inner))
        throw new TypeError(`padLeft: invalid inner value ${inner}`);
    if (padFn !== undefined && typeof padFn !== 'function')
        throw new TypeError(`padLeft: wrong padFn=${typeof padFn}`);
    const _padFn = padFn || ZeroPad;
    if (inner.size === undefined)
        throw new Error('padLeft cannot have dynamic size');
    const size = inner.size;
    return wrap({
        size: size + padLength(blockSize, size),
        encodeStream: (w, value) => {
            const padBytes = padLength(blockSize, size);
            writePadding('padLeft', w, _padFn, padBytes);
            inner.encodeStream(w, value);
        },
        decodeStream: (r) => {
            checkPadding('padLeft', r, _padFn, padLength(blockSize, size));
            return inner.decodeStream(r);
        },
    });
}
export function padRight(blockSize, inner, padFn) {
    if (!isCoder(inner))
        throw new TypeError(`padRight: invalid inner value ${inner}`);
    if (!isNum(blockSize) || blockSize <= 0)
        throw new TypeError(`padRight: wrong blockSize=${blockSize}`);
    if (padFn !== undefined && typeof padFn !== 'function')
        throw new TypeError(`padRight: wrong padFn=${typeof padFn}`);
    const _padFn = padFn || ZeroPad;
    const size = inner.size;
    return wrap({
        size: size === undefined ? undefined : size + padLength(blockSize, size),
        encodeStream: (w, value) => {
            const _w = w;
            const pos = _w.pos;
            inner.encodeStream(w, value);
            const padBytes = padLength(blockSize, _w.pos - pos);
            writePadding('padRight', w, _padFn, padBytes);
        },
        decodeStream: (r) => {
            const start = r.pos;
            const res = inner.decodeStream(r);
            checkPadding('padRight', r, _padFn, padLength(blockSize, r.pos - start));
            return res;
        },
    });
}
export function pointer(ptr, inner, sized = false) {
    if (!isCoder(ptr))
        throw new TypeError(`pointer: invalid ptr value ${ptr}`);
    if (!isCoder(inner))
        throw new TypeError(`pointer: invalid inner value ${inner}`);
    if (typeof sized !== 'boolean')
        throw new TypeError(`pointer/sized: expected boolean, got ${typeof sized}`);
    if (!ptr.size)
        throw new Error('unsized pointer');
    return wrap({
        size: sized ? ptr.size : undefined,
        encodeStream: (w, value) => {
            const _w = w;
            const start = _w.pos;
            ptr.encodeStream(w, 0);
            _w.ptrs.push({ pos: start, ptr, buffer: inner.encode(value) });
        },
        decodeStream: (r) => {
            const ptrVal = ptr.decodeStream(r);
            r._enablePointers();
            return inner.decodeStream(r.offsetReader(ptrVal));
        },
    });
}
export const _TEST =   Object.freeze({
    _bitset: Bitset,
    _padLength: padLength,
    _findBytes: findBytes,
    _Reader,
    _Writer,
    Path,
});
