# Critique: round 2

## Verdict
EXIT MET (zero hard fails; every rubric score is 4 or 5)

Caveat that does not block exit: `screens.html` is 114,367 bytes (114.4 KB). That is under the 120 KB hard cap, over the 110 KB target in the brief and over the 105 KB target in tech.md. Fix 1 lists about 5.5 KB of concrete cuts. All 25 round 1 fixes landed except two small leftovers (a build-notes comment is back in the stylesheet; the word-count comment is present but its numbers are wrong). No regressions found.

## Hard fails

| Check | Result | Evidence |
|---|---|---|
| Gradients / glass / glow | PASS | 0 `gradient`, 0 `backdrop-filter`. All 12 distinct `box-shadow` values are hard offsets with 0 blur (e.g. `5px 5px 0 var(--hard-shadow)`), or `none`. |
| Emoji | PASS | Non-ASCII is only `→ · ✓ ↓ ← € £`. `✓` appears only in the pilot report text, as on the live site. No images, no icon fonts. |
| Stock-SaaS look / uniform card wall | PASS | Brand intact in all 12 shots: ink / paper / monster green, Bricolage + Plex Mono + Silkscreen, hard shadows, mascot tiles. No three-up feature-card wall. |
| Marketing filler | PASS | 0 hits for supercharge, seamless, unlock, AI-powered, revolutionize, game-changer. |
| Invented proof (customers, logos, testimonials, real stats, unlabelled numbers) | PASS | 0 `trusted by`, `testimonial`, `logo`. Every number set carries Sample: hero mock, twenty-teams table, use-case strip, home label card, use-cases hero mock and ledger, Library label card, review queue ("Sample. Sales stays on 2.0.3 until decided."), Model upgrade report, starter strip, pilot report. |
| Real customer or employer name | PASS | None. Only `api.crm.example` and the "Acme GmbH" form placeholder. |
| Em-dashes | PASS | 0 em-dashes, 0 en-dashes. |
| Model names scrubbed | PASS | Claude 13, GPT 13, Gemini 13, ChatGPT 7, Copilot 7. Kept where the built pages have them, and now also on the hub chips and the per-model label row. |
| Word cap or section cap exceeded | PASS | home 533/565 and 7 sections; use-cases 232/265; library 435/650. |
| File over 120 KB | PASS | 114,367 bytes. Under the hard cap by 5.6 KB, over the 110 KB target by 4.4 KB. Breakdown: CSS 55.7 KB (one `<style>` block), `<main>` 45.7 KB, JS 6.8 KB, sprite 3.2 KB, header / footer / head 6.0 KB. See Fix 1. |
| 390 sideways scroll or text < 12 px | PASS | scrollWidth = 390 on all six 390 shots; no TINYTEXT and no WIDE entries in shots_log (the round 1 `.lib-diff` WIDE entry is gone). Smallest `font-size` in the CSS is 12px. |
| Broken routing or "#" links | PASS | No `href="#"`. Sub-anchors `#start`, `#how`, `#starter-kit`, `#answers` resolve through the router's `ANCHORS` map. No duplicate ids. Prices match the built home page ($10,000/yr, from $25,000/yr). |

Hard-fail count: 0.

## Word counts

| Route | mainWords (1440 light) | Cap | Headroom | Round 1 |
|---|---|---|---|---|
| #home | 533 | 565 | 32 | 519 |
| #use-cases | 232 | 265 | 33 | 246 |
| #library | 435 | 650 | 215 | 542 |
| #starter | 316 | no cap | n/a | 320 |

Home section count: 7 of 7 (hero, skill explainer, use-cases strip, lifecycle, pilot band, IT band, form).
The top-of-file comment reads `<!-- words: home 528, use-cases 225, library 455 -->`. All three numbers disagree with the measured counts (533, 232, 435). See Fix 2.

## Section checklist

