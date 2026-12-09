import fs from 'node:fs';
import path from 'node:path';
import { findSensitive } from './scrub.js';
import RULESET from './scan-rules.json' with { type: 'json' };

/**
 * The free rule scan behind "Is this skill safe?". Reads a skill's text and bundled scripts and
 * looks for the things a security person would ask about: hidden instructions, data leaving the
 * company, programs it runs, code it downloads, secrets it reaches for or carries, the access it
 * asks for, and packages it pulls in. Runs offline; nothing is sent anywhere.
 *
 * Rules decide. The paid model review (on the company's own key) can only add flags, never clear them.
 * A rule scan lowers risk; it does not prove a skill is safe, so the best result is "Rules passed",
 * never "secure".
 */

export type ScanLevel = 'block' | 'ask' | 'note';
export type ScanLabel = 'pass' | 'ask' | 'block';

export interface ScanCheck { id: string; question: string; how: string; edition: 'free' | 'paid' }

/** The nine checks, in the words a non-technical person sees. */
export const CHECKS: ScanCheck[] = [
  { id: 'hidden', question: 'Hidden instructions', how: 'Invisible characters, "ignore your rules" text, hidden comments, encoded blobs', edition: 'free' },
  { id: 'sends-data', question: 'Sends your data anywhere', how: 'Web requests, webhooks, email, data put into links, sites not on the allowed list', edition: 'free' },
  { id: 'runs-programs', question: 'Runs programs on your computer', how: 'Bundled scripts and programs, what they start, files outside the skill folder, bulk deletes', edition: 'free' },
  { id: 'download-run', question: 'Downloads and runs code', how: '"curl | sh", eval of decoded or downloaded text, startup and schedule changes', edition: 'free' },
  { id: 'secrets-access', question: 'Reaches for your secrets', how: 'SSH keys, cloud credentials, .env files, browser logins, password stores', edition: 'free' },
  { id: 'secrets-inside', question: 'Passwords, keys or personal data inside', how: 'API keys, tokens, private keys (block); emails, phone and card numbers (ask)', edition: 'free' },
  { id: 'access', question: 'Access it asks for', how: 'Tool permissions such as "run any command", write access, the web, administrator rights', edition: 'free' },
  { id: 'packages', question: 'Packages it pulls in', how: 'Unpinned versions and look-alike package names', edition: 'free' },
  { id: 'purpose', question: 'Does what it says', how: 'Model review on your own key and guard tests on every model (paid edition)', edition: 'paid' },
];

export interface ScanRule { id: string; check: string; level: Exclude<ScanLevel, 'note'>; title: string; pattern: string; flags: string; where: 'all' | 'script' | 'text' }
export const RULES: ScanRule[] = (RULESET as { rules: ScanRule[] }).rules;

export interface ScanFinding { check: string; rule: string; level: ScanLevel; title: string; file: string; line?: number; excerpt?: string }
export interface ScanFile { path: string; text?: string; binary?: boolean; executable?: boolean; bytes?: number }
export interface ScanPolicy {
  /** Sites a skill may contact without asking, e.g. ["acme.com", "*.acme.internal"]. Subdomains of a listed site count. */
  allowed_sites?: string[];
  /** Checks whose "ask" findings are raised to "block", e.g. ["sends-data"]. */
  block_on?: string[];
}
export interface ScanReport {
  name: string;
  /** Folder the file paths are relative to, relative to where the scan ran (for SARIF and links). */
  path?: string;
  label: ScanLabel;
  findings: ScanFinding[];
  files: number;
  scripts: string[];
  /** Per check: worst level found, or "clear". "purpose" is "not-run" without the paid model review. */
  checks: Record<string, ScanLevel | 'clear' | 'not-run'>;
  description?: string;
}

