#!/bin/zsh

ex1_dir() {
	ls -d .
}

ex2_noent() {
	echo I_AM_NOT_EXIST
}

names2bin2parsed() {
	cat /dev/stdin |
		deno --allow-read example.mjs | deno eval '
      const buf = new Uint8Array(64);
      Deno.stdin.readSync(buf);
      const view = new DataView(buf.buffer);

      const typ2name = new Map([
        [0, "unknown"],
        [1, "block device"],
        [2, "char device"],
        [3, "directory"],
        [4, "regular"],
        [5, "socket dgram"],
        [6, "socket stream"],
        [7, "sym link"],
      ]);

      console.table({
        dev: view.getBigUint64(0, true),
        ino: view.getBigUint64(8, true),
        typ: typ2name.get(view.getUint8(16)) ?? "unknown",
        lnk: view.getBigUint64(24, true),
        siz: view.getBigUint64(32, true),
        atm: view.getBigUint64(40, true),
        mtm: view.getBigUint64(48, true),
        ctm: view.getBigUint64(56, true),
      });
    '
}

echo dir to 64B to parsed
ex1_dir | names2bin2parsed
echo

echo noent to 64B to parsed
ex2_noent | names2bin2parsed
echo

#ls | deno --allow-read ./example.mjs | wc -c