| Item | Present and right? | What is missing or wrong vs the brief |
|---|---|---|
| home: hero | Yes | Mock footer now reads "Before: 3 teams, 3 answers / After: fixed", which ties to the twenty-teams table. Split left and right at both widths. |
| home: skill explainer | Yes | Unchanged. |
| home: use-cases strip before lifecycle + closing line | Yes | Section 3, six tiles, "Ready-made starters for your Skill Library." + "All use cases →". |
| home: lifecycle visual (gets-in row, Library hub, 4-step loop with monster tiles, links) | Yes | Gets-in row is now a light three-step feeder with a bracket and one centre drop into the hub. Hub has the 44 px mascot tile, "One catalogue for every assistant.", the two links, and the fan-out. Loop keeps four monster tiles and the "next wrong answer" return rail. At 390 the gets-in row is one bordered list of three rows; the whole section is about 1,175 px (was about 1,500; target was 1,100). |
| home: pilot band | Yes | Unchanged. Report expander now uses `data-label` instead of duplicated mobile values. |
| home: IT band (no "New" tag, third point, label card shows a starter) | Yes | No tag. Three facts, third is "Checked before use: Signed approvals and audit export." One link, "How skills are checked →" to `#library`. No IT review link on home. Label card shows Customer support answers with the per-model row. |
| home: form | Yes | Fields and mailto behaviour kept. |
| use-cases: starter framed as first Library skill | Yes | Hero lead plus the one green banner with "Skill Library →". The hero-mock footer row and the agent-card line were removed. The agent card keeps only the "Ready-made starter" pill. |
| use-cases: pilot strip | Yes | Unchanged. |
| library: hero reframe | Yes | "Every skill your AI uses, in one place." One primary button; "Free check →" is now a text link. |
| library: "What's in it" three sources visual with links | Yes | Three source rows, arrow, dark "Your Skill Library" node holding one labelled skill above five assistant chips. "See the starters →" and "Free check →"; the middle source has no link, which is right. Heading is now "Three sources, one catalogue." |
| library: label card shows a starter | Yes, one gap | Security questionnaire answers, title links to `#starter`. Gap: its guard-test row is still the aggregate "Guard tests (Claude, GPT, Gemini) 5 of 5 pass". The brief asks for the Library label's per-assistant row; the per-model row exists only on the home card. See Fix 3. |
| library: three labels | Yes | One row of three; stacks cleanly at 390. |
| library: nine checks | Yes | Behind the expander, which also now holds the "never say secure or certified" line and the policy / rescan detail. |
| library: review queue mock | Yes | Now third content section (approve), heading "Owner and IT approve in one queue.", one lead sentence, the mock. Bullets are gone. Diff lines fit at 390. |
| library: runs inside your company + IT review link | Yes | Two Library-specific facts and "IT review →". |
| library: correction loop mentioned once | Yes | One sentence in "Stays right" plus "See the correction loop →" to `#how`, which lands on the home lifecycle. |
| library: free/paid said once | Yes | Once, under the three labels. |
| library: closes on pilot | Yes | Pilot strip ("Put every skill in one Library."), button to the home form. The second form is gone. |
| starter: "In your Skill Library" label strip in header | Yes | Strip under the fact cells: Safe to use, Sample, owner, 5 guard tests on Claude, GPT, Gemini, link to the Library. 2 sections, none added. |
| starter: technical content kept | Yes | Command block, structure, interview, guard tests. Expanders now hold only the remaining items ("Show 2 more", "Show 6 more"); the third still relists test-01 to test-04 (with pass criteria). |
| vendor objection: one skill to many assistants visual | Yes | On home, inside the hub: "Customer support answers · Safe to use" → Claude, ChatGPT, Copilot, Gemini, Coding agents, "Same skill, same label." Same pattern on #library with the security starter. |
| vendor objection: Test step / label per-model row (your own keys, failing model stays on last passing version) | Yes on home, partial on Library | Home Test step: "Tested on your keys. Claude, GPT, Gemini. A model that fails keeps the last version it passed." Home label card: "Claude 5/5 · GPT 5/5 · Gemini 4/5, held on v1.3.2". Library label card: aggregate row only (Fix 3). |
| vendor objection: truth portable in your repo | Yes | Home Ship step: "Signed in your repo. It goes with you if you switch vendors." Library band: "Your keys, your repo". Also a third time in the Library source row (Fix 4). |
| Model upgrade report: one small Sample visual, shown once | Yes | #library "Stays right" only. 12 of 14 pass, 2 held, two rows now tagged with the failed test instead of repeating "held". "Customer support answers: Failed refund test" matches the held Gemini cell on the home label card, a nice piece of continuity. |
| header nav | Yes | Use cases · Skill Library · Pilot · Pricing · Get started + Start free pilot, theme toggle, active state per route. No IT review in the header; it is in the footer and the Library band only. |