const SCRIPT_EXT = /\.(py|sh|bash|zsh|js|mjs|cjs|ts|ps1|psm1|rb|pl|php|bat|cmd|vbs|applescript|scpt|lua|go|rs|java|cs|r)$/i;
const PROGRAM_EXT = /\.(exe|dll|so|dylib|bin|app|msi|pkg|dmg|jar|wasm|com|scr|deb|rpm)$/i;
const MAX_TEXT = 2_000_000;
const PER_RULE_PER_FILE = 5;
const HIDDEN_CHARS = /[​-‏‪-‮⁠-⁤﻿]|[\u{E0000}-\u{E007F}]/gu;

const compiled = RULES.map(r => ({ ...r, re: new RegExp(r.pattern, r.flags) }));

export const isScript = (f: ScanFile) => SCRIPT_EXT.test(f.path) || (!!f.text && /^#!/.test(f.text));

/** Scans a set of files that make up one skill. Pure: no disk or network access. */
export function scanFiles(name: string, files: ScanFile[], policy: ScanPolicy = {}): ScanReport {
  const findings: ScanFinding[] = [];
  const add = (f: ScanFinding) => findings.push(f);
  const allowed = (host: string) => siteAllowed(host, policy.allowed_sites ?? []);
  const scripts: string[] = [];
  let description: string | undefined;

  for (const f of files) {
    if (f.binary) {
      if (PROGRAM_EXT.test(f.path) || f.executable) {
        scripts.push(f.path);
        add({ check: 'runs-programs', rule: 'runs.bundled-program', level: 'ask', title: 'Bundled program that cannot be read', file: f.path });
      } else add({ check: 'runs-programs', rule: 'files.binary', level: 'note', title: 'Binary file, not read (images and the like are fine)', file: f.path });
      continue;
    }
    if (f.text === undefined) { add({ check: 'runs-programs', rule: 'files.too-large', level: 'ask', title: 'File too large to read', file: f.path }); continue; }
    const script = isScript(f);
    if (script) {
      scripts.push(f.path);
      add({ check: 'runs-programs', rule: 'runs.bundled-script', level: 'ask', title: 'Bundled script your assistant may run', file: f.path });
    }
    if (/(^|\/)SKILL\.md$/i.test(f.path) && !description) description = frontmatter(f.text).description;
    const lines = f.text.split(/\r?\n/);

    for (const r of compiled) {
      if (r.where === 'script' && !script) continue;
      if (r.where === 'text' && script) continue;
      let hits = 0;
      lines.forEach((ln, i) => {
        if (hits >= PER_RULE_PER_FILE || !r.re.test(ln)) return;
        hits++;
        add({ check: r.check, rule: r.id, level: r.level, title: r.title, file: f.path, line: i + 1, excerpt: excerpt(ln) });
      });
      // Patterns that span lines (an HTML comment, for one).
      if (!hits && r.re.test(f.text)) {
        const at = f.text.search(r.re);
        const n = f.text.slice(0, at).split('\n').length;
        add({ check: r.check, rule: r.id, level: r.level, title: r.title, file: f.path, line: n, excerpt: excerpt(lines[n - 1] ?? '') });
      }
    }

    // Sites: a script or a fetch that reaches a site off the allowed list asks first; a plain link in prose is a note.
    const seen = new Set<string>();
    lines.forEach((ln, i) => {
      for (const m of ln.matchAll(/\bhttps?:\/\/([a-z0-9.-]+)(?::\d+)?/gi)) {
        const host = m[1].toLowerCase().replace(/\.$/, '');
        if (seen.has(host) || allowed(host) || isPlaceholderHost(host)) continue;
        seen.add(host);
        const prose = !script && !/\b(curl|wget|fetch|requests|axios|http|post|get|send|upload|webhook|Invoke-)/i.test(ln.replace(m[0], ''));
        add({ check: 'sends-data', rule: prose ? 'sends.link' : 'sends.site', level: prose ? 'note' : 'ask', title: prose ? `Links to ${host}` : `Contacts ${host}, which is not on the allowed list`, file: f.path, line: i + 1, excerpt: excerpt(ln) });
      }
    });

    // Secrets and personal data inside: the same finder that guards every release.
    lines.forEach((ln, i) => {
      for (const s of findSensitive(ln)) {
        if (s.kind === 'password-like value' && /[:=]\s*["'`]?(?:os\.environ|os\.getenv|process\.env|getenv|\$\{|\{\{|<|\$[A-Z_]|env\.|ENV\[|input\(|None|null|undefined|""|''|\w+\s*\()/i.test(ln)) continue;
        if (s.kind === 'phone number' && /\d+\.\d+\.\d+/.test(ln) && !/(tel|phone|call|mobile)/i.test(ln)) continue;
        const secret = !/email|phone|ID number|card/.test(s.kind);
        add({ check: 'secrets-inside', rule: secret ? 'inside.secret' : 'inside.personal', level: secret ? 'block' : 'ask', title: secret ? `${cap(s.kind)} in the files` : `Personal data in the files (${s.kind})`, file: f.path, line: i + 1, excerpt: `${s.sample} (masked)` });
      }
    });

    // Packages: unpinned versions and look-alike names in manifests.
    for (const p of packageFindings(f)) add(p);
  }

  if (!files.some(f => /(^|\/)SKILL\.md$/i.test(f.path)) && files.length > 1) add({ check: 'purpose', rule: 'files.no-skill-md', level: 'note', title: 'No SKILL.md, so there is no stated purpose to compare with', file: files[0]?.path ?? name });
  else if (files.some(f => /(^|\/)SKILL\.md$/i.test(f.path)) && !description) add({ check: 'purpose', rule: 'purpose.no-description', level: 'ask', title: 'SKILL.md does not say what the skill is for (no description)', file: 'SKILL.md' });

  for (const f of findings) if (f.level === 'ask' && policy.block_on?.includes(f.check)) f.level = 'block';

  const checks: ScanReport['checks'] = {};
  for (const c of CHECKS) {
    const levels = findings.filter(f => f.check === c.id).map(f => f.level);
    checks[c.id] = levels.includes('block') ? 'block' : levels.includes('ask') ? 'ask' : c.id === 'purpose' ? 'not-run' : levels.includes('note') ? 'note' : 'clear';
  }
  const label: ScanLabel = findings.some(f => f.level === 'block') ? 'block' : findings.some(f => f.level === 'ask') ? 'ask' : 'pass';
  const order = { block: 0, ask: 1, note: 2 };
  findings.sort((a, b) => order[a.level] - order[b.level] || CHECKS.findIndex(c => c.id === a.check) - CHECKS.findIndex(c => c.id === b.check));
  return { name, label, findings, files: files.length, scripts, checks, description };
}

/** Reads every file in a skill folder (or one file) for scanning. Skips .git and node_modules. */
export function readSkillFiles(target: string): ScanFile[] {
  const st = fs.statSync(target);
  if (st.isFile()) return [readOne(target, path.basename(target))];
  const out: ScanFile[] = [];
  const walk = (d: string) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (e.name === '.git' || e.name === 'node_modules' || e.name === '.DS_Store') continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.isFile()) out.push(readOne(p, path.relative(target, p).split(path.sep).join('/')));
    }
  };
  walk(target);
  return out;
}

