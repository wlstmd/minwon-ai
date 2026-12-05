import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";

export type Submission = {
  receiptNo: string;
  category: string;
  department: string;
  days: string;
  confidence: number;
  summary: string;
  draft: string;
  createdAt: string;
};

const DATA_DIR = process.env.DATA_DIR ?? "./data";
const DATA_FILE = join(DATA_DIR, "submissions.json");

function readAll(): Submission[] {
  if (!existsSync(DATA_FILE)) return [];
  return JSON.parse(readFileSync(DATA_FILE, "utf-8"));
}

export function addSubmission(s: Submission) {
  mkdirSync(DATA_DIR, { recursive: true });
  const all = readAll();
  all.unshift(s);
  writeFileSync(DATA_FILE, JSON.stringify(all, null, 2));
}

export function listSubmissions(): Submission[] {
  return readAll();
}
