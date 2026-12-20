# indian-exam-photo-specs

Photo, signature, thumb impression, and declaration upload rules for Indian exam portals (IBPS, SBI, UPSC, SSC, RRB, GATE, UGC NET, JEE Main, NEET UG), plus a JPEG quality-band planner and lossless COM-segment padding for clean signatures that come out under the portal's minimum KB. Pure TypeScript, zero dependencies, ESM and CommonJS.

Every spec includes the official notice URL and the date it was read. SSC and RRB are listed under `LIVE_CAPTURE_ONLY` for photographs because neither portal accepts an uploaded photo file.

## Install

```sh
npm install indian-exam-photo-specs
```

## Usage

```ts
import { getSpec, startingSize, padJpegToBytes, checkAgainstSpec } from 'indian-exam-photo-specs';

// 1. Read a portal spec and starting pixel dimensions
const spec = getSpec('ibps-signature')!;
startingSize(spec); // { width: 140, height: 60, locked: true, why: '...' }

// 2. Pad a clean 4 KB JPEG signature up to the 10 KB floor without touching pixels
const padded = padJpegToBytes(jpegBytes, spec.minKB * 1024);

// 3. Verify the finished file against both pixel and KB rules
checkAgainstSpec(padded.length, { width: 140, height: 60 }, spec);
// { ok: true, problems: [] }
```

Live tool: https://theomnikit.com/files/exam-photo-signature-resizer

## License

MIT © 2026 theomnikit
