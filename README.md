# AMC Coach

One short session a day to become a better AMC 10 problem solver: review an idea, learn one, use it, then work a
contest-style problem. Plus a mistakes list, a step-by-step calculator and a problem bank. Next.js (App Router, TypeScript) · Supabase (Postgres, auth, storage) · Vercel · Sendblue · Anthropic API.

## Status

| Milestone | Scope | State |
|---|---|---|
| **M1** | Schema, auth, problem bank, trainer (since replaced by Learn), error log | ✅ built, tested |
| **Learn** | Concept curriculum, card system, mastery and review engines (see below) | ✅ built, tested; Supabase path not yet run against a live database |
| **Daily Problem** | One step-by-step contest-style problem a day, verified bank (see below) | ✅ built, tested in guest mode |
| **Today and sessions** | A dashboard (`TodayScreen.tsx`) that opens the day's session as a full-screen feed (`SessionFeed.tsx`) | ✅ built, checked in guest mode |
| **Calculator** | Step-by-step calculator on every page (see below) | ✅ built, tested |
| M2 | Sendblue sending, scheduler, inbound webhook, escalation tests | next |
| M3 | Khan Academy proof entry | |
| M4 | Endurance mode + vault | |
| M5 | Problem generator with verification | |
| M6 | Timeline and progress maps | |
| M7 | Chrome extension | |

## Run locally

Requires Node 22+ and Docker.

```bash
npm install
```

```bash
npx supabase start          # local Postgres + auth + storage
```

```bash
npx supabase db reset       # applies supabase/migrations
```

Copy `.env.example` to `.env.local` and fill it from the output of `npx supabase status`. Then:

```bash
npm run seed:demo           # LOCAL ONLY: demo parent/student logins + 20 original practice problems
```

```bash
npm run dev
```

Demo logins (local only): `parent@demo.local` / `student@demo.local`, password `demo-password-123`.

### Tests

```bash
npm test          # unit tests: learning system (curriculum, cards, mastery, review, selection, persistence, a full journey), guest, plan
```

```bash
npm run test:db   # row-level-security checks against the local Supabase (needs seed:demo)
```

```bash
npm run verify:cards   # validates the curriculum and every card; also runs before every build
```

## Guest mode

The sign-in screen has a **Continue as guest** button (`/guest`). Guests need no account and nothing touches Supabase:
all progress lives in the browser's `localStorage` (`src/lib/guest`), and the middleware skips the auth check for `/guest`
(it also sends a returning guest, remembered by the `amc_guest` cookie, back to `/guest` instead of the sign-in screen).

- One person with full permissions: they train, log attempts, manage the problem bank (including sealing problems
  in the vault) and edit dates. There is no parent/student split.
- Starts with the 20 original sample problems. Same learning engines as the signed-in app
  (shared pure modules in `src/lib`; the guest engine is `src/lib/guest/engine.ts`, tested in `tests/guest.test.ts`).
- Data is per browser: clearing site data or switching devices starts over. Settings has **Download / Restore backup**.
- Guests can't get text reminders (they need an account).

## How M1 works

- **Accounts.** A parent signs up and confirms they are the parent or guardian. They create the household, then
  create the student's login. The student never signs up on their own. Parent and student have the same management powers (settings, vault, delete problems); only
  the student can log attempts. Row-level security covers every table (`tests/db/rls.test.ts`).
- **Daily plan and streak.** The weekday plan and streak rules (`src/lib/plan.ts`) and the stored activity rows are
  kept, but no longer shown: the home page is the learning system below.
- **Problem bank.** Sources: `aops_wiki` (a link plus metadata; the database rejects stored problem text),
  `pasted`, and `generated` (M5; the database rejects generated problems in the vault). Statuses: train, vault
  (sealed: tags and answer hidden in the UI), burned. Add problems one at a time or by CSV:
  `contest,year,number,answer,topic,techniques[,status]` with tags separated by `;`, from the controlled vocabulary
  in `src/lib/tags.ts`.
- **Trainer and spaced review of twins.** Removed with the rebuild; see "What was removed" below. Past attempts and
  their reviews are kept and still appear in the error log.
- **Old trainer misses** are shown read-only on the Mistakes page. The weekly error review, and the activity it logged, are gone.

## Getting around

Three tabs: **Today**, **Ideas** (`/map`) and **Mistakes** (`/errors`). The calculator and settings are in the header, and the
problem bank is linked from Settings. `/problem` and `/progress` redirect to Today and Ideas.

- **Today** shows the day's plan, one Start button, the last seven days and mistakes waiting. The session opens over it at
  `#session`, so Back leaves it, and reloading returns to it. Every answer is saved as it is given.
- **A session** runs review → learn → a second card on the same idea → use it → Daily Problem (can be skipped) → recap. The next
  page doesn't exist until the current one is answered. A missed practice card brings one more on the same idea. It ends at the
  recap; extra cards are asked for one at a time.
- **Mistakes** are derived, not stored (`misses.ts`): a missed problem stays open until it, or a variant with new numbers, is
  answered correctly.
