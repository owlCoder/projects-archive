# Design system — Academic Precision

## 1. Visual direction

Quick Quiz must not look like a generated SaaS dashboard, a shadcn demo, a school LMS from 2015, or an "AI product" full of gradients and sparkles.

The visual direction is **Academic Precision**:
- quiet;
- confident;
- dense where the assistant needs data;
- spacious where the student needs focus;
- typographically strong;
- low decoration;
- clear hierarchy;
- excellent alignment;
- restrained color;
- deliberate motion.

Light mode is primary. Dark mode is fully supported but not the design source of truth.

## 2. Anti-patterns to avoid

Do not use:
- purple/blue AI gradients;
- glassmorphism;
- giant 24px rounded cards everywhere;
- excessive shadows;
- a dashboard made of four generic KPI cards;
- "Welcome back 👋" filler copy;
- sparkles icons for normal actions;
- every section wrapped in a bordered card;
- giant hero typography inside operational screens;
- decorative illustrations in the exam workspace;
- random colors per subject;
- toast spam for autosave;
- animations that slow down exam navigation.

## 3. Typography

Primary UI font: a high-quality modern neutral sans such as Inter Variable. Bundle it with the app/package rather than depending on a third-party CDN.

Fallback:

```css
font-family: InterVariable, Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
```

Use tabular numerals for:
- countdown timers;
- scores;
- timestamps;
- question counters.

Typography scale target:

```text
11px  metadata / dense labels (use sparingly)
12px  captions, badges
13px  dense CMS secondary copy
14px  default dense CMS controls
15px  normal body
16px  comfortable student body / inputs
18px  section heading
22px  page heading
28px  rare large heading
```

Student question text should normally be 20–24px depending on viewport, with generous line-height. Do not make the actual exam question look like CMS body copy.

Weights:
- 400 regular body;
- 500 controls/labels;
- 600 headings/important values;
- avoid 700+ except rare display use.

## 4. Color tokens

Use semantic CSS variables. Application components must not hardcode literal theme colors.

### Light

```css
--qq-bg: #f7f8f5;
--qq-surface: #ffffff;
--qq-surface-subtle: #f1f3ef;
--qq-surface-hover: #ecefea;
--qq-text: #161814;
--qq-text-secondary: #5f645d;
--qq-text-tertiary: #858a82;
--qq-border: #dde1da;
--qq-border-strong: #c7ccc3;
--qq-accent: #2f5bd3;
--qq-accent-hover: #274eb8;
--qq-accent-pressed: #21429d;
--qq-accent-soft: #eef2ff;
--qq-focus: #4773e8;
--qq-success: #24734a;
--qq-success-soft: #edf7f1;
--qq-warning: #9a650c;
--qq-warning-soft: #fff7e6;
--qq-danger: #b83b3b;
--qq-danger-soft: #fff0ef;
--qq-info: #2f679c;
--qq-info-soft: #edf5fb;
```

### Dark

```css
--qq-bg: #111310;
--qq-surface: #181b17;
--qq-surface-subtle: #20231f;
--qq-surface-hover: #272b26;
--qq-text: #f1f3ef;
--qq-text-secondary: #b1b7ae;
--qq-text-tertiary: #858c82;
--qq-border: #30352e;
--qq-border-strong: #444a41;
--qq-accent: #7696f0;
--qq-accent-hover: #88a4f4;
--qq-accent-pressed: #6688e9;
--qq-accent-soft: #1d2949;
--qq-focus: #8aa7ff;
--qq-success: #69b88a;
--qq-success-soft: #17291f;
--qq-warning: #d4a34b;
--qq-warning-soft: #302817;
--qq-danger: #e17c78;
--qq-danger-soft: #321e1c;
--qq-info: #77abd6;
--qq-info-soft: #172733;
```

Colors may be tuned during visual QA, but keep semantic roles and restrained saturation.

## 5. Spacing system

Base grid: 4px.

Tokens:

```text
1 = 4px
2 = 8px
3 = 12px
4 = 16px
5 = 20px
6 = 24px
8 = 32px
10 = 40px
12 = 48px
16 = 64px
```

Avoid arbitrary 13/19/27px spacing unless optical alignment genuinely requires it.

## 6. Radius

Do not make the product bubbly.

```text
xs = 4px
sm = 6px
md = 9px
lg = 12px
xl = 16px (rare)
round = 999px (pills/status only)
```

Default button/input radius should be around 8–10px.

## 7. Shadows

Use borders first, shadows second.

- base panels: no shadow;
- elevated popover: soft small shadow;
- modal: medium shadow;
- no large blurry floating-card shadows.

## 8. Motion

Motion communicates state, not decoration.

Durations:
- hover/focus: 100–140ms;
- small enter/exit: 140–180ms;
- modal/sheet: 180–220ms.

Use opacity + small translate/scale changes. No springy bouncing in exam screens.

Respect `prefers-reduced-motion`.

## 9. Layout principles

### CMS

Desktop-first operational UI.

