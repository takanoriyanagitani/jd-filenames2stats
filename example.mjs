import { stat2bin2stdout, stdin2names2stats2sink } from "./filenames2stats.mjs";

/** @import {IO} from "./filenames2stats.mjs" */
/** @import {StatSinkIO} from "./filenames2stats.mjs" */

/** @type {IO<void>} */
const mainIO = () =>
  Promise.resolve().then((_) => {
    const buf = new Uint8Array(64);

    /** @type {StatSinkIO} */
    const sink = stat2bin2stdout(buf);

    /** @type {IO<void>} */
    const iwrote = stdin2names2stats2sink(sink);

    /** @type {Promise<void>} */
    const pwrote = iwrote();
    return pwrote;
  });

mainIO().catch(console.error);
