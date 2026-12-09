import fs from 'node:fs';
import path from 'node:path';
import type { ModelConfig, ReleaseRecord } from './types.js';
import { nowIso, readJson, writeJson, type Workspace } from './workspace.js';
import { listReleases, readReleasedBundle, gradeContext } from './release.js';
import { loadSkill, loadTestsFrom, trustFooterInstruction } from './skill.js';
import { runTests } from './guard.js';
import { signObject, verifyObject } from './sign.js';

/**
 * The model upgrade report. When a vendor ships a new model, every skill's signed releases
 * are tested on it with their own guard tests, newest first. The report says which skills
 * still answer right, and which stay pinned to the last version that passed. Assistants on
 * that model are served by this record once it is adopted (servedVersion reads it).
 */

export type UpgradeStatus = 'ready' | 'pinned' | 'held' | 'not-run' | 'unreleased';

export interface VersionTry { version: string; pass: number; total: number; failed: string[]; reasons: Record<string, string> }

export interface UpgradeSkill {
  skill: string;
  title: string;
  owner: string;
  status: UpgradeStatus;
  /** Newest signed release. */
  latest?: string;
  /** Version people on the new model get: the newest release that passed on it. */
  serves?: string;
  /** The same skill on the model this one would replace, from the latest release's works-on check. */
  before?: { model?: string; version: string; pass: number; total: number; tested: boolean };
  /** Releases tested on the new model, newest first. Stops at the first that passes. */
  tried: VersionTry[];
  /** Why it wasn't run (no key, offline). */
  note?: string;
}

export interface ModelUpgradeReport {
  kind: 'skill-monster/model-check';
  /** Works-on name the new model answers as, e.g. "Claude". */
  name: string;
  provider: ModelConfig['provider'];
  /** Vendor model id that was checked, e.g. claude-opus-5-5. */
  model: string;
  /** Model id configured under that name when the check ran (what it would replace), if any. */
  replaces?: string;
  checked_at: string;
  checked_by: string;
  skills: UpgradeSkill[];
  summary: { ready: number; pinned: number; held: number; not_run: number; unreleased: number; total: number; regressions: string[] };
  /** Set by "models adopt": when this model became the one people use under name. */
  adopted_at?: string;
  key_id?: string;
  signature?: string;
}

export interface CheckOptions {
  /** Works-on name, e.g. "Claude". Defaults to the configured model with the same provider. */
  name?: string;
  provider?: ModelConfig['provider'];
  key_env?: string;
  base_url?: string;
  command?: string[];
  /** Older releases to try after the newest fails. Default 3. */
  depth?: number;
  skills?: string[];
  /** Use the offline stand-in instead of calling the vendor (demos and CI without keys). */
  offline?: boolean;
  by?: string;
  onProgress?: (msg: string) => void;
}

const PROVIDER_BY_PREFIX: [RegExp, ModelConfig['provider']][] = [
  [/^claude/i, 'anthropic'], [/^(gpt|o\d|chatgpt)/i, 'openai'], [/^gemini/i, 'gemini'],
];
const VENDOR: Partial<Record<ModelConfig['provider'], string>> = { anthropic: 'Anthropic', openai: 'OpenAI', gemini: 'Google' };
const KEY_ENV: Partial<Record<ModelConfig['provider'], string>> = { anthropic: 'ANTHROPIC_API_KEY', openai: 'OPENAI_API_KEY', gemini: 'GEMINI_API_KEY' };

export function guessProvider(model: string): ModelConfig['provider'] | undefined {
  return PROVIDER_BY_PREFIX.find(([re]) => re.test(model))?.[1];
}

/** Works out which configured model a new model id would replace, and how to call it. */
export function resolveTarget(ws: Workspace, model: string, opts: CheckOptions = {}): { target: ModelConfig; current?: ModelConfig } {
  let current = opts.name ? ws.config.models.find(m => m.name.toLowerCase() === opts.name!.toLowerCase()) : undefined;
  const provider = opts.provider ?? current?.provider ?? guessProvider(model);
  if (!current && !opts.name && provider) {
    const same = ws.config.models.filter(m => m.provider === provider);
    if (same.length === 1) current = same[0];
    else if (same.length > 1) throw new Error(`More than one ${provider} model is configured (${same.map(m => m.name).join(', ')}). Say which one ${model} would replace: --for <name>.`);
  }
  if (!provider) throw new Error(`Can't tell who makes ${model}. Add --provider anthropic|openai|gemini|openai-compatible|command, or --for <a configured model name>.`);
  const name = current?.name ?? opts.name ?? model;
  const target: ModelConfig = {
    name, provider: opts.offline ? 'offline' : provider, model,
    key_env: opts.key_env ?? (current?.provider === provider ? current?.key_env : undefined) ?? KEY_ENV[provider],
    base_url: opts.base_url ?? (current?.provider === provider ? current?.base_url : undefined),
    command: opts.command ?? (current?.provider === provider ? current?.command : undefined),
    timeout: current?.timeout,
  };
  return { target, current };
}

