// Model upgrade report: rerun every skill's guard tests on a new model, pin what fails.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Workspace, defaultConfig, readJson, writeJson } from '../src/core/workspace.js';
import { ensureKey } from '../src/core/sign.js';
import { release, servedVersion } from '../src/core/release.js';
import { saveSkill } from '../src/core/skill.js';
import { checkModel, adoptModel, loadCheck, listChecks, resolveTarget, upgradeMarkdown, headline, guessProvider, checkDir } from '../src/core/models.js';
import type { ModelConfig } from '../src/core/types.js';

process.env.SKILL_MONSTER_KEY_DIR ??= fs.mkdtempSync(path.join(os.tmpdir(), 'sm-keys-'));
const node = process.execPath;

/** A stand-in model that answers right, unless the skill text holds a marker it can't handle. */
const model = (breaksOn: string): string[] => [node, '-e',
  `let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{process.stdout.write(s.includes(${JSON.stringify(breaksOn)})?'Refunds close at 6pm.':'Refunds close at 5pm CET.')})`];

function workspace() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sm-models-'));
  const cfg = defaultConfig('Acme', 'priya');
  cfg.models = [
    { name: 'Claude', provider: 'command', model: 'claude-sonnet-5-5', command: model('NEVER') },
    { name: 'GPT', provider: 'command', model: 'gpt-5-mini', command: model('NEVER') },
  ];
  const ws = new Workspace(dir, cfg);
  ws.saveConfig();
  ensureKey(ws);
  return ws;
}

function skill(ws: Workspace, name: string, rule: string) {
  const d = ws.skillDir(name);
  fs.mkdirSync(path.join(d, 'sections'), { recursive: true });
  fs.mkdirSync(path.join(d, 'tests'), { recursive: true });
  saveSkill(ws, { name, title: name, version: '1.0.0', owner: 'priya', description: 'Refund rules.', sections: ['rules'] });
  fs.writeFileSync(path.join(d, 'SKILL.md'), `---\nname: ${name}\ndescription: Refund rules.\n---\n# ${name}\n`);
  fs.writeFileSync(path.join(d, 'sections', 'rules.md'), rule);
  fs.writeFileSync(path.join(d, 'tests', 'test-01.yaml'), 'id: test-01\nquestion: When do refunds close?\nexpect:\n  include: [["5pm"]]\n');
}

const setRule = (ws: Workspace, name: string, rule: string) => fs.writeFileSync(path.join(ws.skillDir(name), 'sections', 'rules.md'), rule);