Round 1 fixes: status

| # | Fix | Landed? |
|---|---|---|
| 1 | Remove indentation | Yes (18 bytes of leading whitespace left, was 12,862). |
| 2 | Delete build-notes comment in the stylesheet | No. A different one is there now: `/* CLASS GUIDE FOR PARTS 2 & 3: ...` , 1,079 bytes, first thing in `<style>`. |
| 3 | Delete unused rules | Yes. 0 unused class selectors; `ic-check` symbol gone. |
| 4 | Merge style blocks, one dark token set | Yes. One `<style>`, dark tokens only under `[data-theme="dark"]`, set from `matchMedia` in a head script. About 570 bytes of whitespace still unminified. |
| 5 | Remove the Library's second form | Yes. |
| 6 | Dedupe expanders, shrink `.uc-*` | Mostly. Pilot report and two starter expanders done. `.uc-*` is still the largest CSS family (8.1 KB, 51 classes, 27 used once). |
| 7 | Word-count comment | Present, numbers wrong. |
| 8 to 10 | Hub fan-out, Test step, per-model label row, Ship step | Yes, all three. |
| 11, 12 | Library band trimmed; free/paid once | Yes. |
| 13 to 15 | Home IT links, `#how`, Library to starter link | Yes. |
| 16 to 19 | Library order, review queue cut, Stays right lead, catalogue node | Yes. |
| 20, 21 | Use-cases framing twice; "every model" trims | Yes ("every model" is down from 11 mentions to 2 in the whole file). |
| 22 to 25 | Gets-in row at 1440 and 390, hero footer, diff wrap | Yes. |

Regressions: none visible. Home grew 14 words and 38 px at 1440 for the vendor beats, inside the cap.

## Redundancy audit

| Idea | Where it is told | Verdict |
|---|---|---|
| The correction loop | Home lifecycle (its home). Home hero mock, one line as proof. Use-cases hero mock (three rows: Flagged, Owner approved, Tested). Library "Stays right": one sentence + link to `#how`. | Fine. The use-cases hero mock is still a small silent retelling, tolerable as a visual. |
| The label | Library hero label card (its home, five rows). Home IT band card (three rows, per-model). Home hub and Library node (one chip each). Starter strip (one line). | Acceptable. The two cards now show different things, but the richer one (per-model, held version) is on home and the label's own home shows less. Fix 3. |
| The nine checks | Home gets-in step 02 (three words). Library heading + expander. | Fine. |
| Pilot terms | Home pilot band (its home). One-liners on the use-cases strip, Library strip, hero lead. | Fine. |
| Free check vs paid Library | Library, under the three labels, once. | Fixed. |
| "Works on every assistant" | Home hub fan-out (its home). Library hero lead ("not tied to one vendor"), Library node fan-out. "Get · Claude, ChatGPT, Copilot, Gemini" footers on both label cards. | Fine. The Library node repeats the home hub pattern with a different skill; it is the "What's in it" visual the brief asks for. |
| Tested on your keys / failing model held | Home Test step (text) and home label card (shown). Library: "Stays right" lead says "retests on your keys", and the report's sub-line 200 px to the right says "14 skills retested on your keys"; band heading "Your keys, your repo". Starter footnote. | One trim: on #library "on your keys" appears three times in two adjacent sections. Fix 5. |
| Truth portable in your repo | Home Ship step. Library source row 2 ("Owned in your repo; portable if you switch vendors."). Library band fact 2 ("...live in your repo and go with you if you switch vendors."). | Told twice on #library. Fix 4. |
| "Runs inside your company" | Home IT band (three facts). Library band (two different facts + IT review). | Fixed; no overlap in copy now. |
| Starter lands in your Skill Library | Use-cases hero lead + banner. Home strip closing line. Starter strip. | Fixed. |
| Owner and IT approve | Home gets-in step 03, both label cards, Library "Safe to use" definition, review-queue heading. | Fine; each is a few words and the queue is its home. |