/** Runs every skill's guard tests on a new model and writes the signed upgrade report. */
export async function checkModel(ws: Workspace, model: string, opts: CheckOptions = {}): Promise<ModelUpgradeReport> {
  const { target, current } = resolveTarget(ws, model, opts);
  const depth = Math.max(0, opts.depth ?? 3);
  const skills: UpgradeSkill[] = [];
  for (const n of opts.skills ?? ws.listSkills()) {
    const meta = loadSkill(ws, n);
    const rels = listReleases(ws, n);
    const latest = rels[0];
    const row: UpgradeSkill = { skill: n, title: meta.title, owner: meta.owner, status: 'unreleased', latest: latest?.version, tried: [] };
    if (latest) {
      const w = latest.works_on[target.name];
      if (w) row.before = { model: current?.model, version: latest.version, pass: w.pass, total: w.total, tested: w.tested };
    }
    for (const rel of rels.slice(0, depth + 1)) {
      opts.onProgress?.(`${n} ${rel.version} on ${model}`);
      const r = await tryRelease(ws, rel, target);
      if (r.skipped) { row.status = 'not-run'; row.note = r.skipped.replace(/^(skipped|error): /, ''); break; }
      row.tried.push(r.result);
      if (!r.result.failed.length && r.result.total > 0) { row.serves = rel.version; break; }
    }
    if (row.status !== 'not-run' && latest) row.status = !row.serves ? 'held' : row.serves === latest.version ? 'ready' : 'pinned';
    skills.push(row);
  }
  const count = (s: UpgradeStatus) => skills.filter(x => x.status === s).length;
  const report: ModelUpgradeReport = {
    kind: 'skill-monster/model-check', name: target.name, provider: target.provider, model,
    replaces: current && current.model !== model ? current.model : undefined,
    checked_at: nowIso(), checked_by: opts.by ?? ws.config.curator, skills,
    summary: {
      ready: count('ready'), pinned: count('pinned'), held: count('held'), not_run: count('not-run'), unreleased: count('unreleased'), total: skills.length,
      // Skills that were right on the current model and aren't (on their latest version) on the new one.
      regressions: skills.filter(s => (s.status === 'pinned' || s.status === 'held') && s.before?.tested && s.before.pass === s.before.total).map(s => s.skill),
    },
  };
  return saveCheck(ws, report);
}

async function tryRelease(ws: Workspace, rel: ReleaseRecord, target: ModelConfig): Promise<{ result: VersionTry; skipped?: string }> {
  const { meta, text } = readReleasedBundle(ws, rel);
  const testsDir = path.join(ws.records('releases', rel.skill, rel.version), 'files', 'tests');
  const tests = loadTestsFrom(testsDir, path.join(ws.skillDir(rel.skill), 'tests'));
  const r = await runTests(text, trustFooterInstruction(meta), tests, target, { grade: gradeContext(ws, rel.skill) });
  const reasons = Object.fromEntries(r.outcomes.filter(o => !o.pass).map(o => [o.id, o.reason]));
  return { result: { version: rel.version, pass: r.pass, total: r.total, failed: r.failed, reasons }, skipped: r.skipped };
}

const slug = (s: string) => s.replace(/[^A-Za-z0-9._-]+/g, '-');
export const checkDir = (ws: Workspace, name?: string) => name ? ws.records('model-checks', slug(name)) : ws.records('model-checks');
const checkFile = (ws: Workspace, name: string, model: string) => path.join(checkDir(ws, name), `${slug(model)}.json`);

function saveCheck(ws: Workspace, r: ModelUpgradeReport): ModelUpgradeReport {
  const { key_id: _k, signature: _s, ...body } = r;
  const signed = signObject(ws, body);
  writeJson(checkFile(ws, r.name, r.model), signed);
  return signed;
}

/** A check for this exact model id, if one was run and its signature holds. */
export function loadCheck(ws: Workspace, name: string, model: string): ModelUpgradeReport | undefined {
  const f = checkFile(ws, name, model);
  if (!fs.existsSync(f)) return undefined;
  const r = readJson<ModelUpgradeReport>(f);
  return verifyObject(ws, r) ? r : undefined;
}

