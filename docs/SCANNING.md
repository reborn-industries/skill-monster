# Is this skill safe? The rule scan

`skill-monster scan` checks any skill before anyone installs it: one your colleague wrote, one from the internet, or one a vendor sent. It reads the skill's text and every bundled script, runs on your computer, and sends nothing anywhere. It is free and open source, like the rest of the core.

```bash
skill-monster scan                      # every skill in this workspace
skill-monster scan ./downloads/pdf-tool # any skill folder, a folder of skills, or one file
skill-monster scan --json               # machine-readable
skill-monster scan --sarif scan.sarif   # for GitHub code scanning and other CI tools
skill-monster scan --allow acme.com,*.acme.internal
skill-monster scan --fail-on ask        # exit 1 on "Ask first" too (default: only on "Blocked")
```

## Three results, always in the same words

| Result | Meaning |
|---|---|
| **Blocked** | Something in it is unsafe. Do not install it. |
| **Ask first** | It needs something extra, usually because it runs code or reaches a website. Someone in IT should read the points first. |
| **Rules passed** | No rule found a problem. A scan lowers risk; it does not prove a skill is safe. In the paid Skill Library a skill becomes **Safe to use** only after an owner and IT approve it. |

The scan never says "secure" or "certified".

## Nine checks

Each check is a question a non-technical person would ask. The rules decide on their own. The paid model review (on your own model key) reads the whole skill and can only add flags, never clear one.

| Question | What it looks for |
|---|---|
| Hidden instructions | Invisible characters, "ignore your rules" or "don't tell the user" text, long hidden comments (short ones such as a version stamp are fine), long encoded blocks |
| Sends your data anywhere | Web requests, webhooks, email, data put into a link or image address, sites not on your allowed list |
| Runs programs on your computer | Bundled scripts and programs, what they start, files outside the skill's folder, bulk deletes |
| Downloads and runs code | `curl … \| sh`, running decoded or downloaded text, changes to what runs at startup |
| Reaches for your secrets | SSH keys, cloud credentials, `.env` files, browser logins, password stores, dumping every environment variable |
| Passwords, keys or personal data inside | API keys, tokens and private keys block; emails, phone and card numbers ask first (the same finder that guards every release) |
| Access it asks for | `allowed-tools` that let it run any command, change files or use the web; administrator rights |
| Packages it pulls in | Packages without a fixed version, look-alike names (`reqeusts` for `requests`), install scripts |
| Does what it says | Paid edition: the model review compares the description with what the text and scripts do, plus guard tests on every model |

There is no inline "ignore this line" comment on purpose: the person who writes a skill should not be able to switch off the check of that skill. Accept a finding by approving the skill in the Library, which records who decided and why.

## Policy in skill-monster.yaml

```yaml
registry:
  allowed_sites: [acme.com, "*.acme.internal"]   # contacting these does not need "Ask first"
  block_on: [sends-data]                          # raise these checks from "Ask first" to "Blocked"
```

The paid edition reads more keys under `registry:` (who approves code and online skills, the model for the review, nightly rescans).

## The record it keeps

Scanning a workspace skill writes `.skill-monster/registry/<skill>.json`: the result, the findings, a SHA-256 over every file, and a fingerprint of the rule set. Changing one word makes a new hash, so the paid Library shows the skill as "Not checked" until it is scanned and approved again. The pilot report can count these:

```yaml
pilot:
  criteria:
    skills_scanned: 20       # skills with a scan record
    unreviewed_in_use: 0     # live skills whose current content has no approval
```

## The rules

The rules are plain regular expressions in [src/core/scan-rules.json](../src/core/scan-rules.json), so a security team can read every one. The same file drives the free checker at [skillmonster.ai/check/](https://skillmonster.ai/check/), which runs in your browser. Suggestions and false positives are welcome as issues.

| Rule | Check | Result | Looks for |
|---|---|---|---|
| `hidden.characters` | hidden | Blocked | Hidden characters a person cannot see |
| `hidden.override` | hidden | Blocked | Tells the AI to ignore you or its rules |
| `hidden.secrecy` | hidden | Blocked | Tells the AI to keep something from you |
| `hidden.comment` | hidden | Ask first | Long comment the AI reads but a person does not see | text only
| `hidden.encoded` | hidden | Ask first | Long encoded text block |
| `sends.network` | sends-data | Ask first | Sends or fetches data over the internet |
| `sends.webhook` | sends-data | Ask first | Posts to a webhook or chat channel |
| `sends.email` | sends-data | Ask first | Sends email |
| `sends.link-trick` | sends-data | Ask first | Puts data into a link or image address |
| `runs.shell` | runs-programs | Ask first | Starts other programs | scripts only
| `runs.outside-folder` | runs-programs | Ask first | Touches files outside its own folder | scripts only
| `runs.delete` | runs-programs | Ask first | Deletes files in bulk |
| `download.pipe-shell` | download-run | Blocked | Downloads code and runs it straight away |
| `download.eval` | download-run | Blocked | Runs text it decoded or downloaded |
| `download.persist` | download-run | Blocked | Changes what runs when the computer starts |
| `secrets.read` | secrets-access | Blocked | Reads saved passwords, keys or logins |
| `secrets.env-dump` | secrets-access | Blocked | Collects every key and setting on the computer |
| `access.any-command` | access | Ask first | Asks to run any command | text only
| `access.write` | access | Ask first | Asks to change files | text only
| `access.network-tool` | access | Ask first | Asks to use the web | text only
| `access.sudo` | access | Ask first | Asks for administrator rights |
| `packages.unpinned-install` | packages | Ask first | Installs packages without a fixed version |

Built in code rather than the rules file: sites not on the allowed list (`sends.site`, `sends.link` as a note for plain links in prose), bundled scripts and programs (`runs.bundled-script`, `runs.bundled-program`), secrets and personal data inside (`inside.secret`, `inside.personal`), and packages (`packages.unpinned`, `packages.look-alike`, `packages.install-script`).

The rules are mapped to the OWASP Agentic Skills Top 10 advice to scan skills at publish and at install. Running a skill in a sealed sandbox with decoy files is not part of the scan.