- **Look** (`globals.css`): graph paper, one blue for anything you can press, and a yellow highlighter used only for takeaways.
  Green and red mean right and wrong. Fonts are self-hosted through Fontsource.

## The Daily Problem

At the end of each session, one contest-style problem a day, solved Khan Academy style: the problem stays on screen and is
broken into small steps, each with its own answer box, a **Hint** and **Show me this step**. A wrong answer gets
feedback (specific to common slips where known) and you can try again as often as you like; the next step unlocks once
this one is solved or shown. The final step offers five choices, (A) to (E). Code: `src/lib/learn/problems` (pure
logic), `src/components/learn/DailyProblemView.tsx` (UI), tests in `tests/learn/daily-problem.test.ts`.

- **Two kinds of day, alternating.** *Full solve*: you answer every step. *Solve one part*: the steps before the key
  step are worked for you, you solve the key step, and the rest of the solution is then shown.
- **Bank.** 19 original problems across algebra, number theory, counting & probability and geometry (5/4/5/5). Nine
  are families that generate fresh numbers, so a problem can come back without repeating. No real contest problems or
  names (checked).
- **Selection.** The domain practised least recently goes next (so any four days cover all four), and within it the
  problem seen longest ago. A problem comes back after at least 16 days.
- **Verification.** Every computable step is recomputed by an independent function in `problems/verifiers.ts` (brute
  force, enumeration, or coordinates for geometry) and the build fails on any difference (`npm run verify:cards`, also
  over 30 seeds per family). The final choices must be five different values in increasing order with the key appearing
  once; the checker must accept every key and reject every listed slip.
- **Outcome.** *Clean* (every step you owned right first time, no hints), *solved* (with retries or hints) or *shown*.
  The finish panel shows the takeaway.
- **Storage.** `problemDays` in the learning record (last 180 days), validated on load; older records simply start
  with none. It is kept apart from the evidence log, so the Daily Problem does **not** move concept mastery.

**Add a problem.** Add it to `problems/bank.ts` (or a family with `problemFamily`), add an independent verifier
keyed by its id in `problems/verifiers.ts`, and run `npm run verify:cards`.

## The step-by-step calculator

A calculator button sits in the header of every page and every session (signed in and guest). It opens a panel that doesn't
block the page, so a problem stays visible beside it on a wide screen; on a phone it covers the screen. Esc or ✕
closes it, and what you typed is kept while you move between pages. It shows every step with a short reason, then the
answer. Code: `src/lib/calc` (pure, exact BigInt/rational math), `src/components/calculator/CalculatorPopup.tsx` (UI),
tests in `tests/calc.test.ts`.

| Area | Tools |
|---|---|
| Arithmetic | Exact fraction arithmetic (one operation per step, in order; fraction, mixed number and repeating decimal), base conversion (2–36) |
| Number theory | Prime factorization, GCD and LCM (Euclidean algorithm), divisor count and sum, power mod m (cycle or repeated squaring) |
| Counting | Combinations and permutations, arrangements with repeated letters, distributing identical items (stars and bars) |
| Algebra | Quadratic equation (discriminant, simplified radicals, factoring, Vieta), systems of up to four linear equations (whole-number elimination with a check), arithmetic and geometric series (including infinite) |

- **Input rules.** In expressions, `3/4` typed with a slash is a fraction and binds tighter than × and ÷, so
  `12 * 3/4 = 9` and `12 ÷ 3/4 = 16`; `÷` always divides. `-2^2 = -4`. Bad input gets a plain-language message,
  never a crash. Size limits keep every answer under about 120 digits (factorization up to 10¹²).
- **Verification.** Tests check every tool against independent brute force (trial division, enumeration, Pascal's
  triangle, direct summation, floating point) on hundreds of random inputs, and check that every step parses as
  card markup so the popup can always render it.
- **Add a tool.** Add a `Tool` to the right file in `src/lib/calc` (it lists its fields, an example and a `run` that
  returns steps and an answer in card markup) and a brute-force test.

## Decisions & caveats

- **Scheduler (M2).** Vercel Hobby cron runs at most once a day, with up to ±59 minutes of drift (per Vercel docs),
  which is too coarse for the 5 pm / 7 pm / every-45-minutes reminder ladder. Plan: Supabase `pg_cron` + `pg_net`
  calls `/api/cron/tick` every 5 minutes at no cost, or Vercel Pro cron with the same endpoint.
- **AoPS.** The AoPS wiki refuses automated fetches, so the app ships no AoPS seed data. Add problems through the
  form or CSV. The demo seed is 20 original problems, each answer checked by `scripts/demo/verify.py`
  (SymPy / brute force).
- **The vault is sealed in the UI only.** RLS still lets the student's account read vault answers. That's acceptable
  for a self-training tool; tighten it in M4 if needed.

## The learning system (Today and Ideas tabs)

A session has three or four cards. Each one teaches or tests one capability, takes about 20–45 seconds,
and has no timer. Code: `src/lib/learn` (pure logic, no React), `src/components/learn` (UI), `tests/learn`.

