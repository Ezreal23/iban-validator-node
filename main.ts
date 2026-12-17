// Fastest Bulk IBAN Checksum Validator (ISO 13616 mod-97).
//
// One pass over the input bytes. Spaces are skipped and a-z upper-cased
// as they come. A line whose first two non-space characters are not both
// ASCII letters, or that breaks the pattern / length bounds, is answered
// at once and the rest of the line skipped with a native memchr
// (Buffer.indexOf), so junk lines cost almost nothing.
//
// For a line that stays clean, the checksum is accumulated only over the
// characters from position 4 on (the part that stays in front when the
// first four characters move to the end): digits append one decimal
// digit, letters append their two-digit value (A=10 .. Z=35). The
// running remainder is reduced mod 97 only once it passes 10^7, so the
// hot loop is a multiply-add per character with no division, no BigInt
// and no string building. At end of line the first four characters
// (LLDD, six expanded digits) are folded in with 10^6 mod 97 = 27:
//   total mod 97 = (tailRemainder * 27 + headValue) mod 97,
// and the IBAN is valid exactly when that is 1 and the stripped length
// is 15..34.
//
// Answers are written as raw bytes into a preallocated buffer that
// doubles if a test full of empty lines makes the output outgrow it.

import { readFileSync, writeFileSync, readdirSync } from "node:fs";

const inDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const name = readdirSync(inDir).find((f) => f.endsWith(".in"));
const buf = readFileSync(inDir + "/" + name);
const n = buf.length;

let out = Buffer.allocUnsafe(n + 65536);
let o = 0;
let i = 0;

while (i < n) {
  let c1 = 88; // 'X'
  let c2 = 88;
  let valid = 0;
  let eol = 0; // set once this line's LF (or EOF) is consumed

  // First non-space character of the line.
  while (i < n && buf[i] === 32) i++;
  if (i < n && buf[i] !== 10) {
    let a = buf[i];
    if (a >= 97 && a <= 122) a -= 32;
    if (a >= 65 && a <= 90) {
      // Second non-space character.
      let j = i + 1;
      while (j < n && buf[j] === 32) j++;
      if (j < n && buf[j] !== 10) {
        let b = buf[j];
        if (b >= 97 && b <= 122) b -= 32;
        if (b >= 65 && b <= 90) {
          c1 = a;
          c2 = b;
          i = j + 1;
          // The two check digits first (spaces may sit anywhere), so
          // the hot loop below only ever sees position 4 onwards.
          let head = (a - 55) * 100 + (b - 55);
          let rem = 0;
          let pos = 2;
          let ok = 1;
          while (pos < 4) {
            while (i < n && buf[i] === 32) i++;
            if (i >= n || buf[i] === 10 || buf[i] < 48 || buf[i] > 57) {
              ok = 0;
              break;
            }
            head = head * 10 + (buf[i] - 48);
            i++;
            pos++;
          }
          for (; ok && i < n; i++) {
            const c = buf[i];
            if (c === 10) {
              i++;
              eol = 1;
              break;
            }
            if (c === 32) continue;
            if (c >= 48 && c <= 57) {
              rem = rem * 10 + (c - 48);
            } else {
              let u = c;
              if (u >= 97 && u <= 122) u -= 32;
              if (u < 65 || u > 90) {
                ok = 0;
                break;
              }
              rem = rem * 100 + (u - 55);
            }
            pos++;
            if (pos > 34) {
              ok = 0;
              break;
            }
            if (rem > 10000000) rem %= 97;
          }
          if (ok && pos >= 15 && ((rem % 97) * 27 + head) % 97 === 1) {
            valid = 1;
          }
        }
      }
    }
  }

  // Skip whatever is left of this line (no-op if already consumed).
  if (!eol && i < n) {
    const e = buf.indexOf(10, i);
    i = e < 0 ? n : e + 1;
  }

  if (o + 11 > out.length) {
    const bigger = Buffer.allocUnsafe(out.length * 2);
    out.copy(bigger, 0, 0, o);
    out = bigger;
  }
  out[o++] = c1;
  out[o++] = c2;
  out[o++] = 32;
  if (valid) {
    out[o++] = 86; // V
    out[o++] = 65; // A
    out[o++] = 76; // L
    out[o++] = 73; // I
    out[o++] = 68; // D
  } else {
    out[o++] = 73; // I
    out[o++] = 78; // N
    out[o++] = 86; // V
    out[o++] = 65; // A
    out[o++] = 76; // L
    out[o++] = 73; // I
    out[o++] = 68; // D
  }
  out[o++] = 10;
}

writeFileSync(outDir + "/" + name.slice(0, -3) + ".out", out.subarray(0, o));
