import { TextLineStream } from "@std/streams";

/**
 * @template T
 * @typedef {function(): T} SyncIO<T>
 */

/**
 * @template T
 * @typedef {function(): Promise<T>} IO<T>
 */

/**
 * @template L
 * @template R
 * @typedef {{type:"Left", error:L} | {type:"Right", value:R}} Either<L,R>
 */

/**
 * @template L
 * @template R
 * @param {R} right
 * @returns {Either<L,R>}
 */
export const ok = (right) => Object.freeze({ type: "Right", value: right });

/**
 * @template L
 * @template R
 * @param {L} left
 * @returns {Either<L,R>}
 */
export const err = (left) => Object.freeze({ type: "Left", error: left });

/** @type {function(string): Promise<Deno.FileInfo>} */
export const string2fstat = Deno.stat;

/** @type {function(Deno.FileInfo): function(string): Promise<Deno.FileInfo>} */
export const alt2string2fstat = (alt) => (filename) => {
  return string2fstat(filename).catch((_) => alt);
};

/** @typedef {function(Deno.FileInfo): SyncIO<void>} StatSinkIO */

/** @type {StatSinkIO} */
export const stat2console = (stat) => () => console.table(stat);

/** @type {function(Date): bigint} */
const date2bigint = (date) => {
  /** @type {number} */
  const ms = date.getTime();

  /** @type {bigint} */
  const bms = BigInt(ms);
  return bms * 1000n * 1000n;
};

/** @type {StatSinkIO} */
export const stat2console2info = (stat) => () => console.info(stat);

/** @type {function(Deno.FileInfo): number} */
const stat2number = (stat) => {
  if (stat.isBlockDevice ?? false) return 1;
  if (stat.isCharDevice ?? false) return 2;
  if (stat.isDirectory ?? false) return 3;
  if (stat.isFile ?? false) return 4;
  if (stat.isSymlink ?? false) return 7;
  return 0;
};

/** @typedef {Uint8Array<ArrayBuffer>} Bytes */

/** @type {function(Bytes): function(Deno.FileInfo): function(): void} */
export const stat2bin64 = (buf) => (stat) => () => {
  /** @type {ArrayBuffer} */
  const abuf = buf.buffer;

  /** @type {DataView} */
  const view = new DataView(abuf);

  view.setBigUint64(0, BigInt(stat.dev), true);
  view.setBigUint64(8, BigInt(stat.ino ?? 0), true);
  view.setUint8(16, stat2number(stat));
  view.setBigUint64(24, BigInt(stat.nlink ?? 0), true);
  view.setBigUint64(32, BigInt(stat.size), true);
  view.setBigUint64(40, date2bigint(stat.atime ?? new Date(0)), true);
  view.setBigUint64(48, date2bigint(stat.mtime ?? new Date(0)), true);
  view.setBigUint64(56, date2bigint(stat.ctime ?? new Date(0)), true);
};

/** @type {function(Bytes): SyncIO<void>} */
const bytes2stdoutFull = (bin) => () => {
  try {
    let tot = 0;
    while (true) {
      /** @type {boolean} */
      const notFull = tot < bin.length;

      /** @type {boolean} */
      const full = !notFull;

      if (full) return;

      /** @type {number} */
      const wcnt = Deno.stdout.writeSync(bin.subarray(tot));

      tot += wcnt;
    }
  } catch (e) {
    console.warn("unable to write the buf");
    console.warn(e);
  }
};

/** @type {function(Bytes): SyncIO<void>} */
const bin2stdout = (bin) => () => {
  bytes2stdoutFull(bin)();
};

/** @type {Readonly<Deno.FileInfo>} */
const finfoNoent = Object.freeze({
  isFile: false,
  isDirectory: false,
  isSymlink: false,
  size: 0,
  mtime: null,
  atime: null,
  birthtime: null,
  ctime: null,
  dev: 0,
  ino: null,
  mode: null,
  nlink: null,
  uid: null,
  gid: null,
  rdev: null,
  blksize: null,
  blocks: null,
  isBlockDevice: null,
  isCharDevice: null,
  isFifo: null,
  isSocket: null,
});

/** @type {function(Bytes): StatSinkIO} */
export const stat2bin2stdout = (buf) => {
  /** @type {function(Deno.FileInfo): SyncIO<void>} */
  const s2bin = stat2bin64(buf);

  return (stat) => () => {
    s2bin(stat)();
    bin2stdout(buf)();
  };
};

/** @type {function(StatSinkIO): IO<void>} */
export const stdin2names2stats2sink = (sink) => () =>
  Promise.resolve().then(async (_) => {
    /** @type {ReadableStream<string>} */
    const lines = Deno.stdin.readable
      .pipeThrough(new TextDecoderStream())
      .pipeThrough(new TextLineStream());

    /** @type {Deno.FileInfo} */
    const alt = finfoNoent;

    /** @type {function(string): Promise<Deno.FileInfo>} */
    const path2fstat = alt2string2fstat(alt);

    for await (const line of lines) {
      /** @type {Promise<Deno.FileInfo>} */
      const pstat = path2fstat(line);

      /** @type {Deno.FileInfo} */
      const stat = await pstat;

      /** @type {SyncIO<void>} */
      const iwrote = sink(stat);

      iwrote();
    }

    return Promise.resolve();
  });
