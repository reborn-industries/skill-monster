# skillmonster.ai library-story loop (loop 7): log

Started 2026-12-09. Brief: design/library-story/brief.md on branch claude/project-thread-6b9cuw (updated twice during round 1: owner rule 2 "why not wait for our AI vendor?" with rubric item 9, then the owner's chosen feature, the Model upgrade report). Method as loop 6: Gemini 4 Neon builds (ctl agent --model gemini-4-neon, three-part build: shell + all CSS, #home, other routes, stitched by script), an Opus subagent critiques read-only from CDP screenshots + code, the orchestrator runs the harness. Routes #home #use-cases #library #starter. Shots: 4 routes × (1440 light, 390 light mobile emulation) + #home and #library at 1440 dark and 390 dark = 12. Probe: page-level horizontal overflow, text under 12 px at 390, rendered <main> word count and section count.

Inputs given to Gemini: brief.md; the current site built with `npm ci && node site/build.mjs` (site/dist index.html, use-cases/, library/, check/, starters/security-questionnaire-answers/); v5.css; sprite.svg.

Before (current site, same probe): home 565 words / 7 sections, /use-cases/ 265, /library/ 842; 7 text nodes under 12 px on home at 390 and 1 on /library/.

## Round 1
- Three parts: shell+CSS 75 KB (208 s), #home 29 KB (118 s), other routes 36 KB (90 s). Stitched 139.5 KB. Part 1 was written on the first brief; parts 2 and 3 read the brief after the vendor-objection update.
- Probe: no overflow, no text under 12 px. Words: #home 519/565 (7 sections), #use-cases 246/265, #library 542/650.
- Rubric: one story 4 · overview 4 · sponsor clarity 4 · Library coherence 3 · navigation 3 · craft/brand 4 · mobile/dark 4 · no redundancy 3 · vendor objection 3. Hard fails 1 (file over 120 KB). EXIT NOT MET. 25 fixes.
- Main problems: size (indentation, comments, duplicated CSS, a second copy of the pilot form on #library); home had no one-skill-to-many-assistants visual and none of the keys / held-version / portability beats; IT review still linked from the home IT band; Library order (approve came after stays right); free/paid said twice on #library; starter-to-Library framing told four times on #use-cases; two near-identical "runs inside your company" bands; word-count comment missing.
- Harness change after r1: size budgets per part stated as a hard fail; vendor-objection rule and the Model upgrade report added to the technical requirements and the critic's checklist.

## Round 2
- Three parts: shell+CSS 69 KB (217 s), #home 22 KB (101 s), other routes 23 KB (76 s). Stitched 114.4 KB.
- Probe: no overflow, no text under 12 px. Words: #home 533/565 (7 sections), #use-cases 232/265, #library 435/650 (#starter 316, no cap).
- Rubric: one story 5 · overview 4 · sponsor clarity 4 · Library coherence 4 · navigation 4 · craft/brand 4 · mobile/dark 4 · no redundancy 4 · vendor objection 4. Hard fails 0. **EXIT MET.** Loop stopped after 2 of 4 rounds.
- 23 of 25 round 1 fixes landed in full, no regressions. 12 non-blocking fixes remain (below).
- Orchestrator edits after exit: word-count comment corrected to the measured 533 / 232 / 435; the build-scaffolding "CLASS GUIDE" CSS comment removed (1 KB); font paths rewritten to ../../../desk-ui/fonts for the repo copy. Final file 113.2 KB, re-shot from the repo location: same probe numbers. Nothing else changed.
- Names: model and assistant names (Claude, GPT, Gemini, ChatGPT, Copilot) kept as on the live site. No customer or employer names; the only company-like string is the form placeholder "Acme GmbH", which the live home already has. No em-dashes.

## Left unfixed (round 2 critique fixes; none block exit)
1. File is 113.2 KB: under the 120 KB hard cap, over the 110 KB target. Cuts listed in the critique (.uc-* single-use classes about 5 KB, nine breakpoints to three, the nine-checks "Edition" column, the starter's third expander).
2. #library hero label card shows the aggregate "5 of 5 pass" row; it should use the per-model row (Claude 5/5 · GPT 5/5 · Gemini 5/5) like the home card.
3. #library "Three sources" row 2 retells portability; the band two sections below already owns it.
4. #library "Stays right" says "on your keys" three times; say it once.
5. #home label card is stamped "Safe to use" next to a red "Gemini 4/5, held on v1.3.2" cell, which can read as a contradiction. Use amber and a one-line caption.
6. #use-cases ledger at 390 is five stacked five-line cards; compress to three lines each.
7. #home hub fan-out at 1440 uses only the left 60% of the hub; "Same skill, same label." is small grey text.
8. #home lifecycle at 390 is about 75 px taller than the 1,100 px target.
9. #library "It runs inside your company" at 1440 looks half-built with two facts and a lone IT review link.
10. #use-cases hero mock: "Sample" is loose text, not the pill used elsewhere.
11. #library review queue: Sample line indented about 14 px; use the pill in the card head.
12. Polish: "on your keys" is engineer shorthand (could be "on your own API keys"); "offline licence" in the home IT band; Library hero lead sits tight under the highlight; starter breadcrumb wraps at 390.

## Feature ideas from the critic (owner asked for suggestions; not built)
1. Switch-vendor dry run: rerun every skill's guard tests against a model you do not use yet and report what would pass on day one.
2. Model upgrade report as a hold gate: IT sets "no team moves to a new model until 100% of Safe-to-use skills pass"; the report shows gate status per team.
3. Per-assistant install receipt: the label's Get button records which assistants each team installed a skill into ("one skill, live in 4 assistants, 0 drift").