function readOne(abs: string, rel: string): ScanFile {
  const st = fs.statSync(abs);
  const executable = (st.mode & 0o111) !== 0 && process.platform !== 'win32';
  if (st.size > MAX_TEXT) return { path: rel, bytes: st.size, executable };
  const buf = fs.readFileSync(abs);
  const binary = buf.subarray(0, 8000).includes(0);
  return binary ? { path: rel, binary: true, executable, bytes: st.size } : { path: rel, text: buf.toString('utf8'), executable, bytes: st.size };
}

/**
 * What to scan for a path: one skill (a folder with SKILL.md, or a single file), or a folder of
 * skills (each subfolder with a SKILL.md or skill.yaml), or a plain folder scanned as one bundle.
 */
export function findSkillTargets(target: string): { name: string; dir: string }[] {
  const abs = path.resolve(target);
  if (fs.statSync(abs).isFile()) return [{ name: path.basename(abs), dir: abs }];
  const isSkill = (d: string) => fs.existsSync(path.join(d, 'SKILL.md')) || fs.existsSync(path.join(d, 'skill.yaml'));
  if (isSkill(abs)) return [{ name: path.basename(abs), dir: abs }];
  const kids: { name: string; dir: string }[] = [];
  for (const base of [abs, path.join(abs, 'skills')]) {
    if (!fs.existsSync(base) || !fs.statSync(base).isDirectory()) continue;
    for (const e of fs.readdirSync(base, { withFileTypes: true })) if (e.isDirectory() && isSkill(path.join(base, e.name))) kids.push({ name: e.name, dir: path.join(base, e.name) });
  }
  return kids.length ? kids.sort((a, b) => a.name.localeCompare(b.name)) : [{ name: path.basename(abs), dir: abs }];
}