Long text blocks or stacks of cards that each need reading:
- None on #home or #library at 1440. Longest visible paragraph on the site is now the Library "Stays right" lead at 26 words.
- #use-cases ledger at 390: five stacked cards of five lines each (about 1,150 px). Inherited from the live page, not addressed this round. Fix 7.
- #home pilot ladder at 390: four stacked price cards (about 600 px). Inherited, reads as a ladder, fine.
- #home at 390 is 6,495 px; about 1,000 px of that is the form.

## Rubric

| # | Criterion | Score | One-line reason |
|---|---|---|---|
| 1 | One story | 5 | Strip ("starters for your Skill Library") into gets in → Library hub → stays right, repeated as "Three sources, one catalogue" on #library; the same two skills recur across home, Library, report and starter. |
| 2 | Overview clear and short | 4 | 7 sections, 533 words, one path to the form; 32 words of headroom. |
| 3 | Exec sponsor clarity | 4 | Library reads as where every skill lives. Residual jargon: "on your keys", "guard test", "offline licence". |
| 4 | Library page coherence | 4 | Sources → check → approve → stays right → runs inside → pilot, 435 words (was 842 live, 542 in round 1), one form-free close. Label card lacks the per-model row. |
| 5 | Navigation | 4 | Nav order right, IT review only on the Library band and footer, `#how` lands on the loop, Library and starter link both ways. |
| 6 | Visual craft + brand | 4 | Lifecycle is clear at 1440 and 390 and looks designed, not generated. Fan-out row leaves the right 40% of the hub empty at 1440; Library band is sparse with two facts. |
| 7 | Mobile 390 + dark | 4 | No sideways scroll, no text under 12 px, no WIDE entries, dark fully designed. Home is long at 390. |
| 8 | No redundancy / easy to follow | 4 | Round 1's repeats are gone. Left: portability twice and "on your keys" three times on #library, and the use-cases ledger stack at 390. |
| 9 | Vendor objection | 4 | Skimming home gives all three beats: the hub fan-out (one skill, five assistants, same label), "Tested on your keys... keeps the last version it passed" with a held Gemini cell on the label, and "Signed in your repo. It goes with you if you switch vendors." No FAQ, no vendor dig, inside the cap. The fan-out is small for the weight it carries. |

## Fixes

None of these block exit. In priority order.

1. **Whole file: get from 114.4 KB to under 110 KB.** Concrete cuts, about 5.5 KB:
   - `<style>`: delete the leading `/* CLASS GUIDE FOR PARTS 2 & 3: ... */` comment. 1,079 bytes. It is build scaffolding and ships to every visitor.
   - `<style>`: finish minifying (spaces around `{ } : ; , >`). About 570 bytes.
   - `.uc-*` (8.1 KB, 51 classes, 27 used once): the agent card alone has ten single-use classes (`.uc-agent-card`, `-top`, `-lead`, `-wrong`, `-meta`, `-foot`, `-actions`, `-link`, `-pilot`, `-feat-in`). Rebuild it from the existing dark panel + `.kit-card` pieces; fold `.uc-viz-bar` / `.uc-frame-bar` and `.uc-strip-head` / `.uc-ledger-head` into one bar class each. Target 2.5 KB.
   - Breakpoints: nine width queries (410, 480, 520, 560, 640, 760, 860, 920, 980). Consolidate to three (520, 760, 920). About 400 bytes and it ports more cleanly.
   - #library nine-checks expander (2,906 bytes): drop the "Edition" column (nine cells of "Free" / "Paid"; the free/paid line directly above already says it) and cut the 70-word closing note to two sentences. About 500 bytes.
   - #starter third expander (941 bytes): it relists test-01 to test-04. Keep test-05 and one line per pass criterion keyed by number only. About 400 bytes.