test('guesses the vendor and which configured model a new id replaces', () => {
  assert.equal(guessProvider('claude-opus-5-5'), 'anthropic');
  assert.equal(guessProvider('gpt-6'), 'openai');
  assert.equal(guessProvider('gemini-3-pro'), 'gemini');
  assert.equal(guessProvider('llama-5'), undefined);
  const ws = workspace();
  ws.config.models = [
    { name: 'Claude', provider: 'anthropic', model: 'claude-sonnet-5-5', key_env: 'CO_KEY' },
    { name: 'GPT', provider: 'openai', model: 'gpt-5-mini', key_env: 'OPENAI_API_KEY' },
  ];
  const { target, current } = resolveTarget(ws, 'claude-opus-5-5');
  assert.equal(target.name, 'Claude');
  assert.equal(target.key_env, 'CO_KEY', 'keeps the company key variable');
  assert.equal(current?.model, 'claude-sonnet-5-5');
  assert.throws(() => resolveTarget(ws, 'llama-5'), /Can't tell who makes llama-5/);
  ws.config.models.push({ name: 'Claude EU', provider: 'anthropic', model: 'claude-haiku-5-5' });
  assert.throws(() => resolveTarget(ws, 'claude-opus-5-5'), /More than one anthropic model/);
  assert.equal(resolveTarget(ws, 'claude-opus-5-5', { name: 'Claude EU' }).target.name, 'Claude EU');
});

test('a new model: still-right skills move, failing ones stay pinned, nothing changes until adopted', async () => {
  const ws = workspace();
  skill(ws, 'refunds', 'Refunds close at 5pm CET.');
  skill(ws, 'returns', 'Refunds close at 5pm CET.');
  skill(ws, 'pricing', 'Refunds close at 5pm CET. TRICKY');
  await release(ws, 'refunds', { version: '1.0.0', git: false });
  await release(ws, 'returns', { version: '1.0.0', git: false });
  setRule(ws, 'returns', 'Refunds close at 5pm CET. TRICKY clause added in 1.1.0.');
  await release(ws, 'returns', { version: '1.1.0', git: false });
  await release(ws, 'pricing', { version: '1.0.0', git: false });
  skill(ws, 'drafts', 'Not released.');

  // The new model can't handle the TRICKY text: returns 1.1.0 and pricing fail on it.
  const r = await checkModel(ws, 'claude-opus-5-5', { name: 'Claude', command: model('TRICKY') });
  const by = Object.fromEntries(r.skills.map(s => [s.skill, s]));
  assert.equal(r.name, 'Claude');
  assert.equal(r.replaces, 'claude-sonnet-5-5');
  assert.equal(by.refunds.status, 'ready');
  assert.equal(by.refunds.serves, '1.0.0');
  assert.equal(by.returns.status, 'pinned');
  assert.equal(by.returns.serves, '1.0.0');
  assert.deepEqual(by.returns.tried.map(t => t.version), ['1.1.0', '1.0.0']);
  assert.deepEqual(by.returns.tried[0].failed, ['test-01']);
  assert.match(by.returns.tried[0].reasons['test-01'], /5pm/);
  assert.equal(by.pricing.status, 'held');
  assert.equal(by.drafts.status, 'unreleased');
  assert.deepEqual(r.summary, { ready: 1, pinned: 1, held: 1, not_run: 0, unreleased: 1, total: 4, regressions: ['pricing', 'returns'] });
  assert.match(headline(r), /^1 of 3 skills still answer right on claude-opus-5-5\. 1 stays pinned/);
  const md = upgradeMarkdown(r, { org: 'Acme' });
  assert.match(md, /\| returns 1\.1\.0 \| 1 \/ 1 \| 0 \/ 1 \| 1\.0\.0 \(pinned; 1\.1\.0 held\) \| test-01 \|/);
  assert.match(md, /\| pricing 1\.0\.0 \| 1 \/ 1 \| 0 \/ 1 \| nothing until fixed/);
  assert.doesNotMatch(md, /Refunds close/, 'no answers or skill text in the report');

  // Not adopted yet: Claude still means the old model and serves the latest.
  assert.equal(servedVersion(ws, 'returns', 'Claude')?.version, '1.1.0');
  assert.ok(loadCheck(ws, 'Claude', 'claude-opus-5-5'));

  const { previous } = adoptModel(ws, 'Claude', 'claude-opus-5-5');
  assert.equal(previous, 'claude-sonnet-5-5');
  assert.equal(Workspace.find(ws.root).config.models[0].model, 'claude-opus-5-5', 'yaml updated');
  ws.config.models[0].command = model('TRICKY');
  assert.equal(servedVersion(ws, 'refunds', 'Claude')?.version, '1.0.0');
  assert.equal(servedVersion(ws, 'returns', 'Claude')?.version, '1.0.0', 'pinned to the last version that passed');
  assert.equal(servedVersion(ws, 'pricing', 'Claude'), undefined, 'held');
  assert.equal(servedVersion(ws, 'returns', 'GPT')?.version, '1.1.0', 'other models untouched');
  assert.ok(listChecks(ws)[0].adopted_at);

  // The fix ships as a new release, tested on the new model, and wins over the pin.
  setRule(ws, 'returns', 'Refunds close at 5pm CET. Clause reworded.');
  await release(ws, 'returns', { version: '1.2.0', git: false });
  assert.equal(servedVersion(ws, 'returns', 'Claude')?.version, '1.2.0');
});

test('older releases not tried by the check are not served on the new model', async () => {
  const ws = workspace();
  skill(ws, 'kb', 'Refunds close at 5pm CET.');
  await release(ws, 'kb', { version: '1.0.0', git: false });
  setRule(ws, 'kb', 'Refunds close at 5pm CET. TRICKY');
  await release(ws, 'kb', { version: '1.1.0', git: false });
  const r = await checkModel(ws, 'claude-opus-5-5', { name: 'Claude', command: model('TRICKY'), depth: 0 });
  assert.equal(r.skills[0].status, 'held');
  assert.equal(r.skills[0].tried.length, 1);
  adoptModel(ws, 'Claude', 'claude-opus-5-5');
  assert.equal(servedVersion(ws, 'kb', 'Claude'), undefined, '1.0.0 was never tested on the new model');
  ws.config.allow_untested = true;
  assert.equal(servedVersion(ws, 'kb', 'Claude')?.version, '1.0.0');
});

test('a tampered report is ignored, and a missing key is reported, not failed', async () => {
  const ws = workspace();
  skill(ws, 'kb', 'Refunds close at 5pm CET. TRICKY');
  await release(ws, 'kb', { version: '1.0.0', git: false });
  await checkModel(ws, 'claude-opus-5-5', { name: 'Claude', command: model('TRICKY') });
  const f = path.join(checkDir(ws, 'Claude'), 'claude-opus-5-5.json');
  const rec = readJson<any>(f);
  rec.skills[0].tried[0].failed = [];
  writeJson(f, rec);
  assert.equal(loadCheck(ws, 'Claude', 'claude-opus-5-5'), undefined);
  assert.equal(listChecks(ws)[0].verified, false);
  assert.throws(() => adoptModel(ws, 'Claude', 'claude-opus-5-5'), /No upgrade check/);

  delete process.env.SM_TEST_NO_KEY;
  const nokey = await checkModel(ws, 'gpt-6', { name: 'GPT', provider: 'openai', key_env: 'SM_TEST_NO_KEY' });
  assert.equal(nokey.skills[0].status, 'not-run');
  assert.match(nokey.skills[0].note ?? '', /SM_TEST_NO_KEY is not set/);
  assert.match(headline(nokey), /wasn't run/);
  const cfgModel: ModelConfig | undefined = ws.config.models.find(m => m.name === 'GPT');
  assert.equal(cfgModel?.model, 'gpt-5-mini', 'checking never changes the config');
});