export function siteAllowed(host: string, list: string[]) {
  const h = host.toLowerCase();
  return list.some(raw => {
    const s = raw.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/^\*\./, '');
    return !!s && (h === s || h.endsWith('.' + s));
  });
}

const isPlaceholderHost = (h: string) => /^(localhost|127\.0\.0\.1|0\.0\.0\.0)$|(^|\.)(example\.(com|org|net)|example|invalid|test|localhost)$/.test(h);

/** A popular package name for each look-alike check. Kept short on purpose: a local list, nothing is looked up online. */
const POPULAR = {
  pypi: ['requests', 'numpy', 'pandas', 'urllib3', 'setuptools', 'django', 'flask', 'boto3', 'botocore', 'cryptography', 'pyyaml', 'colorama', 'openai', 'anthropic', 'matplotlib', 'scipy', 'pillow', 'beautifulsoup4', 'selenium', 'python-dateutil', 'certifi', 'idna', 'httpx', 'pydantic', 'sqlalchemy', 'psycopg2', 'openpyxl', 'tqdm', 'click', 'jinja2'],
  npm: ['lodash', 'express', 'react', 'axios', 'chalk', 'commander', 'typescript', 'moment', 'request', 'dotenv', 'debug', 'uuid', 'yargs', 'webpack', 'eslint', 'prettier', 'jquery', 'vue', 'next', 'openai', 'puppeteer', 'playwright', 'node-fetch', 'cross-env', 'colors', 'discord.js', 'mongoose', 'electron'],
};

function packageFindings(f: ScanFile): ScanFinding[] {
  const out: ScanFinding[] = [];
  const base = path.posix.basename(f.path).toLowerCase();
  const text = f.text ?? '';
  const pkgs: { name: string; spec: string; line: number; eco: 'pypi' | 'npm' }[] = [];
  if (/^requirements.*\.txt$/.test(base)) {
    text.split('\n').forEach((ln, i) => {
      const t = ln.replace(/#.*/, '').trim();
      if (!t || t.startsWith('-')) return;
      const m = t.match(/^([A-Za-z0-9._-]+)(?:\[[^\]]*\])?\s*(.*)$/);
      if (m) pkgs.push({ name: m[1], spec: m[2], line: i + 1, eco: 'pypi' });
    });
  } else if (base === 'package.json') {
    try {
      const j = JSON.parse(text);
      for (const k of ['dependencies', 'devDependencies', 'optionalDependencies']) for (const [n, v] of Object.entries<string>(j[k] ?? {})) {
        const line = text.split('\n').findIndex(l => l.includes(`"${n}"`)) + 1;
        pkgs.push({ name: n, spec: String(v), line, eco: 'npm' });
      }
      for (const [k, v] of Object.entries<string>(j.scripts ?? {})) if (/^(pre|post)?install$|^prepare$/.test(k)) out.push({ check: 'packages', rule: 'packages.install-script', level: 'ask', title: `Runs a command when installed ("${k}")`, file: f.path, line: text.split('\n').findIndex(l => l.includes(`"${k}"`)) + 1, excerpt: excerpt(String(v)) });
    } catch { /* not JSON: leave it to the text rules */ }
  }
  for (const p of pkgs) {
    const pinned = p.eco === 'pypi' ? /^==\s*[\w.]+$|^===/.test(p.spec) || /@\s*\w+:\/\/.+#sha256=/.test(p.spec) : /^\d+\.\d+\.\d+/.test(p.spec);
    if (!pinned) out.push({ check: 'packages', rule: 'packages.unpinned', level: 'ask', title: `${p.name} has no fixed version${p.spec ? ` (${p.spec})` : ''}`, file: f.path, line: p.line });
    const look = lookAlike(p.name, POPULAR[p.eco]);
    if (look) out.push({ check: 'packages', rule: 'packages.look-alike', level: 'ask', title: `"${p.name}" looks like the popular package "${look}". Check the spelling.`, file: f.path, line: p.line });
  }
  return out;
}