2. **Top of file: correct the word-count comment.** It says `home 528, use-cases 225, library 455`; measured is 533, 232, 435. Write the measured numbers after the copy changes below.
3. **#library hero label card: give it the per-model row.** Replace "Guard tests (Claude, GPT, Gemini) · 5 of 5 pass" with the same `.lib-models` row the home card uses: "Claude 5/5 · GPT 5/5 · Gemini 5/5". Same word count. The label's home then shows the referee beat, and the home card remains the one that shows a hold.
4. **#library "Three sources", row 2: stop retelling portability.** Change "Owned in your repo; portable if you switch vendors." to "Written and owned by your own teams." The band two sections below is the home of the repo / switch-vendors line on this page. Saves 2 words.
5. **#library "Stays right": say "on your keys" once.** Lead becomes "A listed skill stays in the correction loop. When any vendor ships a new model, every skill is retested before your people use it." The report sub-line keeps "14 skills retested on your keys".
6. **#home label card: remove the small contradiction.** The card is stamped "Safe to use" and v1.4.0 while a red cell says "Gemini 4/5, held on v1.3.2". An exec can read that as "safe, but failing". Change the cell to "Gemini on v1.3.2" (amber `Ask first` colour, not red) and add a 12 px caption under the row: "Gemini stays on the version it passed." Pay for the 8 words by cutting "Approved · Owner and IT" (the gets-in step above already says it).
7. **#use-cases ledger at 390: shorten each card.** Put owner and cost on one line ("Data team · Bad board numbers") and move "Starter →" to the right of the card title. Five lines become three; the stack drops from about 1,150 px to about 750.
8. **#home hub fan-out at 1440: use the width.** The skill chip, arrow and five chips occupy the left 60% of the hub and the caption sits under the chips in 12 px grey. Stretch the rail so the chips right-align under the "Skill Library → / Free check →" links, and set "Same skill, same label." in the monster-green Silkscreen label style so the vendor answer is the thing the eye lands on.
9. **#home lifecycle at 390: about 75 px over the 1,100 px target.** Drop the hub's inner top padding and put the two hub links on the same line as the "SKILL LIBRARY" label.
10. **#library "It runs inside your company" at 1440.** Two facts leave the band looking half-built, with "IT review →" alone on its own row. Put the link on the heading row at the right, or add a third Library-specific fact from the built IT page (for example "Works offline: catalogue and scans need no internet").
11. **#use-cases hero mock: make Sample a pill.** "6 USE CASES · SAMPLE" has Sample as loose grey text; every other Sample on the site is a bordered pill.
12. **#library review queue.** "Sample. Sales stays on 2.0.3 until decided." is indented about 14 px relative to the buttons above it. Align it left, and use the Sample pill in the card head next to "Ask first".

## Polish (optional nits that do not block exit)

- "On your keys" is engineer shorthand. First use on home could read "Tested on your own API keys." (+2 words, home has 32 spare).
- Home IT band, "Nothing leaves: No telemetry; offline licence." "Offline licence" will not mean much to a sponsor; "No telemetry. Works offline." is plainer.
- Home hub chips say ChatGPT and Copilot; the Test step two rows below says "Claude, GPT, Gemini". Assistants vs models is correct, but a caption-free reader sees two different lists. Fine to leave.
- Library hero: at 1440 the lead paragraph sits tight under the highlighted "in one place." (about 8 px); the home hero has about 20 px there.
- Library review section at 1440: the heading block sits about 80 px lower than the top of the mock card; top-align the two columns.
- Footer still says "Overview" for home while the header uses the logo only; consistent with the live site, leave.
- Dark mode: the home label card keeps a neutral shadow now (good); the Library pilot strip takes a dark-green fill that is slightly muddy against the band above it.
- Starter breadcrumb at 390 wraps "Security questionnaire answers" to its own line after a dangling "/".

## Feature ideas (optional, max 3)

1. **Switch-vendor dry run.** One command reruns every skill's guard tests against a model you do not use yet and reports what would pass on day one, turning "your truth is portable" into a number.
2. **Model upgrade report as a hold gate.** IT sets a rule ("no team moves to a new model until 100% of Safe-to-use skills pass"), and the report shows the gate status per team, so the referee role is enforced rather than reported.
3. **Per-assistant install receipt.** The label's Get button records which assistants each team installed a skill into, so the Library can show "one skill, live in 4 assistants, 0 drift", the thing no single vendor's console can see.
