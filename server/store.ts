import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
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
};

const DATA_DIR = process.env.DATA_DIR ?? "./data";
const DATA_FILE = join(DATA_DIR, "submissions.json");

function readAll(): Submission[] {
  if (!existsSync(DATA_FILE)) return [];
  return JSON.parse(readFileSync(DATA_FILE, "utf-8"));
}

function writeAll(all: Submission[]) {
  mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(DATA_FILE, JSON.stringify(all, null, 2));
}

export function addSubmission(s: Omit<Submission, "status">) {
  const all = readAll();
  all.unshift({ ...s, status: "접수" });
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
  const next = all.filter(s => s.receiptNo !== receiptNo);
  if (next.length === all.length) return false;
  writeAll(next);
  return true;
}