/** Every check on disk, newest first, with whether its signature holds. */
export function listChecks(ws: Workspace): (ModelUpgradeReport & { verified: boolean })[] {
  const root = checkDir(ws);
  if (!fs.existsSync(root)) return [];
  const out: (ModelUpgradeReport & { verified: boolean })[] = [];
  for (const d of fs.readdirSync(root)) {
    const dir = path.join(root, d);
    if (!fs.statSync(dir).isDirectory()) continue;
    for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.json'))) {
      try { const r = readJson<ModelUpgradeReport>(path.join(dir, f)); out.push({ ...r, verified: verifyObject(ws, r) }); } catch { /* not a check */ }
    }
  }
  return out.sort((a, b) => b.checked_at.localeCompare(a.checked_at));
}

/**
 * Makes the checked model the one people use under its name: updates skill-monster.yaml and
 * stamps the report. From then on each skill is served at the version the report pinned.
 */
export function adoptModel(ws: Workspace, name: string, model: string, opts: { force?: boolean } = {}): { report?: ModelUpgradeReport; previous?: string } {
  const report = loadCheck(ws, name, model);
  if (!report && !opts.force) throw new Error(`No upgrade check for ${model} under ${name} yet. Run: skill-monster models check ${model} --for ${name}`);
  const i = ws.config.models.findIndex(m => m.name === name);
  if (i < 0) {
    if (!report) throw new Error(`No model called ${name} in skill-monster.yaml.`);
    ws.config.models.push({ name, provider: report.provider, model, key_env: KEY_ENV[report.provider] });
  }
  const previous = i >= 0 ? ws.config.models[i].model : undefined;
  if (i >= 0) ws.config.models[i] = { ...ws.config.models[i], model };
  ws.saveConfig();
  if (report) { report.adopted_at = nowIso(); return { report: saveCheck(ws, report), previous }; }
  return { previous };
}

/**
 * What a check says about one release on the model currently configured under name:
 * true passed, false failed, "untested" signed before the check but not tried, undefined no check.
 */
export function checkVerdict(ws: Workspace, name: string, rel: ReleaseRecord): boolean | 'untested' | undefined {
  const cfg = ws.config.models.find(m => m.name === name);
  if (!cfg) return undefined;
  const c = loadCheck(ws, name, cfg.model);
  if (!c) return undefined;
  const s = c.skills.find(x => x.skill === rel.skill);
  const t = s?.tried.find(x => x.version === rel.version);
  if (t) return t.failed.length === 0 && t.total > 0;
  // Released after the check: its own works-on check ran on this model already.
  if (rel.signed_at > c.checked_at) return undefined;
  return 'untested';
}

export const STATUS_WORDS: Record<UpgradeStatus, string> = {
  ready: 'Still right', pinned: 'Pinned', held: 'Held', 'not-run': 'Not run', unreleased: 'Unreleased',
};

export function headline(r: ModelUpgradeReport): string {
  const s = r.summary, released = s.total - s.unreleased;
  const tested = released - s.not_run;
  if (!released) return `No released skills to check on ${r.model} yet.`;
  if (!tested) return `${r.model} wasn't run: ${r.skills.find(x => x.note)?.note ?? 'no key'}.`;
  const parts = [`${s.ready} of ${tested} skill${tested === 1 ? ' still answers' : 's still answer'} right on ${r.model}.`];
  if (s.pinned) parts.push(`${s.pinned} stay${s.pinned === 1 ? 's' : ''} pinned to the last version that passed.`);
  if (s.held) parts.push(`${s.held} ha${s.held === 1 ? 's' : 've'} no version that passes, so people on ${r.model} don't get ${s.held === 1 ? 'it' : 'them'} until it's fixed.`);
  return parts.join(' ');
}

