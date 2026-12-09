# skillmonster.ai loop 7: one story (use cases, starters and the Skill Library)

Owner ask (Kuhuk, 2026-12-09): "Website feels disjointed as skill library is random and disconnected from starter skills and use cases." Loop with Gemini Neon (builds) and Opus (critiques) until the exit is met and nothing looks vibe-coded. Site's single goal is unchanged: an exec sponsor requests the free 60-day pilot.

## Read first (branch claude/project-thread-6b9cuw, = main after PRs 24 and 26)
- Built site: `npm ci && node site/build.mjs`, then site/dist: `/` (home), `/use-cases/`, `/library/`, `/check/`, `/starters/security-questionnaire-answers/`.
- Sources: `site/src/v5/home.html`, `use-cases.html`, `library.html`, `check.html`, `site/src/v5.css`, `site/src/sprite.svg`, `site/build.mjs` (NAV, LIB_CARD, USE_CASES, starterPage).
- Before shots and word counts (rendered <main> text, 1440): home 565 words / 7 sections, /use-cases/ 265, /library/ 842.

## The problem
The Library shipped as a parallel feature: its own nav item, a "New · Skill Library" tag inside the IT band, and a /library/ page that talks only about scanning vendor skills. Starters and use cases never mention it, and it never mentions them or the correction loop. A visitor sees three products: fix wrong answers, starter kits, a security scanner.

