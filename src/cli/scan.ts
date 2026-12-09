import fs from 'node:fs';
import path from 'node:path';
import { c } from './ui.js';
import { Workspace } from '../core/workspace.js';
import { loadSkill, readContent } from '../core/skill.js';
import { recordScan } from '../core/registry.js';
import { CHECKS, LABEL_WORDS, findSkillTargets, readSkillFiles, scanFiles, toSarif, type ScanFile, type ScanPolicy, type ScanReport } from '../core/scan.js';

/**
 * Resolves what "skill-monster scan" was pointed at and scans it. Works with or without a
 * workspace: names are skills in the workspace, anything else is a path (a skill folder, a folder
 * of skills, or one file). With no arguments: every skill in the workspace, or the current folder.
 */
export async function scanTargets(args: string[], opts: { allow?: string; sarif?: string; version: string }): Promise<ScanReport[]> {
  let ws: Workspace | undefined;
  try { ws = Workspace.find(); } catch { /* scanning a download outside any workspace is normal */ }
  const policy: ScanPolicy = {
    allowed_sites: [...(ws?.config.registry?.allowed_sites ?? []), ...(opts.allow?.split(',').map(s => s.trim()).filter(Boolean) ?? [])],
    block_on: ws?.config.registry?.block_on ?? [],
  };
  const reports: ScanReport[] = [];
  const cwd = process.cwd();
  const rel = (p: string) => path.relative(cwd, p).split(path.sep).join('/') || '.';
  const targets = args.length ? args : ws ? ws.listSkills() : ['.'];
  for (const t of targets) {
    if (ws && !fs.existsSync(t) && ws.listSkills().includes(t)) {
      reports.push({ ...(await scanWorkspaceSkill(ws, t, policy)), path: rel(ws.skillDir(t)) });
      continue;
    }
    if (!fs.existsSync(t)) throw new Error(`Nothing to scan at "${t}". Give a skill name${ws ? ` (${ws.listSkills().join(', ') || 'none yet'})` : ''}, a skill folder or a file.`);
    for (const s of findSkillTargets(t)) {
      const file = fs.statSync(s.dir).isFile();
      reports.push({ ...scanFiles(s.name, readSkillFiles(s.dir), policy), path: rel(file ? path.dirname(s.dir) : s.dir) });
    }
  }
  if (opts.sarif) fs.writeFileSync(opts.sarif, JSON.stringify(toSarif(reports, opts.version), null, 2) + '\n');
  return reports;
}

/** A workspace skill: its folder on disk plus any sections that live in the store (Notion, Confluence…). */
async function scanWorkspaceSkill(ws: Workspace, name: string, policy: ScanPolicy) {
  const dir = ws.skillDir(name);
  const files: ScanFile[] = fs.existsSync(dir) ? readSkillFiles(dir) : [];
  try {
    const meta = loadSkill(ws, name);
    const { entry, sections } = await readContent(ws, meta);
    const have = new Set(files.map(f => f.path));
    if (!have.has('SKILL.md') && entry) files.push({ path: 'SKILL.md', text: entry });
    for (const [id, text] of Object.entries(sections)) if (!have.has(`sections/${id}.md`)) files.push({ path: `sections/${id}.md`, text });
  } catch { /* store unreachable: scan what is on disk */ }
  const report = scanFiles(name, files, policy);
  let version: string | undefined;
  try { version = loadSkill(ws, name).version; } catch { /* no skill.yaml */ }
  recordScan(ws, report, files, version);
  return report;
}

export function printScan(reports: ScanReport[]) {
  const badge = (l: ScanReport['label']) => l === 'block' ? c.bite('✗ BLOCKED') : l === 'ask' ? c.warn('! ASK FIRST') : c.monster('✓ RULES PASSED');
  for (const r of reports) {
    console.log(`\n${c.hi(r.name)}  ${badge(r.label)}  ${c.dim(`${r.files} file${r.files === 1 ? '' : 's'}${r.scripts.length ? ` · ${r.scripts.length} script${r.scripts.length === 1 ? '' : 's'}` : ''}`)}`);
    console.log(`  ${LABEL_WORDS[r.label].sub}`);
    for (const ch of CHECKS) {
      const st = r.checks[ch.id];
      const n = r.findings.filter(f => f.check === ch.id && f.level !== 'note').length;
      const mark = st === 'block' ? c.bite(`✗ ${n}`) : st === 'ask' ? c.warn(`! ${n}`) : st === 'not-run' ? c.dim('– paid model review') : c.monster('✓');
      console.log(`  ${ch.question.padEnd(42)} ${mark}`);
    }
    const shown = r.findings.filter(f => f.level !== 'note');
    if (shown.length) console.log('');
    for (const f of shown) {
      const tag = f.level === 'block' ? c.bite('BLOCK') : c.warn('ASK  ');
      console.log(`  ${tag} ${f.title} ${c.dim(`${f.file}${f.line ? `:${f.line}` : ''}`)}`);
      if (f.excerpt) console.log(`        ${c.dim(f.excerpt)}`);
    }
    const notes = r.findings.filter(f => f.level === 'note');
    if (notes.length) console.log(c.dim(`\n  ${notes.length} note${notes.length === 1 ? '' : 's'} (links to other sites, images): add --json to see them.`));
  }
  if (reports.length > 1) {
    const n = (l: string) => reports.filter(r => r.label === l).length;
    console.log(`\n${c.hi(`${reports.length} skills`)}: ${c.monster(`${n('pass')} rules passed`)} · ${c.warn(`${n('ask')} ask first`)} · ${c.bite(`${n('block')} blocked`)}`);
  }
  console.log(c.dim('\nRules only, run on this computer; nothing was sent anywhere. A scan lowers risk, it does not prove a skill is safe.'));
}