- persistent left navigation around 232–248px;
- top utility area only where needed;
- content max width can be wide (up to ~1500px) for data tables;
- use real whitespace and divider lines, not cards around every block;
- table/list density comfortable, not cramped;
- sticky filter/action bars where valuable.

### Student

Distraction-free exam workspace.

Desktop:
- slim top bar;
- narrow question navigator rail;
- main reading/answer column around 720–880px;
- generous negative space on wide displays;
- next/previous anchored predictably.

Mobile:
- navigator becomes compact horizontal progress/drawer;
- question content full width with 16–20px side padding;
- submit and timer remain reachable;
- no hover-dependent controls.

## 10. CMS navigation

Recommended left nav:

```text
Quick Quiz

Today
Subjects
Students
Question bank
Exam templates
Sessions
Review
Results
Audit

────────────
Theme
Account
```

Use simple line icons. Labels are the primary affordance.

Active item:
- subtle surface background;
- strong text;
- small accent indicator or icon tint;
- not a huge filled pill.

## 11. Today screen

Avoid four statistic cards.

Preferred composition:

```text
Today                                      + Schedule exam
21 September 2026

UPCOMING / LIVE
────────────────────────────────────────────────────────
18:00  OIB · Theory test 1          Live · 42/58 started
        20 min · Room 203           Open live monitor →

20:15  ERS · Checkpoint quiz        Starts in 2h 15m

NEEDS ATTENTION
────────────────────────────────────────────────────────
12 text answers waiting for review          Review →
3 attempts have anti-cheat flags            Inspect →

RECENT
────────────────────────────────────────────────────────
...
```

Operational timeline > decorative analytics.

## 12. Question bank

Use a list/data-table hybrid.

Toolbar:
- search;
- subject;
- topic;
- type;
- difficulty;
- status;
- `New question` primary action.

Rows show:
- concise question preview;
- topic;
- type;
- difficulty;
- default points;
- usage count;
- status;
- updated time.

Do not show every property at once.

Selecting a question opens a focused detail/editor route or side panel depending on width. Long-form editing should have enough width and not be squeezed into a tiny drawer.

## 13. Question editor

Structure:

```text
Question
[ large question textarea/editor ]

Type                 Difficulty             Default points
[ Single choice ▾ ]  [ 2 / 3 ]             [ 2 ]

Topic / tags
...

Answers
○ [ option text ]
○ [ option text ]
○ [ option text ]
○ [ option text ]

Grading / rubric
...

────────────────────────────────────────
Draft saved                        Publish
```

For multiple choice use checkbox semantics. Correct-answer editing must be clearly visually separated from student preview mode.

Include a `Preview as student` action.

## 14. Template builder

This is an important premium interaction.

Left/main column: ordered rule list.

Example rule:

```text
Rule 1
Topic: Identity & RBAC
Types: Any
Difficulty: Any
Count: 2
Points each: 2
Eligible pool: 18 questions
```

Right summary (sticky):

```text
10 questions
20 points
8 topics covered

Validation
✓ Enough unique questions
✓ No impossible rule overlap
! 3 questions appear in multiple candidate pools

Preview variants
Variant A  Variant B  Variant C
```

The assistant should understand the generated test before scheduling it.

## 15. Session scheduling

Use a structured full-page form, not a 9-step wizard unless user testing proves necessary.

Sections:
- basics;
- date/time/duration;
- roster scope;
- access/passcode;
- randomization;
- anti-cheat;
- result release.

Sticky bottom action bar:
- save draft;
- schedule;
- preview student access.

Passcode UI:
- `Generate passcode`;
- display once in a dedicated confirmation with copy button;
- later show `Passcode configured`, not plaintext;
- rotate action requires confirmation.

## 16. Live monitor

This should feel calm during an exam.

Header:
- session title/status;
- server clock;
- close time;
- quick actions.

Main status line:

```text
58 eligible   44 started   37 active   7 submitted   2 flagged
```

Below: student attempt table with index, start, remaining time, save/heartbeat status, state and flag count.

Do not expose answers in the default live table.

## 17. Review UI

Optimized for grading many answers quickly.

Desktop two-column:
- left queue of submissions/questions;
- right grading surface.

Right surface:
- question;
- rubric;
- student answer;
- max points;
- score control;
- feedback/reason;
- AI suggestion when present;
- `Accept suggestion` / `Override` actions.

Keyboard flow:
- score shortcuts where safe;
- save + next;
- no accidental submit on Enter in text field.

## 18. Student entry flow

### Index entry

Minimal centered layout, not marketing landing page.

```text
Quick Quiz

Enter your student index
[ SW 42/2024                         ]

Continue

Your index is used only to find tests you are eligible to take.
```

Avoid revealing a student's full name before access validation.

### Eligible sessions

Show compact subject/session rows:

```text
OIB
Theory test 1
Available now · 20 minutes                  Continue →
```

Upcoming sessions can be shown as disabled only if product settings allow it.

### Passcode

Large readable monospace-ish/token input. Support paste because assistant may distribute code digitally, unless exam policy disables it. Rate limiting is server-side.