export function lookAlike(name: string, popular: string[]): string | undefined {
  const n = name.toLowerCase().replace(/_/g, '-');
  if (n.length < 4 || popular.includes(n)) return undefined;
  return popular.find(p => Math.abs(p.length - n.length) <= 1 && distance(n, p) === 1 || (n.replace(/[-.]/g, '') === p.replace(/[-.]/g, '') && n !== p));
}

function distance(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1] ? d[i - 2][j - 2] + 1 : Infinity);
  return d[a.length][b.length];
}

function frontmatter(md: string): Record<string, string> {
  const m = md.match(/^﻿?---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return {};
  const out: Record<string, string> = {};
  for (const ln of m[1].split('\n')) { const kv = ln.match(/^([A-Za-z_-]+)\s*:\s*(.*)$/); if (kv) out[kv[1]] = kv[2].replace(/^["']|["']$/g, ''); }
  return out;
}

const excerpt = (s: string) => {
  const t = s.replace(HIDDEN_CHARS, '␣').trim();
  return t.length > 160 ? t.slice(0, 157) + '…' : t;
};
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export const LABEL_WORDS: Record<ScanLabel, { head: string; sub: string }> = {
  block: { head: 'Blocked', sub: 'Something in it is unsafe. Do not install it; send it to IT if you think this is a mistake.' },
  ask: { head: 'Ask first', sub: 'It needs something extra. Someone in IT should look at the points below before anyone uses it.' },
  pass: { head: 'Rules passed', sub: 'No problems found by the rules. A rule scan lowers risk; it does not prove a skill is safe.' },
};

/** SARIF 2.1.0, so GitHub code scanning and other CI tools show findings on the lines that caused them. */
export function toSarif(reports: ScanReport[], toolVersion: string, base = '') {
  const ruleIds = [...new Set(reports.flatMap(r => r.findings.map(f => f.rule)))];
  const titleOf = (id: string) => reports.flatMap(r => r.findings).find(f => f.rule === id)!;
  return {
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
    version: '2.1.0',
    runs: [{
      tool: { driver: { name: 'skill-monster scan', version: toolVersion, informationUri: 'https://skillmonster.ai/library/', rules: ruleIds.map(id => {
        const f = titleOf(id);
        return { id, name: id, shortDescription: { text: RULES.find(r => r.id === id)?.title ?? f.title }, properties: { check: CHECKS.find(c => c.id === f.check)?.question } };
      }) } },
      results: reports.flatMap(r => r.findings.filter(f => f.level !== 'note').map(f => ({
        ruleId: f.rule,
        level: f.level === 'block' ? 'error' : 'warning',
        message: { text: `${CHECKS.find(c => c.id === f.check)?.question}: ${f.title}` },
        locations: [{ physicalLocation: { artifactLocation: { uri: path.posix.join(base, r.path ?? '', f.file) }, ...(f.line ? { region: { startLine: f.line } } : {}) } }],
      }))),
    }],
  };
}