/** Markdown for the curator, the CI summary and the exec sponsor. Skill names, versions and test ids; no answers. */
export function upgradeMarkdown(r: ModelUpgradeReport, opts: { org?: string } = {}): string {
  const s = r.summary;
  const lines = [
    `# Model upgrade report: ${r.model}`,
    '',
    `${opts.org ? `${opts.org} · ` : ''}${r.name}${r.replaces ? ` (now ${r.replaces})` : ''} · checked ${r.checked_at.slice(0, 10)} by ${r.checked_by}${r.adopted_at ? ` · adopted ${r.adopted_at.slice(0, 10)}` : ''}`,
    '',
    `**${headline(r)}**`,
    '',
    `| Still right | Pinned | Held | Not run |`, `|---|---|---|---|`, `| ${s.ready} | ${s.pinned} | ${s.held} | ${s.not_run} |`,
    '',
    `| Skill | ${r.replaces ? `On ${r.replaces}` : 'Before'} | On ${r.model} | People on ${r.model} get | Failing tests |`, '|---|---|---|---|---|',
  ];
  for (const k of r.skills) {
    const latestTry = k.tried[0];
    const before = k.before ? (k.before.tested ? `${k.before.pass} / ${k.before.total}` : 'not run') : '–';
    const now = k.status === 'unreleased' ? 'unreleased' : k.status === 'not-run' ? `not run (${k.note ?? ''})` : latestTry ? `${latestTry.pass} / ${latestTry.total}` : '–';
    const gets = k.status === 'ready' ? `${k.serves} ✓` : k.status === 'pinned' ? `${k.serves} (pinned; ${k.latest} held)` : k.status === 'held' ? 'nothing until fixed' : '–';
    lines.push(`| ${k.skill} ${k.latest ?? ''} | ${before} | ${now} | ${gets} | ${latestTry?.failed.join(', ') || '–'} |`);
  }
  if (s.regressions.length) lines.push('', `Right on ${r.replaces ?? 'the current model'}, wrong on ${r.model}: ${s.regressions.join(', ')}. Fix them through a correction, then release; the new version is tested on every model.`);
  lines.push('', `_Each skill's own guard tests, run on your own ${VENDOR[r.provider] ?? 'model'} account. A skill that fails stays on its last passing version, so switching models can't make answers wrong. Nothing was sent anywhere else._`);
  return lines.join('\n') + '\n';
}

/** Vendor model lists, so a nightly job can spot a new model before anyone asks. Uses your keys. */
export async function vendorModels(provider: ModelConfig['provider'], keyEnv?: string): Promise<{ id: string; created?: string }[]> {
  const key = process.env[keyEnv ?? KEY_ENV[provider] ?? ''];
  if (!key) throw new Error(`${keyEnv ?? KEY_ENV[provider]} is not set`);
  const get = async (url: string, headers: Record<string, string>) => {
    const r = await fetch(url, { headers });
    if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 200)}`);
    return r.json() as Promise<any>;
  };
  if (provider === 'anthropic') {
    const j = await get('https://api.anthropic.com/v1/models?limit=100', { 'x-api-key': key, 'anthropic-version': '2023-06-01' });
    return (j.data ?? []).map((m: any) => ({ id: m.id, created: m.created_at }));
  }
  if (provider === 'openai') {
    const j = await get('https://api.openai.com/v1/models', { Authorization: `Bearer ${key}` });
    return (j.data ?? []).filter((m: any) => /^(gpt|o\d)/.test(m.id)).map((m: any) => ({ id: m.id, created: m.created ? new Date(m.created * 1000).toISOString() : undefined }));
  }
  if (provider === 'gemini') {
    const j = await get('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { 'x-goog-api-key': key });
    return (j.models ?? []).filter((m: any) => (m.supportedGenerationMethods ?? []).includes('generateContent')).map((m: any) => ({ id: String(m.name).replace(/^models\//, '') }));
  }
  throw new Error(`Can't list ${provider} models`);
}

/** Models a vendor offers, for each configured model, that haven't been checked yet. */
export async function newModels(ws: Workspace): Promise<{ name: string; provider: string; current: string; unchecked: string[]; error?: string }[]> {
  const out = [];
  for (const m of ws.config.models.filter(x => x.provider === 'anthropic' || x.provider === 'openai' || x.provider === 'gemini')) {
    try {
      const list = await vendorModels(m.provider, m.key_env);
      const cur = list.find(x => x.id === m.model);
      const checked = new Set(listChecks(ws).filter(c => c.name === m.name).map(c => c.model));
      // Newer than the current model when the vendor gives dates; otherwise every model of the same family.
      const family = m.model.split(/[-.]/)[0];
      const unchecked = list.filter(x => x.id !== m.model && !checked.has(x.id) && x.id.startsWith(family) && (!cur?.created || !x.created || x.created > cur.created)).map(x => x.id);
      out.push({ name: m.name, provider: m.provider, current: m.model, unchecked });
    } catch (e) { out.push({ name: m.name, provider: m.provider, current: m.model, unchecked: [], error: (e as Error).message }); }
  }
  return out;
}
