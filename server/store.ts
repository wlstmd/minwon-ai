import { mkdirSync, readFileSync, writeFileSync, existsSync, unlinkSync } from "node:fs";
import { join } from "node:path";

export type Status = "접수" | "처리중" | "완료";

export type Submission = {
  receiptNo: string;
  category: string;
  department: string;
  days: string;
  confidence: number;
  summary: string;
  draft: string;
  phone: string;
  status: Status;
  createdAt: string;
  imageExt?: string;
};

const DATA_DIR = process.env.DATA_DIR ?? "./data";
const DATA_FILE = join(DATA_DIR, "submissions.json");
const IMAGE_DIR = join(DATA_DIR, "images");

function readAll(): Submission[] {
  if (!existsSync(DATA_FILE)) return [];
  return JSON.parse(readFileSync(DATA_FILE, "utf-8"));
}

function writeAll(all: Submission[]) {
  mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(DATA_FILE, JSON.stringify(all, null, 2));
}

// ponytail: base64 image stored as a plain file on the shared PVC, no object storage — fine at this scale, revisit if volume grows.
function saveImage(receiptNo: string, imageDataUrl: string): string | undefined {
  const match = imageDataUrl.match(/^data:image\/(\w+);base64,(.+)$/);
  if (!match) return undefined;
  const [, ext, base64] = match;
  mkdirSync(IMAGE_DIR, { recursive: true });
  writeFileSync(join(IMAGE_DIR, `${receiptNo}.${ext}`), Buffer.from(base64, "base64"));
  return ext;
}

export function getImagePath(receiptNo: string, ext: string): string {
  return join(IMAGE_DIR, `${receiptNo}.${ext}`);
}

export function addSubmission(s: Omit<Submission, "status" | "imageExt"> & { imageDataUrl?: string }) {
  const { imageDataUrl, ...rest } = s;
  const imageExt = imageDataUrl ? saveImage(s.receiptNo, imageDataUrl) : undefined;
  const all = readAll();
  all.unshift({ ...rest, imageExt, status: "접수" });
  writeAll(all);
}

export function listSubmissions(): Submission[] {
  return readAll();
}

export function updateStatus(receiptNo: string, status: Status): boolean {
  const all = readAll();
  const target = all.find(s => s.receiptNo === receiptNo);
  if (!target) return false;
  target.status = status;
  writeAll(all);
  return true;
}

export function deleteSubmission(receiptNo: string): boolean {
  const all = readAll();
  const target = all.find(s => s.receiptNo === receiptNo);
  const next = all.filter(s => s.receiptNo !== receiptNo);
  if (next.length === all.length) return false;
  if (target?.imageExt) {
    try { unlinkSync(getImagePath(receiptNo, target.imageExt)); } catch { /* already gone */ }
  }
  writeAll(next);
  return true;
}
