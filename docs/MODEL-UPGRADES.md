# Model upgrade report

Your AI vendor ships a new model every few months. Your skills were tested on the old one.
Skill Monster checks every skill on the new model before anyone switches, and keeps people
on the last version that was right.

```bash
skill-monster models check claude-opus-5-5          # every skill's guard tests on the new model
skill-monster models check claude-opus-5-5 --out upgrade.md   # the same report as Markdown, for the sponsor
skill-monster models adopt claude-opus-5-5 --for Claude       # switch, with pins in place
skill-monster models watch [--run]                  # ask your vendors what's new that you haven't checked
```

## What the check does

1. Works out which configured model the new one replaces (same vendor), or use `--for <name>`.
   It reuses that model's key variable. A model not in `skill-monster.yaml` needs `--provider`.
2. For every skill, runs the guard tests of its newest signed release on the new model, with
   your own key. If that fails, it tries earlier releases (`--depth`, default 3) until one passes.
3. Writes one signed report to `.skill-monster/model-checks/<name>/<model>.json`:

| Status | Meaning |
|---|---|
| Still right | The newest release passes on the new model. |
| Pinned | The newest fails; an earlier release passes. People on the new model get that one. |
| Held | No release passes. People on the new model don't get the skill until it's fixed. |
| Not run | No key, or the vendor call failed. |

Nothing changes until `models adopt`. Adopting updates `skill-monster.yaml`, and from then on the
connector and `export` serve each skill at the version the report pinned. A fix released later
is tested on the new model as usual and replaces the pin. Releases older than the check that
it didn't try are not served on the new model (unless `allow_untested: true`).

The report holds skill names, versions, test ids and pass counts: no answers and no skill text.
A report edited after signing is ignored for serving and flagged in the Desk.

## In the Desk

**Models** shows the latest report, lets a curator run a check by model id, download the
Markdown, and switch. The nav count is checks that ran but weren't adopted yet.

## Nightly in CI

```yaml
- run: npx skill-monster models watch --run
  env: { ANTHROPIC_API_KEY: ${{ secrets.ANTHROPIC_API_KEY }} }
```

`watch` exits 1 when a newer model exists that you haven't checked, so the job goes red the
day a vendor ships one. With `--run` it checks them and leaves the switch to a curator.