## 19. Student preflight

Before `Start exam` show:
- duration;
- question count;
- attempt policy;
- autosave behavior;
- fullscreen/focus monitoring disclosure;
- network/offline note;
- confirmation checkbox if required.

Run lightweight checks:
- API reachable;
- localStorage available;
- fullscreen capability when required.

Do not run fake "system scan" animations.

## 20. Exam workspace

Desktop target:

```text
┌──────────────────────────────────────────────────────────────────┐
│ Quick Quiz   OIB · Theory test 1          ✓ Saved       14:52   │
├──────────────┬───────────────────────────────────────────────────┤
│ 01  ✓        │ Question 3 of 10                                │
│ 02  ✓        │                                                 │
│ 03  ●        │ Why is successful authentication not sufficient │
│ 04           │ for authorization?                              │
│ 05           │                                                 │
│ 06           │ ○ Answer ...                                    │
│ 07           │                                                 │
│ 08           │ ○ Answer ...                                    │
│ 09           │                                                 │
│ 10           │ ○ Answer ...                                    │
│              │                                                 │
│              │                 Previous          Next →         │
└──────────────┴───────────────────────────────────────────────────┘
```

Top bar priority:
1. exam identity;
2. save status;
3. timer.

Question navigator semantics:
- current;
- answered;
- unanswered;
- flagged-for-review by student (optional nice-to-have);
- no color-only meaning.

Choice answer cards should be simple bordered rows with radio/checkbox and strong hover/focus states. Do not turn each option into a giant colorful card.

Text answers use a calm textarea with character count only if a configured limit exists.

## 21. Timer behavior

Normal: neutral text with tabular numerals.

Under 5 minutes: warning color, no animation.

Under 1 minute: stronger warning surface or border; avoid pulsing that distracts reading.

At expiry: input disables immediately based on authoritative server expiry knowledge, submission transition starts, then receipt screen.

## 22. Autosave status

Header micro-status only:

```text
Saving…
✓ Saved
Offline
Syncing…
```

No repetitive toast.

On offline:
- show a small persistent warning bar;
- allow answering locally;
- visibly show unsynced state;
- sync on reconnect if still before server expiry.

## 23. Submit flow

Manual submit opens a focused confirmation:

```text
Submit test?

Answered 8 of 10 questions.
2 questions are still unanswered.

[ Continue test ]  [ Submit anyway ]
```

If all answered, wording is calmer. Do not make submission easy to trigger accidentally.

## 24. Submitted receipt

Show:
- submitted timestamp;
- whether manual or automatic;
- index;
- session title;
- result-release message.

Do not expose correct answers unless release mode allows it.

## 25. Forms and controls

Inputs:
- 40px CMS compact / 44px normal;
- 48px student entry where helpful;
- labels above controls;
- descriptions below only when useful;
- validation error near the field;
- focus ring always visible for keyboard users.

Buttons:
- primary filled accent;
- secondary neutral border/surface;
- tertiary text/ghost;
- destructive reserved for actual destructive actions.

Avoid more than one visually dominant primary action in a region.

## 26. Tables

- sticky header when long;
- row hover subtle;
- 44–52px normal row height;
- numeric columns right-aligned;
- actions in a compact menu when secondary;
- selection checkbox only when bulk operations exist;
- responsive fallback should preserve meaning, not simply overflow every page.

## 27. Status language

Use short consistent labels:
- Draft
- Scheduled
- Live
- Closed
- Archived
- In progress
- Submitted
- Auto-submitted
- Needs review
- Graded
- Flagged

Status badges should use muted semantic surfaces, not bright pills.

## 28. Icons

Use a consistent modern line-icon library such as Lucide. Use icons as support, not replacement for unclear labels.

No emoji as production navigation icons.

## 29. Accessibility

Target WCAG 2.2 AA behavior for core flows.

Requirements:
- keyboard operable;
- visible focus;
- semantic radio/checkbox controls;
- dialog focus trapping;
- correct labels/descriptions;
- color contrast;
- no color-only status;
- screen-reader timer updates must not announce every second; announce milestone changes instead;
- reduced motion respected.

## 30. Responsive QA widths

At minimum visually test:
- 1440 desktop;
- 1280 laptop;
- 1024 compact desktop/tablet landscape;
- 768 tablet;
- 390 phone.

CMS may provide a better experience on desktop, but essential operations must remain usable on small screens. Student exam flow must be first-class on both laptop and phone, even if supervised tests are expected on laptops.

## 31. Visual quality bar

Before considering UI complete:
- inspect every major page in light mode;
- inspect dark mode, not merely invert colors;
- verify alignment on common baselines;
- remove unnecessary containers;
- ensure empty/loading/error states are intentional;
- ensure long Serbian/English text does not break layout;
- test 10+ question navigator states;
- test very long question/option text;
- test text area autosave states;
- test active anti-cheat warning states.

The final product should look intentionally designed by a strong product team, not assembled from a component-library starter.
