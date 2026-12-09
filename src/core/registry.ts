import fs from 'node:fs';
import crypto from 'node:crypto';
import type { Workspace } from './workspace.js';
import { readJson, writeJson, nowIso } from './workspace.js';
import { RULES, type ScanFile, type ScanReport, type ScanLabel } from './scan.js';

/**
 * The Skill Library's record of each skill: its last scan, and (paid edition) its approvals and
 * model review. One JSON file per skill in .skill-monster/registry/, so it lives in the same repo
 * as the skills and every change shows in a pull request. The free scan writes the scan part; the
 * paid edition adds approvals and never removes a scan finding.
 */
export interface RegistryApproval {
  /** "owner", "security", "it", or a team name. */
  role: string;
  by: string;
  at: string;
  decision: 'approve' | 'decline';
  /** Teams the skill is approved for; empty means everyone. */
  teams?: string[];
  /** Sites this decision added to the allowed list for this skill only. */
  allow_sites?: string[];
  note?: string;
  /** Ed25519 signature over the decision, by the approver's workspace key (paid edition). */
  signature?: string;
  key_id?: string;
}

export interface RegistryRecord {
  skill: string;
  version?: string;
  /** SHA-256 over every file's path and bytes. Any change, one word included, makes a new hash. */
  content_hash: string;
  rules_version: string;
  scanned_at: string;
  label: ScanLabel;
  counts: { block: number; ask: number; note: number };
  findings: ScanReport['findings'];
  scripts: string[];
  description?: string;
  /** Paid edition: the model review's flags (it can only add, never clear). */
  model_review?: { model: string; at: string; matches_purpose: boolean; summary: string; flags: { check: string; title: string; level: 'block' | 'ask' }[] };
  approvals?: RegistryApproval[];
  /** The content hash the approvals above apply to. A new hash needs new approvals. */
  approved_hash?: string;
  /** The last approved version, kept live while a newer one waits (paid edition). */
  approved_version?: string;
}

/** Short fingerprint of the rule set, so a rescan knows when the rules changed. */
export const RULES_VERSION = crypto.createHash('sha256').update(JSON.stringify(RULES)).digest('hex').slice(0, 12);

export function contentHash(files: ScanFile[]) {
  const h = crypto.createHash('sha256');
  for (const f of [...files].sort((a, b) => a.path.localeCompare(b.path))) h.update(f.path + '\0' + (f.text ?? `[binary ${f.bytes ?? 0}]`) + '\0');
  return h.digest('hex');
}

const file = (ws: Workspace, skill: string) => ws.records('registry', `${skill}.json`);

export function loadRecord(ws: Workspace, skill: string): RegistryRecord | undefined {
  const f = file(ws, skill);
  return fs.existsSync(f) ? readJson<RegistryRecord>(f) : undefined;
}

export function saveRecord(ws: Workspace, rec: RegistryRecord) { writeJson(file(ws, rec.skill), rec); }

export function listRecords(ws: Workspace): RegistryRecord[] {
  const d = ws.records('registry');
  if (!fs.existsSync(d)) return [];
  return fs.readdirSync(d).filter(n => n.endsWith('.json')).sort().map(n => readJson<RegistryRecord>(`${d}/${n}`));
}

/** Writes a scan into the skill's record, keeping approvals and the model review if the content is unchanged. */
export function recordScan(ws: Workspace, report: ScanReport, files: ScanFile[], version?: string): RegistryRecord {
  const prev = loadRecord(ws, report.name);
  const hash = contentHash(files);
  const same = prev?.content_hash === hash;
  const count = (l: string) => report.findings.filter(f => f.level === l).length;
  const rec: RegistryRecord = {
    skill: report.name, version, content_hash: hash, rules_version: RULES_VERSION, scanned_at: nowIso(),
    label: report.label, counts: { block: count('block'), ask: count('ask'), note: count('note') },
    findings: report.findings, scripts: report.scripts, description: report.description,
    ...(same && prev?.model_review ? { model_review: prev.model_review } : {}),
    ...(prev?.approvals ? { approvals: prev.approvals } : {}),
    ...(prev?.approved_hash ? { approved_hash: prev.approved_hash } : {}),
    ...(prev?.approved_version ? { approved_version: prev.approved_version } : {}),
  };
  saveRecord(ws, rec);
  return rec;
}

/** Reviewed means: scanned in its current form, not blocked, and approved for exactly this content. */
export function isReviewed(rec: RegistryRecord | undefined) {
  return !!rec && rec.label !== 'block' && !!rec.approved_hash && rec.approved_hash === rec.content_hash;
}
