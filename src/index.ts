/**
 * Exam Photo and Signature Specs: exact pixel rules, KB bands, JPEG quality-band search, and lossless COM padding
 * for Indian exam application forms. Pure: no DOM, no fetch, Uint8Array only.
 */

export async function findQualityForTarget(
  encode: (quality: number) => Promise<number>,
  targetBytes: number,
  opts: { min?: number; max?: number; maxIterations?: number } = {},
): Promise<{ quality: number; bytes: number; hit: boolean }> {
  const min = opts.min ?? 5;
  const max = opts.max ?? 95;
  const maxIter = opts.maxIterations ?? 8;
  let lo = min;
  let hi = max;
  let best: { quality: number; bytes: number } | null = null;
  for (let i = 0; i < maxIter && lo <= hi; i++) {
    const mid = Math.floor((lo + hi) / 2);
    const bytes = await encode(mid);
    if (bytes <= targetBytes) {
      best = { quality: mid, bytes };
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  if (best) return { ...best, hit: true };
  const bytes = await encode(min);
  return { quality: min, bytes, hit: bytes <= targetBytes };
}

export type ExamImageKind = 'photo' | 'signature' | 'thumb' | 'declaration' | 'fingers';

export type PixelRule =
  | { kind: 'exact'; width: number; height: number }
  | { kind: 'minimum'; width: number; height: number; maxWidth?: number; maxHeight?: number }
  | { kind: 'physical'; widthCm: number; heightCm: number; suggestedDpi: number }
  | { kind: 'unstated' };

export interface ExamSource {
  title: string;
  url: string;
  dateRead: string;
  quote: string;
}

export interface ExamSpec {
  id: string;
  exam: string;
  kind: ExamImageKind;
  label: string;
  pixels: PixelRule;
  minKB: number;
  maxKB: number;
  format: 'jpeg';
  note: string;
  source: ExamSource;
}

const IBPS_SOURCE: ExamSource = {
  title: 'IBPS, Detailed Notification CRP PO/MT-XVI (30.06.2026), guidelines for scanning and upload, pages 39-41',
  url: 'https://www.ibps.in/wp-content/uploads/Detailed-Notification_CRP-PO-XVI_Final_V1_30.06.2026.pdf',
  dateRead: '2026-12-09',
  quote: 'Photograph: Dimensions 200 x 230 pixels (preferred). Size of file should be between 20kb-50 kb. Signature: Dimensions 140 x 60 pixels (preferred). Size of file should be between 10kb - 20kb. Left thumb impression: 240 x 240 pixels in 200 DPI, File Size: 20 KB - 50 KB. Hand-written declaration: 800 x 400 pixels in 200 DPI, File Size: 50 KB - 100 KB.',
};

const SBI_SOURCE: ExamSource = {
  title: 'SBI, Recruitment of Probationary Officers, Advertisement No. CRPD/PO/2026-27/09, page 15',
  url: 'https://sbi.bank.in/csfile/18062026_1_Detailed_Adv.2026.pdf',
  dateRead: '2026-12-09',
  quote: 'Photograph: Dimensions 200 x 230 pixels (preferred), Size of file should be between 20kb-50 kb. Signature: Dimensions 140 x 60 pixels (preferred), Size of file should be between 10kb to 20kb. Left thumb impression: 240 x 240 pixels in 200 DPI, 20 kb-50 kb. Hand-written declaration: 800 x 400 pixels in 200 DPI, 50 kb-100 kb.',
};

const UPSC_SOURCE: ExamSource = {
  title: 'UPSC, Instructions for Uploading the Photo & Signature',
  url: 'https://upsconline.nic.in/caf/assets/PDF/instruction-photo-signature-upload-upsc.pdf',
  dateRead: '2026-12-09',
  quote: 'Photo: JPG format, file name photo, size between 20 KB and 200 KB, face should cover 75% of the photograph, plain white background. Signature: JPG format, file name signature, File size: 20 KB - 100 KB, Image dimensions: 350 - 500 pixels.',
};

const SSC_SOURCE: ExamSource = {
  title: 'SSC, Notice of the Combined Higher Secondary (10+2) Level Examination 2026, para 9.4-9.6 (page 12) and Annexure-IV (page 53)',
  url: 'https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_chsl_2026.pdf',
  dateRead: '2026-12-09',
  quote: 'Candidates are required to upload the scanned signature in JPEG/JPG format (10 to 20 KB). Image dimension of the signature should be about 6.0 cm (width) x 2.0 cm (height). Annexure-IV: Scanned signature in JPEG format (10 to 20 KB). Image dimension of the signature should be about 4.0 cm (width) x 2.0 cm (height).',
};

const RRB_SOURCE: ExamSource = {
  title: 'RRB, CEN No. 07/2026 Non Technical Popular Categories (Under Graduate), para 14.4-14.5, pages 23-25',
  url: 'https://www.rrbapply.gov.in/assets/forms/CEN_07_2026_NTPC_UG.pdf',
  dateRead: '2026-12-09',
  quote: 'Scan the signed paper using a minimum resolution of 100 DPI. Image file format: JPG/JPEG only. File size: Between 30 KB and 49 KB. Image dimensions: Minimum 140 pixels (width) x 60 pixels (height). Box size: 35 mm (width) x 20 mm (height). SC/ST certificate: PDF format only, file size should be less than 400 KB.',
};

const UGC_NET_SOURCE: ExamSource = {
  title: 'NTA, Information Bulletin UGC-NET December 2026, page 5',
  url: 'https://cdnbbsr.s3waas.gov.in/s301eee509ee2f68dc6014898c309e86bf/uploads/2026/10/202610081852912625.pdf',
  dateRead: '2026-12-09',
  quote: 'The candidate will have to upload his/her live photograph at the time of filling of the application form and will also have to upload scanned images of: (i) a recent photograph (file size 10kb-200kb) either in colour or black & white with 80% face (without mask) visible including ears against white background; (ii) candidate signature (file size: 10kb-50kb); (iii) Scanned copy of Disability/UDID certificate should be a pdf between (50 kb to 300 kb).',
};

const GATE_SOURCE: ExamSource = {
  title: 'GATE 2027 (IIT Madras), Photograph and Signature',
  url: 'https://gate2027.iitm.ac.in/photograph_and_signature',
  dateRead: '2026-12-09',
  quote: 'Photograph: JPEG/JPG, aspect ratio 0.66 to 0.89, face covering 60-70%, white background; the maximum pixel resolution is 530 x 690 pixels and the minimum resolution is 200 x 260 pixels; file size minimum of 5 kB and a maximum of 600 kB. Signature: JPEG/JPG, aspect ratio (height: width) 1 : R with R between 2.75 and 3.75, black or dark blue ink; file size minimum of 3 kB and maximum of 300 kB; maximum 580 x 180 pixels, minimum 250 x 80 pixels.',
};

const JEE_SOURCE: ExamSource = {
  title: 'NTA, Information Bulletin JEE (Main) 2026',
  url: 'https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2025/11/202511021649722475.pdf',
  dateRead: '2026-09-25',
  quote: 'Scanned photograph in JPG/JPEG format, size between 10 kb to 200 kb, with 80% face (without mask) visible including ears against white background. Scanned signature in JPG/JPEG format, size between 10 kb to 100 kb.',
};

const NEET_SOURCE: ExamSource = {
  title: 'NTA, Information Bulletin NEET (UG) 2026',
  url: 'https://cdnbbsr.s3waas.gov.in/s37bc1ec1d9c3426357e69acd5bf320061/uploads/2026/02/202602231394640855.pdf',
  dateRead: '2026-09-25',
  quote: 'Scanned photograph in JPG/JPEG format, size between 10 kb to 200 kb, 80% area of the image should be candidate face. Scanned signature 10 kb to 100 kb. Left and Right hand fingers and thumb impressions 10 kb to 200 kb.',
};

export const EXAM_SPECS: readonly ExamSpec[] = [
  {
    id: 'ibps-photo',
    exam: 'IBPS and SBI',
    kind: 'photo',
    label: 'Photograph',
    pixels: { kind: 'exact', width: 200, height: 230 },
    minKB: 20,
    maxKB: 50,
    format: 'jpeg',
    note: 'Recent passport-style colour photograph against a light background, cap and dark glasses off. Scan at 200 DPI or better in true colour.',
    source: IBPS_SOURCE,
  },
  {
    id: 'ibps-signature',
    exam: 'IBPS and SBI',
    kind: 'signature',
    label: 'Signature',
    pixels: { kind: 'exact', width: 140, height: 60 },
    minKB: 10,
    maxKB: 20,
    format: 'jpeg',
    note: 'Signed with a black ink pen on white paper, in running handwriting. Capital letters are a ground for rejection.',
    source: IBPS_SOURCE,
  },
  {
    id: 'ibps-thumb',
    exam: 'IBPS and SBI',
    kind: 'thumb',
    label: 'Left thumb impression',
    pixels: { kind: 'exact', width: 240, height: 240 },
    minKB: 20,
    maxKB: 50,
    format: 'jpeg',
    note: 'Left thumb in blue or black ink on white paper, 3 cm by 3 cm scanned at 200 DPI. A smudged impression has to be taken again.',
    source: IBPS_SOURCE,
  },
  {
    id: 'ibps-declaration',
    exam: 'IBPS and SBI',
    kind: 'declaration',
    label: 'Hand-written declaration',
    pixels: { kind: 'exact', width: 800, height: 400 },
    minKB: 50,
    maxKB: 100,
    format: 'jpeg',
    note: 'The fixed declaration text in your own handwriting, in English, on white paper, 10 cm by 5 cm at 200 DPI. Not in capital letters.',
    source: IBPS_SOURCE,
  },
  {
    id: 'sbi-photo',
    exam: 'SBI (stated separately)',
    kind: 'photo',
    label: 'Photograph',
    pixels: { kind: 'exact', width: 200, height: 230 },
    minKB: 20,
    maxKB: 50,
    format: 'jpeg',
    note: 'The SBI advertisement states the same figures as IBPS. Kept as its own entry so the source beside it is the SBI document rather than a bank-family assumption.',
    source: SBI_SOURCE,
  },
  {
    id: 'upsc-photo',
    exam: 'UPSC',
    kind: 'photo',
    label: 'Photograph',
    pixels: { kind: 'unstated' },
    minKB: 20,
    maxKB: 200,
    format: 'jpeg',
    note: 'The file must be named photo. The face has to cover about 75% of the frame against a plain white background with both ear lobes showing. UPSC states no pixel size, so choose your own; a live webcam capture is also taken and matched against this image.',
    source: UPSC_SOURCE,
  },
  {
    id: 'upsc-signature',
    exam: 'UPSC',
    kind: 'signature',
    label: 'Signature',
    pixels: { kind: 'minimum', width: 350, height: 150 },
    minKB: 20,
    maxKB: 100,
    format: 'jpeg',
    note: 'The file must be named signature, and the sheet asks for the signature three times, one below the other, in black ink. UPSC gives a single range of 350 to 500 pixels without saying which side, so 350 is used as a floor for the width.',
    source: UPSC_SOURCE,
  },
  {
    id: 'ssc-signature',
    exam: 'SSC',
    kind: 'signature',
    label: 'Signature',
    pixels: { kind: 'physical', widthCm: 6, heightCm: 2, suggestedDpi: 300 },
    minKB: 10,
    maxKB: 20,
    format: 'jpeg',
    note: 'SSC states centimetres and no resolution, so the pixel size below is worked out from a DPI you choose and is not SSC figure. Sign large enough to fill about 80% of the box: a miniature signature is one of the named rejection reasons.',
    source: SSC_SOURCE,
  },
  {
    id: 'rrb-signature',
    exam: 'RRB (Railways)',
    kind: 'signature',
    label: 'Signature',
    pixels: { kind: 'minimum', width: 140, height: 60 },
    minKB: 30,
    maxKB: 49,
    format: 'jpeg',
    note: 'The notice says 49 KB, not 50. Signed in running handwriting inside a 35 mm by 20 mm box; block or capital letters are an explicit ground for rejection. 140 by 60 is a floor, so a larger scan is allowed and is easier to get above 30 KB.',
    source: RRB_SOURCE,
  },
  {
    id: 'ugcnet-photo',
    exam: 'UGC NET',
    kind: 'photo',
    label: 'Photograph',
    pixels: { kind: 'unstated' },
    minKB: 10,
    maxKB: 200,
    format: 'jpeg',
    note: 'A recent photograph, colour or black and white, with 80% of the frame taken up by the face (no mask) and the ears showing, against a white background. A live photograph is also captured during the form. The bulletin gives no pixel size.',
    source: UGC_NET_SOURCE,
  },
  {
    id: 'ugcnet-signature',
    exam: 'UGC NET',
    kind: 'signature',
    label: 'Signature',
    pixels: { kind: 'unstated' },
    minKB: 10,
    maxKB: 50,
    format: 'jpeg',
    note: 'The December 2026 bulletin sets the signature at 10 KB to 50 KB, lower than the 100 KB older NTA bulletins allowed. It gives no pixel size.',
    source: UGC_NET_SOURCE,
  },
  {
    id: 'gate-photo',
    exam: 'GATE',
    kind: 'photo',
    label: 'Photograph',
    pixels: { kind: 'minimum', width: 200, height: 260, maxWidth: 530, maxHeight: 690 },
    minKB: 5,
    maxKB: 600,
    format: 'jpeg',
    note: 'Colour passport-size photograph (3.5 cm by 4.5 cm) with the face covering 60-70% of the frame, white background, no cap or dark glasses. Between 200 by 260 and 530 by 690 pixels, width divided by height between 0.66 and 0.89.',
    source: GATE_SOURCE,
  },
  {
    id: 'gate-signature',
    exam: 'GATE',
    kind: 'signature',
    label: 'Signature',
    pixels: { kind: 'minimum', width: 250, height: 80, maxWidth: 580, maxHeight: 180 },
    minKB: 3,
    maxKB: 300,
    format: 'jpeg',
    note: 'Black or dark blue ink, the signature filling 70-80% of the image. Between 250 by 80 and 580 by 180 pixels, width 2.75 to 3.75 times the height.',
    source: GATE_SOURCE,
  },
  {
    id: 'jee-photo',
    exam: 'JEE Main',
    kind: 'photo',
    label: 'Photograph',
    pixels: { kind: 'unstated' },
    minKB: 10,
    maxKB: 200,
    format: 'jpeg',
    note: 'A recent colour passport photograph with 80% of the frame taken up by the face, ears showing, no mask, against a white background. The bulletin gives no pixel size.',
    source: JEE_SOURCE,
  },
  {
    id: 'jee-signature',
    exam: 'JEE Main',
    kind: 'signature',
    label: 'Signature',
    pixels: { kind: 'unstated' },
    minKB: 10,
    maxKB: 100,
    format: 'jpeg',
    note: 'Scanned signature in JPG or JPEG. The bulletin gives no pixel size, so any legible scan inside the band is accepted.',
    source: JEE_SOURCE,
  },
  {
    id: 'neet-photo',
    exam: 'NEET UG',
    kind: 'photo',
    label: 'Photograph',
    pixels: { kind: 'unstated' },
    minKB: 10,
    maxKB: 200,
    format: 'jpeg',
    note: 'Colour or black and white, with 80% of the image taken up by the face including the ears, against a white background. NEET allows black and white where JEE asks for colour.',
    source: NEET_SOURCE,
  },
  {
    id: 'neet-signature',
    exam: 'NEET UG',
    kind: 'signature',
    label: 'Signature',
    pixels: { kind: 'unstated' },
    minKB: 10,
    maxKB: 100,
    format: 'jpeg',
    note: 'Scanned signature in JPG or JPEG. The bulletin gives no pixel size.',
    source: NEET_SOURCE,
  },
  {
    id: 'neet-fingers',
    exam: 'NEET UG',
    kind: 'fingers',
    label: 'Finger and thumb impressions',
    pixels: { kind: 'unstated' },
    minKB: 10,
    maxKB: 200,
    format: 'jpeg',
    note: 'Left and right hand fingers and thumb impressions, uploaded as images. Required by NEET and not by JEE.',
    source: NEET_SOURCE,
  },
];

export const LIVE_CAPTURE_ONLY: readonly { exam: string; kind: ExamImageKind; message: string; source: ExamSource }[] = [
  {
    exam: 'SSC',
    kind: 'photo',
    message:
      'SSC takes your photograph through the camera while you fill the form: "the candidate is not required to have a pre-existing photograph". There is no file to resize and no KB target. Photographing an existing printed photo is a ground for rejection, as is a cap, a mask, spectacles, a dark room or a background that is not plain.',
    source: SSC_SOURCE,
  },
  {
    exam: 'RRB (Railways)',
    kind: 'photo',
    message:
      'The railway application captures a live photograph from your webcam or the front camera of your phone. No photograph file is uploaded, so there is nothing to resize. Face the camera squarely with a neutral expression, no cap, no mask and no spectacles, and do not photograph a printed photo.',
    source: RRB_SOURCE,
  },
];

export const EXAM_FAMILIES: readonly string[] = [...new Set(EXAM_SPECS.map((s) => s.exam))];

export function specsForExam(exam: string): ExamSpec[] {
  return EXAM_SPECS.filter((s) => s.exam === exam);
}

export function getSpec(id: string | undefined | null): ExamSpec | undefined {
  return id ? EXAM_SPECS.find((s) => s.id === id) : undefined;
}

export function cmToPx(cm: number, dpi: number): number {
  return Math.round((cm / 2.54) * dpi);
}

export function startingSize(spec: ExamSpec, dpi = 300): { width: number; height: number; locked: boolean; why: string } {
  switch (spec.pixels.kind) {
    case 'exact':
      return { width: spec.pixels.width, height: spec.pixels.height, locked: true, why: `${spec.exam} states ${spec.pixels.width} by ${spec.pixels.height} pixels, so the size is fixed.` };
    case 'minimum':
      return {
        width: spec.pixels.width,
        height: spec.pixels.height,
        locked: false,
        why: `${spec.exam} states a minimum of ${spec.pixels.width} by ${spec.pixels.height} pixels. Larger is allowed, and larger is easier to get above ${spec.minKB} KB.`,
      };
    case 'physical':
      return {
        width: cmToPx(spec.pixels.widthCm, dpi),
        height: cmToPx(spec.pixels.heightCm, dpi),
        locked: false,
        why: `${spec.exam} states ${spec.pixels.widthCm} cm by ${spec.pixels.heightCm} cm and no resolution. These pixels are that size at ${dpi} DPI, which is our arithmetic and not theirs.`,
      };
    case 'unstated':
    default:
      return { width: 0, height: 0, locked: false, why: `${spec.exam} states a file size and no pixel size, so this is yours to choose. Keep the shape of the original.` };
  }
}

export function bandLabel(spec: { minKB: number; maxKB: number }): string {
  return spec.minKB > 0 ? `${spec.minKB} KB to ${spec.maxKB} KB` : `up to ${spec.maxKB} KB`;
}

const JPEG_COM = 0xfe;
export const MAX_COM_PAYLOAD = 65_533;
export const COM_OVERHEAD = 4;

export function isJpeg(bytes: Uint8Array): boolean {
  return bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xd8;
}

export function padJpegToBytes(bytes: Uint8Array, targetBytes: number): Uint8Array {
  if (!isJpeg(bytes)) return bytes;
  let need = Math.ceil(targetBytes) - bytes.length;
  if (need <= 0) return bytes;

  const segments: number[] = [];
  while (need > 0) {
    const payload = Math.min(MAX_COM_PAYLOAD, Math.max(0, need - COM_OVERHEAD));
    segments.push(payload);
    need -= payload + COM_OVERHEAD;
  }

  const added = segments.reduce((n, p) => n + p + COM_OVERHEAD, 0);
  const out = new Uint8Array(bytes.length + added);
  out[0] = 0xff;
  out[1] = 0xd8;
  let at = 2;
  for (const payload of segments) {
    const length = payload + 2;
    out[at++] = 0xff;
    out[at++] = JPEG_COM;
    out[at++] = (length >> 8) & 0xff;
    out[at++] = length & 0xff;
    out.fill(0x20, at, at + payload);
    at += payload;
  }
  out.set(bytes.subarray(2), at);
  return out;
}

export function paddingNeeded(currentBytes: number, targetBytes: number): number {
  const need = Math.ceil(targetBytes) - currentBytes;
  if (need <= 0) return 0;
  let remaining = need;
  let added = 0;
  while (remaining > 0) {
    const payload = Math.min(MAX_COM_PAYLOAD, Math.max(0, remaining - COM_OVERHEAD));
    added += payload + COM_OVERHEAD;
    remaining -= payload + COM_OVERHEAD;
  }
  return added;
}

const kb = (n: number): string => `${(n / 1024).toFixed(1)} KB`;

export interface ExamPlan {
  quality: number;
  encodedBytes: number;
  padBytes: number;
  finalBytes: number;
  met: boolean;
  problem: 'none' | 'too-big';
  message: string;
}

export const MIN_QUALITY = 20;
export const MAX_QUALITY = 96;

export async function planExamImage(encode: (quality: number) => Promise<number>, spec: { minKB: number; maxKB: number }, opts: { minQuality?: number; maxQuality?: number } = {}): Promise<ExamPlan> {
  const minQuality = opts.minQuality ?? MIN_QUALITY;
  const maxQuality = opts.maxQuality ?? MAX_QUALITY;
  const ceiling = spec.maxKB * 1024;
  const floor = spec.minKB * 1024;

  const found = await findQualityForTarget(encode, ceiling, { min: minQuality, max: maxQuality, maxIterations: 8 });
  const best = found.hit ? { quality: found.quality, bytes: found.bytes } : null;

  if (!best) {
    const bytes = found.bytes;
    return {
      quality: minQuality,
      encodedBytes: bytes,
      padBytes: 0,
      finalBytes: bytes,
      met: false,
      problem: 'too-big',
      message: `At ${spec.maxKB} KB this will not fit: the smallest this picture encodes to at the required pixel size is ${kb(bytes)}, and the pixels cannot be reduced because the portal checks them. A plainer background, or cropping tighter before you upload, is what actually helps.`,
    };
  }

  const padBytes = floor > 0 ? paddingNeeded(best.bytes, floor) : 0;
  const finalBytes = best.bytes + padBytes;

  if (finalBytes > ceiling) {
    return {
      quality: best.quality,
      encodedBytes: best.bytes,
      padBytes: 0,
      finalBytes: best.bytes,
      met: false,
      problem: 'too-big',
      message: `This file lands at ${kb(best.bytes)}, under the ${spec.minKB} KB floor, and padding it up would push it past the ${spec.maxKB} KB ceiling. Check the figures against the notice.`,
    };
  }

  const message =
    padBytes > 0
      ? `Inside ${spec.minKB} KB to ${spec.maxKB} KB. The picture encoded to ${kb(best.bytes)}, which is under the portal floor, so ${kb(padBytes)} of blank JPEG comment was added to reach ${kb(finalBytes)}. Not one pixel changed.`
      : `Inside ${spec.minKB > 0 ? `${spec.minKB} KB to ` : ''}${spec.maxKB} KB, at ${kb(finalBytes)} and quality ${best.quality}.`;

  return { quality: best.quality, encodedBytes: best.bytes, padBytes, finalBytes, met: true, problem: 'none', message };
}

export function checkAgainstSpec(bytes: number, size: { width: number; height: number }, spec: ExamSpec): { ok: boolean; problems: string[] } {
  const problems: string[] = [];
  if (spec.minKB > 0 && bytes < spec.minKB * 1024) problems.push(`${kb(bytes)} is under the ${spec.minKB} KB floor.`);
  if (bytes > spec.maxKB * 1024) problems.push(`${kb(bytes)} is over the ${spec.maxKB} KB ceiling.`);
  if (spec.pixels.kind === 'exact' && (size.width !== spec.pixels.width || size.height !== spec.pixels.height)) {
    problems.push(`${size.width} by ${size.height} is not the ${spec.pixels.width} by ${spec.pixels.height} the portal requires.`);
  }
  if (spec.pixels.kind === 'minimum' && (size.width < spec.pixels.width || size.height < spec.pixels.height)) {
    problems.push(`${size.width} by ${size.height} is under the ${spec.pixels.width} by ${spec.pixels.height} minimum.`);
  }
  if (spec.pixels.kind === 'minimum' && ((spec.pixels.maxWidth && size.width > spec.pixels.maxWidth) || (spec.pixels.maxHeight && size.height > spec.pixels.maxHeight))) {
    problems.push(`${size.width} by ${size.height} is over the ${spec.pixels.maxWidth ?? size.width} by ${spec.pixels.maxHeight ?? size.height} maximum.`);
  }
  return { ok: problems.length === 0, problems };
}

export function outputFileName(spec: ExamSpec, original: string): string {
  if (spec.exam === 'UPSC' && spec.kind === 'photo') return 'photo.jpg';
  if (spec.exam === 'UPSC' && spec.kind === 'signature') return 'signature.jpg';
  const dot = original.lastIndexOf('.');
  const base = (dot > 0 ? original.slice(0, dot) : original) || 'image';
  return `${base}-${spec.kind}.jpg`;
}

export interface CustomSpec {
  width?: number;
  height?: number;
  minKB?: number;
  maxKB?: number;
}

function parseCustomSpec(input: CustomSpec): Required<CustomSpec> {
  const width = input.width ?? 200;
  const height = input.height ?? 230;
  const minKB = input.minKB ?? 20;
  const maxKB = input.maxKB ?? 50;
  if (!Number.isInteger(width) || width < 1 || width > 5000) throw new RangeError('width must be an integer between 1 and 5000');
  if (!Number.isInteger(height) || height < 1 || height > 5000) throw new RangeError('height must be an integer between 1 and 5000');
  if (!Number.isFinite(minKB) || minKB < 0 || minKB > 10_000) throw new RangeError('minKB must be between 0 and 10000');
  if (!Number.isFinite(maxKB) || maxKB < 1 || maxKB > 10_000) throw new RangeError('maxKB must be between 1 and 10000');
  return { width, height, minKB, maxKB };
}

export function validateCustom(input: CustomSpec): string | null {
  const o = parseCustomSpec(input);
  if (o.maxKB < o.minKB) return 'The largest size has to be at least the smallest size. Check the two figures against the form.';
  if (o.minKB > 0 && o.maxKB * 1024 - o.minKB * 1024 < COM_OVERHEAD) return 'That band is narrower than four bytes, which no file can reliably land inside. Widen it or set the smallest size to zero.';
  return null;
}
