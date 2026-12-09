/*
 * Skill Monster rule scan, browser edition. Runs the same rules file as "skill-monster scan"
 * (src/core/scan-rules.json) on text pasted or dropped into a page, so a skill never leaves the
 * computer. Used by the free checker at skillmonster.ai/check/, the Skill Library's checker page
 * and the Desk. The CLI adds checks that need the disk (binaries, package manifests in full).
 *
 *   SkillScan.scan([{ path: 'SKILL.md', text }], rules, { allowed_sites: ['acme.com'] })
 *   -> { label: 'pass'|'ask'|'block', findings: [{ check, rule, level, title, file, line, excerpt }] }
 */
(function (root) {
  'use strict';
  var HIDDEN = /[​-‏‪-‮⁠-⁤﻿]|[\uDB40][\uDC00-\uDC7F]/g;
  var SCRIPT = /\.(py|sh|bash|zsh|js|mjs|cjs|ts|ps1|psm1|rb|pl|php|bat|cmd|vbs|applescript|scpt|lua|go|rs|java|cs|r)$/i;
  var SECRETS = [
    [/\b(?:sk|pk|rk)-[A-Za-z0-9_\-]{16,}\b/, 'API key'], [/\bAKIA[0-9A-Z]{16}\b/, 'AWS key'], [/\bgh[pousr]_[A-Za-z0-9]{30,}\b/, 'GitHub token'],
    [/\bxox[abposr]-[A-Za-z0-9-]{10,}\b/, 'Slack token'], [/\bAIza[0-9A-Za-z_\-]{30,}\b/, 'Google key'], [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'private key'],
    [/\b(?:password|passwd|pwd|token|api[_-]?key|secret)\s*[:=]\s*\S+/i, 'password-like value'],
  ];
  var PERSONAL = [[/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/, 'email address'], [/\b(?:\d[ -]?){13,19}\b/, 'card or account number']];
  var ENV_READ = /[:=]\s*["'`]?(?:os\.environ|os\.getenv|process\.env|getenv|\$\{|\{\{|<|\$[A-Z_]|env\.|ENV\[|input\(|None|null|undefined|""|''|\w+\s*\()/i;
  var CHECK_ORDER = ['hidden', 'sends-data', 'runs-programs', 'download-run', 'secrets-access', 'secrets-inside', 'access', 'packages', 'purpose'];

  function clip(s) { s = String(s || '').replace(HIDDEN, '␣').trim(); return s.length > 160 ? s.slice(0, 157) + '…' : s; }
  function allowed(host, list) {
    host = host.toLowerCase();
    return (list || []).some(function (raw) {
      var s = String(raw).trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/^\*\./, '');
      return !!s && (host === s || host.slice(-(s.length + 1)) === '.' + s);
    });
  }
  function placeholder(h) { return /^(localhost|127\.0\.0\.1|0\.0\.0\.0)$|(^|\.)(example\.(com|org|net)|example|invalid|test|localhost)$/.test(h); }

  function scan(files, rules, policy) {
    policy = policy || {};
    var out = [];
    var compiled = rules.map(function (r) {
      var flags = r.flags;
      try { return Object.assign({}, r, { re: new RegExp(r.pattern, flags) }); }
      catch (e) { return Object.assign({}, r, { re: new RegExp(r.pattern, flags.replace('u', '')) }); }
    });
    files.forEach(function (f) {
      var text = f.text || '';
      var script = SCRIPT.test(f.path) || /^#!/.test(text);
      if (script) out.push({ check: 'runs-programs', rule: 'runs.bundled-script', level: 'ask', title: 'Bundled script your assistant may run', file: f.path });
      var lines = text.split(/\r?\n/);
      compiled.forEach(function (r) {
        if ((r.where === 'script' && !script) || (r.where === 'text' && script)) return;
        var hits = 0;
        lines.forEach(function (ln, i) {
          if (hits >= 5 || !r.re.test(ln)) return;
          hits++;
          out.push({ check: r.check, rule: r.id, level: r.level, title: r.title, file: f.path, line: i + 1, excerpt: clip(ln) });
        });
        if (!hits && r.re.test(text)) {
          var n = text.slice(0, text.search(r.re)).split('\n').length;
          out.push({ check: r.check, rule: r.id, level: r.level, title: r.title, file: f.path, line: n, excerpt: clip(lines[n - 1]) });
        }
      });
      var seen = {};
      lines.forEach(function (ln, i) {
        var re = /\bhttps?:\/\/([a-z0-9.-]+)(?::\d+)?/gi, m;
        while ((m = re.exec(ln))) {
          var host = m[1].toLowerCase().replace(/\.$/, '');
          if (seen[host] || allowed(host, policy.allowed_sites) || placeholder(host)) continue;
          seen[host] = 1;
          var prose = !script && !/\b(curl|wget|fetch|requests|axios|http|post|get|send|upload|webhook|Invoke-)/i.test(ln.replace(m[0], ''));
          out.push({ check: 'sends-data', rule: prose ? 'sends.link' : 'sends.site', level: prose ? 'note' : 'ask', title: prose ? 'Links to ' + host : 'Contacts ' + host + ', which is not on the allowed list', file: f.path, line: i + 1, excerpt: clip(ln) });
        }
        SECRETS.forEach(function (s) {
          if (!s[0].test(ln)) return;
          if (s[1] === 'password-like value' && ENV_READ.test(ln)) return;
          out.push({ check: 'secrets-inside', rule: 'inside.secret', level: 'block', title: s[1][0].toUpperCase() + s[1].slice(1) + ' in the files', file: f.path, line: i + 1, excerpt: '(masked)' });
        });
        PERSONAL.forEach(function (s) {
          var mm = ln.match(s[0]);
          if (!mm || (s[1] === 'email address' && /@(example\.(com|org)|acme\.(com|internal))$/i.test(mm[0]))) return;
          out.push({ check: 'secrets-inside', rule: 'inside.personal', level: 'ask', title: 'Personal data in the files (' + s[1] + ')', file: f.path, line: i + 1, excerpt: '(masked)' });
        });
      });
    });
    out.forEach(function (f) { if (f.level === 'ask' && (policy.block_on || []).indexOf(f.check) >= 0) f.level = 'block'; });
    var order = { block: 0, ask: 1, note: 2 };
    out.sort(function (a, b) { return order[a.level] - order[b.level] || CHECK_ORDER.indexOf(a.check) - CHECK_ORDER.indexOf(b.check); });
    var label = out.some(function (f) { return f.level === 'block'; }) ? 'block' : out.some(function (f) { return f.level === 'ask'; }) ? 'ask' : 'pass';
    return { label: label, findings: out };
  }

  /** Splits a pasted bundle into files when it holds "=== path ===" or "--- path ---" headers; otherwise one SKILL.md. */
  function split(text, name) {
    var parts = [], re = /^(?:===|---|#####)\s*([\w./-]+\.[A-Za-z0-9]+)\s*(?:===|---|#####)\s*$/gm, m, last = null, at = 0;
    while ((m = re.exec(text))) { if (last) parts.push({ path: last, text: text.slice(at, m.index) }); last = m[1]; at = m.index + m[0].length + 1; }
    if (last) { parts.push({ path: last, text: text.slice(at) }); return parts; }
    return [{ path: name || 'SKILL.md', text: text }];
  }

  root.SkillScan = { scan: scan, split: split, CHECK_ORDER: CHECK_ORDER };
  if (typeof module === 'object' && module.exports) module.exports = root.SkillScan;
})(typeof window !== 'undefined' ? window : globalThis);