## Owner rule for this loop (Kuhuk, 2026-12-09)
"Ok to overhaul existing parts but make sure to avoid redundancy and overly long sections that are hard to follow in a clear visual pattern."
So: any existing section may be rewritten, merged or cut. Say each idea once across the whole site (no section repeating another's point, e.g. the loop, the label or the pilot terms told twice). Every section follows one clear visual pattern (a row of steps, a label, a short table), readable in a few seconds; no long text blocks, no stacks of cards that each need reading. Long detail goes behind an expander or onto its own page.

## Second owner rule (Kuhuk, 2026-12-09): survive "why wouldn't I just wait for Codex to build this?"
The narrative must answer, without a FAQ section and without naming or attacking any vendor, the sponsor's objection "my AI vendor (Codex, ChatGPT, Claude, Copilot) will build this soon". The answer is built into the story, so each beat carries part of it:
- **Every vendor builds for its own assistant. Your company uses several.** One Library covers all of them: the same skill, the same label, on Claude, ChatGPT, Copilot, Gemini and coding agents. Show this as a visual (one skill → many assistants), not a sentence.
- **A vendor can't be the referee of its own model.** Guard tests run on every model you use, on your own keys; a model that fails stays on the last version it passed. When any vendor ships a new model, you see which skills still answer right before your people do.
- **Your company's truth is yours.** Owners, approvals, corrections and tests live in your repo and go with you if you switch vendors. Vendors can scan for malware; only your owners know your refund window is 30 days.
**New feature to show (Kuhuk chose it 2026-12-09): Model upgrade report.** When any vendor ships a new model, every skill's guard tests rerun on it and one report shows which skills still answer right (e.g. "Sample · New model: 12 of 14 skills pass. 2 stay on the version that passed until their owner fixes them."). Show it as one small visual, most likely in the lifecycle's Test step or the Library page, labelled Sample. It is the single clearest answer to the vendor objection.
Weave these in (the lifecycle visual's Test step, the Library label's per-assistant row, the Library page hero/"what's in it"). Do not add a section for it; do not grow word caps.

## The story (one object, two promises)
Every skill your AI uses lives in **one Skill Library**. A skill gets in from a ready-made starter (use cases), from your own team, or from a vendor or the internet. Getting in, it is **checked** (nine safety checks, plain label, owner and IT approve). Once in, it **stays right**: anyone flags a wrong answer, the owner approves, it's tested on every model, everyone gets the fix. The Library label shows both promises: safe (checks) and right (guard tests passing on every model, owner, version).

So: use cases = where your AI is wrong and which starter fixes it first → the starter is the first skill in your Library → the Library is where every skill, yours or a vendor's, is checked and kept right → pilot.

## Routes (one self-contained HTML file, hash routes, reuse v5.css classes and tokens so it ports; < 110 KB, hard cap 120 KB; build in parts if a single answer is cut off)
1. **#home**: at most 7 sections (fewer is fine), existing sections may be overhauled or merged, rendered <main> text ≤ 565 words (print the count in an HTML comment). Changes:
   - Section 4 ("How a wrong answer gets eaten.") becomes the one lifecycle visual, e.g. "How a skill gets in, and stays right.": a short "gets in" row (Start from a starter, your team's or a vendor's → Checked: nine checks, a plain label → Approved: listed in your Skill Library) feeding the existing 4-step correction loop (Report → Approve → Test → Ship, monster tiles kept). The Library is visibly the hub between them, not a footnote. Links: Skill Library →, free check →.
   - Use-cases strip moves before that section (where is your AI wrong → here's how a skill gets in and stays right), and its closing line ties starters to the Library ("Each starts as a ready-made skill in your Library" or better).
   - IT band: drop the "New · Skill Library" tag. The third point reads as part of the same system (every skill checked before anyone uses it). Keep the small label card if it still earns its place; it should show a starter (e.g. a support or metrics skill) so the same skills appear across the page.
   - Hero, skill explainer, pilot band, form: unchanged unless a word trim is needed.
2. **#use-cases** (≤ 265 words): each use case's starter is framed as the first skill in your Library ("Ready-made starter · lands in your Skill Library checked and tested"). One line or visual, not a new section. Pilot strip unchanged.
3. **#library** (≤ 650 words, was 842; trim): reframe the hero from "scanner for IT" to "every skill your AI uses, in one place: checked going in, kept right after". Add a compact "What's in it" visual near the top: three sources (ready-made starters → link /use-cases/; skills your teams write; vendor and internet skills → link /check/) flowing into one catalogue. The label card shows a starter skill. Keep: three labels, nine checks table (can go behind an expander), review queue mock, runs inside your company. Mention the correction loop once (how a listed skill stays right). Close on the pilot form.
4. **#starter** (header only, Security questionnaire answers): show where the skill ends up (a small "In your Skill Library" label strip: Safe to use, owner, N guard tests on every model) without adding a section.

Header nav (all routes): Use cases · Skill Library · Pilot · Pricing · Get started, plus the persistent "Start free pilot" button. IT review moves to the Library page (link in the "runs inside your company" band) and the footer.

## Keep
Brand, voice, palette, fonts, mascot, mobile/dark rules, hard fails from earlier loops. Keep model names Claude, GPT and Gemini and assistant names where the live site has them (do NOT scrub them). Prices only as on the live site. No customer names, no logos, no testimonials, no invented proof, no real stats. Every number is labelled Sample. No em-dashes. The Library is paid (Team and Enterprise, and the free pilot); the rule scan and /check/ are free: say so once, plainly.

## Rubric (Opus critic, 1-5)
1. **One story**: a first-time visitor can say in one sentence how use cases, starters, the Library and fixing wrong answers fit together.
2. **Overview still clear and short**: 7 sections, ≤ 565 words, one path to the pilot.
3. **Exec sponsor clarity**: no jargon; the Library reads as "where every skill lives", not a security tool bolted on.
4. **Library page coherence**: sources → check → approve → stays right, ends at the pilot; shorter than before.
5. **Navigation**: nav order follows the story; no orphan pages; starters and Library cross-link.
6. **Visual craft and brand**: not vibe-coded; the lifecycle visual is clear at 1440 and 390.
7. **Mobile (390) and dark**: no sideways scroll, no text under 12 px.
9. **Vendor objection**: after skimming home, an exec could answer "why not wait for our AI vendor to build this?" in one sentence (works across every assistant, tests each model, keeps your truth portable), with no FAQ and no vendor bashing.
8. **No redundancy, easy to follow**: each idea appears once; every section has one clear visual pattern and reads in a few seconds.
Exit: every score ≥ 4, zero hard fails. Max 4 rounds.