**Curriculum** (`src/lib/learn/curriculum`). Course → domain → unit → concept → learning objectives → cards. The AMC 10
course has 40 concepts in five domains; each has a description, measurable objectives, prerequisites (`required`
blocks the daily plan from starting it, `helpful` never blocks), techniques, related concepts and a mastery
standard. 12 concepts have cards so far; the rest are listed on the Ideas tab as not written yet and are never scheduled.
`validateCurriculum` checks ids, objectives, references and cycles.

**Cards** (`src/lib/learn/cards`, content in `src/lib/learn/content`). Five types: insight, technique (teaches the
method with a worked demonstration first), recognition, application and variation. Interactions: exact numbers,
symbolic expressions (with a "factor completely" check), fill-in-the-blank reasoning, step ordering, tapping a
figure, a written explanation compared against a model, and single or multiple selection. Application and variation
cards must ask for the answer itself; single choice is capped at 20% of the bank. Card text uses `$…$` math and
`**bold**`. Every card has an objective, difficulty, estimated time, hint, reasoning-based feedback (including known
wrong answers and what they usually mean), explanation, takeaway, "use it when", and provenance. Some cards are
generated from families with new numbers, so reviews need not repeat a problem.

**Verification** (`npm run verify:cards`, run before every build). Every card with a computable key is recomputed
by an independent function in `content/verifiers.ts` (brute force, integer arithmetic, or exact arithmetic on
a + b√d; geometry keys are also measured from the figure's coordinates). The checker must accept the key and reject
every listed slip; the explanation must state the answer; markup must parse; no real contest names or problem
numbers. Generated families are validated over 30 seeds and re-validated before a variant is shown. Cards with
no computable key (ordering, explanations, "which approach" choices) are marked `reasoned` with a review note, and
any numbers quoted in their explanations are rechecked.

**Mastery** (`mastery.ts`). Everything is derived from one evidence log. A response is *clean* when it is right on
the first try, with no hint, checked by the app (not self-judged), and not the same problem seen in the last 14 days
(or a same-structure variant in the last 3). States: Locked → Available → Introduced → Developing (follows the idea)
→ Practicing (one clean application) → Proficient (two different clean applications, one clean recognition, one
clean variation) → Mastered (plus two clean successes after gaps of 3+ days, one after 7+, one an application or
variation). Two recent misses mark a concept as needing reinforcement and cap it at Developing until a clean
success. The map shows the evidence behind each state and the next thing that would move it.

**Review** (`review.ts`). Per concept, not per card: intervals 1, 3, 7, 16, 35, 75 days. A clean, spaced success moves
up a step; cramming the same day doesn't; a miss drops two steps and is due tomorrow.

**Daily selection** (`select.ts`). Default Discover / Reinforce / Apply, plus a follow-up card on the idea just taught; shown review first. With two slipping concepts or many overdue
reviews it becomes Reinforce, Reinforce, Apply with nothing new; with three concepts open, it finishes those first.
New concepts come from the domain furthest below its share of the contest (`data/topic-distribution.json`). Within a
concept it follows teaching order and what evidence is missing; a card or problem family is never repeated in a day,
and a seen card returns only after 7 days when nothing fresh exists. After the session, "One more card" is available,
and any concept can be practised from the Ideas tab.

**Storage** (`persistence.ts`). Local-first and versioned (v2). Guests keep the record in `localStorage` with a backup
at the first save of each day (last 5 kept); unreadable data is set aside, never overwritten, and the newest good backup
is restored. Settings → Download backup includes the learning record. Signed-in students keep it in the
`engine_progress` row; the server action validates it and refuses to overwrite a row it cannot read. `LearnRepository`
is the seam for a future backend.

**Migration from the Moves engine (v1).** Old card logs become evidence on the matching concepts, flagged as legacy:
they count as exposure (Developing, scheduled for review) but never as clean evidence, because those cards offered a
move menu and ran on a timer. Timeouts are dropped; mistakes and their takeaways move to the error log. The original
document is kept as a backup.

**What was removed.** The Trainer tab (timed A–E problems) and the Moves tab (timed move-picking), with their engines
and tests, and the weekday checklist and heat grid on the home page. The problem bank, settings,
accounts, guest mode and the stored activity data are unchanged. The move cards' worked examples were reviewed and
several were adapted into the new cards (marked `adapted` in their provenance).

**Add a card.** Add it to a file in `src/lib/learn/content`, add an independent verifier for a computable key, and run
`npm run verify:cards`. A concept becomes schedulable once it has at least two teaching cards (one a technique),
a checked recognition card, two applications and a variation.

**Known limitations.**

- The Supabase path (load, migrate and save of the learning record) is typechecked but has not been run against a
  live database. Guest mode was tested in a browser.
- 12 of 40 concepts have cards. Solving quadratics lost its move cards and has none yet.
- Answers are checked in the browser, so keys ship to the client.
- Explanations are self-assessed against a model answer, so they never count as clean evidence.
