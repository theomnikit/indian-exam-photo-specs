import { describe, expect, it } from 'vitest';
import {
  COM_OVERHEAD,
  EXAM_FAMILIES,
  EXAM_SPECS,
  LIVE_CAPTURE_ONLY,
  MAX_COM_PAYLOAD,
  bandLabel,
  checkAgainstSpec,
  cmToPx,
  getSpec,
  isJpeg,
  outputFileName,
  padJpegToBytes,
  paddingNeeded,
  planExamImage,
  specsForExam,
  startingSize,
  validateCustom,
} from '../src/index';

const jpeg = (bodyLength: number): Uint8Array => {
  const out = new Uint8Array(2 + bodyLength);
  out[0] = 0xff;
  out[1] = 0xd8;
  for (let i = 0; i < bodyLength; i += 1) out[2 + i] = (i * 7 + 3) & 0xff;
  return out;
};

const encoder = (bytesAtFullQuality: number) => async (quality: number) => Math.round((bytesAtFullQuality * (0.08 + (quality / 100) ** 2)) / 1.08);

describe('the presets, and what the notices actually say', () => {
  it('sources every preset to a document with a URL and the date it was read', () => {
    for (const spec of EXAM_SPECS) {
      expect(spec.source.url, spec.id).toMatch(/^https:\/\//);
      expect(spec.source.dateRead, spec.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(spec.source.quote.length, spec.id).toBeGreaterThan(30);
      expect(spec.source.title.length, spec.id).toBeGreaterThan(10);
    }
  });

  it('gives every preset a band that a file can actually land inside', () => {
    for (const spec of EXAM_SPECS) {
      expect(spec.maxKB, spec.id).toBeGreaterThan(spec.minKB);
      expect(spec.minKB, spec.id).toBeGreaterThanOrEqual(0);
    }
  });

  it('offers no SSC or RRB photograph preset, because neither portal takes a photograph file', () => {
    expect(EXAM_SPECS.filter((s) => s.exam === 'SSC' && s.kind === 'photo')).toHaveLength(0);
    expect(EXAM_SPECS.filter((s) => s.exam === 'RRB (Railways)' && s.kind === 'photo')).toHaveLength(0);
    expect(LIVE_CAPTURE_ONLY.map((l) => l.exam)).toEqual(['SSC', 'RRB (Railways)']);
    for (const l of LIVE_CAPTURE_ONLY) expect(l.message).toMatch(/live|camera/i);
  });

  it('keeps the bank band the three bank documents all state', () => {
    const photo = getSpec('ibps-photo')!;
    expect(photo.pixels).toEqual({ kind: 'exact', width: 200, height: 230 });
    expect([photo.minKB, photo.maxKB]).toEqual([20, 50]);
    const sign = getSpec('ibps-signature')!;
    expect(sign.pixels).toEqual({ kind: 'exact', width: 140, height: 60 });
    expect([sign.minKB, sign.maxKB]).toEqual([10, 20]);
  });

  it('keeps the railway ceiling at 49 KB', () => {
    expect(getSpec('rrb-signature')!.maxKB).toBe(49);
  });

  it('groups the presets by exam and finds them by id', () => {
    expect(EXAM_FAMILIES).toContain('IBPS and SBI');
    expect(specsForExam('NEET UG').map((s) => s.kind)).toEqual(['photo', 'signature', 'fingers']);
    expect(getSpec('nothing-like-this')).toBeUndefined();
    expect(getSpec(undefined)).toBeUndefined();
  });

  it('labels a band with both ends, or with one when the notice sets no floor', () => {
    expect(bandLabel({ minKB: 20, maxKB: 50 })).toBe('20 KB to 50 KB');
    expect(bandLabel({ minKB: 0, maxKB: 200 })).toBe('up to 200 KB');
  });
});

describe('the pixel rule', () => {
  it('locks the size when the notice states it', () => {
    const s = startingSize(getSpec('ibps-photo')!);
    expect(s).toMatchObject({ width: 200, height: 230, locked: true });
  });

  it('leaves the size open when the notice states only a floor', () => {
    const s = startingSize(getSpec('rrb-signature')!);
    expect(s).toMatchObject({ width: 140, height: 60, locked: false });
    expect(s.why).toContain('minimum');
  });

  it('works centimetres into pixels at a DPI the candidate chooses', () => {
    const s = startingSize(getSpec('ssc-signature')!, 300);
    expect(s.width).toBe(709);
    expect(s.height).toBe(236);
    expect(s.locked).toBe(false);
    expect(s.why).toContain('not theirs');
    expect(startingSize(getSpec('ssc-signature')!, 200).width).toBe(472);
  });

  it('offers no size at all when the notice gives none', () => {
    const s = startingSize(getSpec('upsc-photo')!);
    expect(s).toMatchObject({ width: 0, height: 0, locked: false });
    expect(s.why).toContain('yours to choose');
  });

  it('converts centimetres at the resolution given', () => {
    expect(cmToPx(2.54, 300)).toBe(300);
    expect(cmToPx(6, 300)).toBe(709);
    expect(cmToPx(0, 300)).toBe(0);
  });
});

describe('padding a JPEG without touching the picture', () => {
  it('recognises a JPEG by its start-of-image marker and refuses anything else', () => {
    expect(isJpeg(jpeg(10))).toBe(true);
    expect(isJpeg(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBe(false);
    expect(isJpeg(new Uint8Array([0xff]))).toBe(false);
    expect(isJpeg(new Uint8Array())).toBe(false);
  });

  it('leaves a file that is already big enough exactly as it was', () => {
    const src = jpeg(5000);
    expect(padJpegToBytes(src, 4000)).toBe(src);
    expect(padJpegToBytes(src, 5002)).toBe(src);
  });

  it('refuses to pad something that is not a JPEG', () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
    expect(padJpegToBytes(png, 5000)).toBe(png);
  });

  it('reaches the target and keeps the start-of-image marker first', () => {
    const out = padJpegToBytes(jpeg(4096), 10 * 1024);
    expect(out.length).toBeGreaterThanOrEqual(10 * 1024);
    expect(out[0]).toBe(0xff);
    expect(out[1]).toBe(0xd8);
    expect(out[2]).toBe(0xff);
    expect(out[3]).toBe(0xfe);
  });

  it('writes a comment segment whose length field is correct and self-counting', () => {
    const out = padJpegToBytes(jpeg(100), 1000);
    const length = (out[4]! << 8) | out[5]!;
    expect(2 + length).toBe(out.length - jpeg(100).length);
    expect(out[6]).toBe(0x20);
  });

  it('keeps every original byte after the padding, in order', () => {
    const src = jpeg(64);
    const out = padJpegToBytes(src, 500);
    const tail = out.subarray(out.length - 64);
    expect(Array.from(tail)).toEqual(Array.from(src.subarray(2)));
  });

  it('uses more than one segment when the shortfall is larger than one can carry', () => {
    const src = jpeg(10);
    const target = 200_000;
    const out = padJpegToBytes(src, target);
    expect(out.length).toBeGreaterThanOrEqual(target);
    let segments = 0;
    let at = 2;
    while (out[at] === 0xff && out[at + 1] === 0xfe) {
      segments += 1;
      at += 2 + ((out[at + 2]! << 8) | out[at + 3]!);
    }
    expect(segments).toBe(4);
  });

  it('overshoots by at most three bytes, and never lands under the target', () => {
    for (const short of [1, 2, 3, 4, 5, 17, 65_536, 65_537, 65_538]) {
      const src = jpeg(1000);
      const out = padJpegToBytes(src, src.length + short);
      expect(out.length, `short ${short}`).toBeGreaterThanOrEqual(src.length + short);
      expect(out.length - (src.length + short), `short ${short}`).toBeLessThanOrEqual(3);
    }
  });

  it('predicts exactly how many bytes it will add', () => {
    for (const short of [0, 1, 4, 100, 65_533, 65_534, 300_000]) {
      const src = jpeg(1000);
      const target = src.length + short;
      expect(padJpegToBytes(src, target).length - src.length, `short ${short}`).toBe(paddingNeeded(src.length, target));
    }
  });

  it('adds nothing at all when nothing is needed', () => {
    expect(paddingNeeded(5000, 5000)).toBe(0);
    expect(paddingNeeded(5000, 100)).toBe(0);
  });

  it('never writes a payload larger than the segment length field can hold', () => {
    expect(MAX_COM_PAYLOAD).toBe(65_533);
    expect(COM_OVERHEAD).toBe(4);
    const out = padJpegToBytes(jpeg(2), 2 + 2 + MAX_COM_PAYLOAD + COM_OVERHEAD);
    const length = (out[4]! << 8) | out[5]!;
    expect(length).toBeLessThanOrEqual(65_535);
  });
});

describe('hitting both constraints at once', () => {
  it('finds the highest quality that fits under the ceiling', async () => {
    const plan = await planExamImage(encoder(400 * 1024), { minKB: 0, maxKB: 50 });
    expect(plan.met).toBe(true);
    expect(plan.finalBytes).toBeLessThanOrEqual(50 * 1024);
    expect(await encoder(400 * 1024)(plan.quality + 1)).toBeGreaterThan(50 * 1024);
  });

  it('pads up to the floor when the picture is too clean to reach it, and says so', async () => {
    const plan = await planExamImage(encoder(4400), { minKB: 10, maxKB: 20 });
    expect(plan.met).toBe(true);
    expect(plan.padBytes).toBeGreaterThan(0);
    expect(plan.finalBytes).toBeGreaterThanOrEqual(10 * 1024);
    expect(plan.finalBytes).toBeLessThanOrEqual(20 * 1024);
    expect(plan.message).toContain('Not one pixel changed');
  });

  it('pads by exactly the shortfall', async () => {
    const plan = await planExamImage(encoder(4400), { minKB: 10, maxKB: 20 });
    expect(plan.padBytes).toBe(paddingNeeded(plan.encodedBytes, 10 * 1024));
    expect(plan.finalBytes).toBe(plan.encodedBytes + plan.padBytes);
  });

  it('adds nothing when the file is already inside the band', async () => {
    const plan = await planExamImage(encoder(60 * 1024), { minKB: 20, maxKB: 50 });
    expect(plan.padBytes).toBe(0);
    expect(plan.message).toContain('at ');
    expect(plan.message).not.toContain('comment');
  });

  it('says plainly when the ceiling cannot be reached', async () => {
    const plan = await planExamImage(async () => 300 * 1024, { minKB: 20, maxKB: 50 });
    expect(plan.met).toBe(false);
    expect(plan.problem).toBe('too-big');
    expect(plan.padBytes).toBe(0);
    expect(plan.message).toContain('pixels cannot be reduced');
  });

  it('never trades pixels for bytes', async () => {
    const asked: number[] = [];
    await planExamImage(async (q) => {
      asked.push(q);
      return 30 * 1024;
    }, { minKB: 20, maxKB: 50 });
    expect(asked.length).toBeGreaterThan(0);
    for (const q of asked) expect(Number.isInteger(q)).toBe(true);
  });

  it('honours a band with no floor', async () => {
    const plan = await planExamImage(encoder(500 * 1024), { minKB: 0, maxKB: 200 });
    expect(plan.met).toBe(true);
    expect(plan.padBytes).toBe(0);
    expect(plan.message).toContain('Inside 200 KB');
  });

  it('refuses a band narrower than the padding overhead', async () => {
    const plan = await planExamImage(async () => 1000, { minKB: 1002 / 1024, maxKB: 1003 / 1024 });
    expect(plan.met).toBe(false);
    expect(plan.problem).toBe('too-big');
  });

  it('respects the quality window it is given', async () => {
    const asked: number[] = [];
    await planExamImage(async (q) => {
      asked.push(q);
      return 1000;
    }, { minKB: 0, maxKB: 50 }, { minQuality: 70, maxQuality: 80 });
    for (const q of asked) {
      expect(q).toBeGreaterThanOrEqual(70);
      expect(q).toBeLessThanOrEqual(80);
    }
  });
});

describe('checking the finished file', () => {
  const spec = getSpec('ibps-photo')!;

  it('passes a file that is the right size in both senses', () => {
    expect(checkAgainstSpec(30 * 1024, { width: 200, height: 230 }, spec)).toEqual({ ok: true, problems: [] });
  });

  it('names the floor, the ceiling and the wrong dimensions separately', () => {
    expect(checkAgainstSpec(5 * 1024, { width: 200, height: 230 }, spec).problems[0]).toContain('under the 20 KB floor');
    expect(checkAgainstSpec(90 * 1024, { width: 200, height: 230 }, spec).problems[0]).toContain('over the 50 KB ceiling');
    expect(checkAgainstSpec(30 * 1024, { width: 199, height: 230 }, spec).problems[0]).toContain('not the 200 by 230');
  });

  it('reports every problem at once', () => {
    const v = checkAgainstSpec(90 * 1024, { width: 100, height: 100 }, spec);
    expect(v.ok).toBe(false);
    expect(v.problems).toHaveLength(2);
  });

  it('treats a minimum as a minimum', () => {
    const rrb = getSpec('rrb-signature')!;
    expect(checkAgainstSpec(40 * 1024, { width: 420, height: 180 }, rrb).ok).toBe(true);
    expect(checkAgainstSpec(40 * 1024, { width: 139, height: 60 }, rrb).ok).toBe(false);
  });

  it('checks no dimension at all where the notice states none', () => {
    const upsc = getSpec('upsc-photo')!;
    expect(checkAgainstSpec(100 * 1024, { width: 3, height: 4 }, upsc).ok).toBe(true);
  });
});

describe('output file name', () => {
  it('calls the UPSC uploads photo.jpg and signature.jpg', () => {
    expect(outputFileName(getSpec('upsc-photo')!, 'IMG_2049.HEIC')).toBe('photo.jpg');
    expect(outputFileName(getSpec('upsc-signature')!, 'scan.png')).toBe('signature.jpg');
  });

  it('keeps the candidate own name elsewhere, with the part it is', () => {
    expect(outputFileName(getSpec('ibps-photo')!, 'me.png')).toBe('me-photo.jpg');
    expect(outputFileName(getSpec('ibps-signature')!, 'sign')).toBe('sign-signature.jpg');
    expect(outputFileName(getSpec('ibps-thumb')!, '')).toBe('image-thumb.jpg');
  });
});

describe('custom band', () => {
  it('accepts an ordinary band', () => {
    expect(validateCustom({ width: 300, height: 400, minKB: 20, maxKB: 100 })).toBeNull();
    expect(validateCustom({ width: 300, height: 400, minKB: 0, maxKB: 100 })).toBeNull();
  });

  it('refuses a band that is the wrong way round', () => {
    expect(validateCustom({ width: 300, height: 400, minKB: 100, maxKB: 20 })).toContain('at least the smallest');
  });

  it('refuses a band nothing can land inside', () => {
    expect(validateCustom({ width: 300, height: 400, minKB: 20, maxKB: 20.001 })).toContain('four bytes');
  });

  it('refuses sizes that are not pictures', () => {
    expect(() => validateCustom({ width: 0, height: 400, minKB: 1, maxKB: 2 })).toThrow();
    expect(() => validateCustom({ width: 300, height: 99_999, minKB: 1, maxKB: 2 })).toThrow();
    expect(() => validateCustom({ width: 300, height: 400, minKB: -1, maxKB: 2 })).toThrow();
  });
});
