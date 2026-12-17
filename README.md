[![make.fun competition](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![make.fun rank](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/Ezreal23/iban-validator-node/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![make.fun reward](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/Ezreal23/iban-validator-node/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)

# Fastest Bulk IBAN Checksum Validator in Node

`main.ts` (plain JavaScript, Node 22 standard library only) reads the one
`/input/<id>.in` file (or `$MAKEFUN_INPUT_DIR`) and writes one answer per
input line to `/output/<id>.out` (or `$MAKEFUN_OUTPUT_DIR`): `CC VALID`,
`CC INVALID`, or `XX INVALID` when the first two non-space characters are
not both ASCII letters. Empty lines and lines of spaces only answer
`XX INVALID` too.

## How it is fast

- One pass over the raw input bytes; spaces are skipped and `a-z`
  upper-cased as they come. No decoding, no per-line strings, no regex,
  no BigInt.
- A line that cannot be valid (bad leading letters, a letter among the
  check digits, punctuation or a non-ASCII letter inside, length over
  34) is answered immediately and the rest of the line skipped with a
  native `Buffer.indexOf` memchr, so junk lines cost almost nothing.
- The mod-97 checksum accumulates only over characters from position 4
  on: digits append one decimal digit, letters append their two-digit
  value (A=10 .. Z=35). The running remainder is reduced mod 97 only
  once it passes 10^7, so the hot loop is a multiply-add per character
  with no division.
- At end of line the first four characters (`LLDD`, six expanded
  digits) fold in with `10^6 mod 97 = 27`:
  `(tailRemainder * 27 + headValue) mod 97 === 1`, with stripped length
  15..34, is exactly the ISO 13616 check.
- Answers are written as raw bytes into a preallocated buffer that
  doubles if a test full of empty lines makes the output outgrow it.

## Verification

- All three public examples (brief, edges, ~95k-line practice) match the
  kit's reference outputs byte for byte.
- 6,044 randomized lines (valid IBANs in compact/grouped/lower/mixed
  layouts, one-error mutations, checksum-passing lengths 13-70, junk,
  non-ASCII letters, empty/space-only lines) agree with an independent
  Python oracle; 200,000 empty lines plus one valid IBAN also answer
  correctly.
- On the practice test locally, median whole-run time was ~179 ms vs
  ~341 ms for a naive regex + BigInt version (null entry ~89 ms on the
  same machine).
