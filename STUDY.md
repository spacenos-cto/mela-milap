# Mela Milap study (30 Nov 2026)

**Question:** Does lending the desk laptop's Gemini Nano to volunteer phones help a lost-and-found desk match people, compared with plain code alone? And is it safe?

## Setup
- **Data:** `app/data/reports.json`, all synthetic. 50 lost/found pairs (pairs 41–50 are "hard": free speech, numbers in words, Awadhi/Bhojpuri, Devanagari) plus 15 distractor "found" reports that look like real ones (same district, same saree colour, a different son).
- **Same plain-code matcher in every run** (`app/src/core/matcher.js`). Only the field reader changes.
- **Score:** for each of the 50 lost reports, is the top candidate its real pair? *Strong* = the desk can act; *maybe* = a person (or the cloud second look) checks first; *wrong top* = the top candidate is someone else.
- **Hardware:** the user's Windows laptop, Chrome built-in Gemini Nano (Prompt API) through Firebase AI Logic `ONLY_ON_DEVICE`.
- **Run it:** `npm test` (code only), or open `/study.html` on the desk laptop (Nano: ~10 min; "re-score saved Nano lines" is instant).

## Results
| Reader | Strong & right | Maybe & right | Wrong top | Wrong **and strong** | Missed | Time per report |
|---|---|---|---|---|---|---|
| Code only | 30 | 17 | 3 | **0** | 0 | < 1 ms |
| **Nano + code** (Nano fills gaps) | **37** | 11 | 2 | **0** | 0 | median 5.2 s, slowest 30.8 s |

- Nano lets the desk act directly on **7 more of the 50 families** (30 → 37 strong), and one fewer top match is wrong.
- Last change (UI pass): plain code now also reads "my mother **Sita**" as the person's own name. Re-scored on the same saved Nano lines.
- **No wrong match is ever marked strong** in either run. Both remaining wrong top matches (L41, L45: an old woman from the same district in the same colour) are flagged "maybe" for a person or the cloud to check.

## What we changed because of the study (failures published)
1. **Run 1: Nano filled every field with a JSON schema.** Each read took **~19 s** (6 s without the schema), and Nano made things up on Hinglish notes: it called a woman male, invented a red saree, and turned a grandson into the person's own name. **Change:** Nano now writes one short English line, plain code reads both the note and Nano's line, and **Nano only fills fields code left empty**.
2. **Run 2: gap-filling alone.** Nano + code was **45/50 strong & right vs 44/50 for code only**, but Nano's guesses caused 2 real pairs to be missed (a wrong gender or age guess blocked them). 4 reads timed out at 30 s. **Change:** fields Nano guessed are *soft*: they can add points but **never block or lower a match**. When Nano times out, the desk falls back to code (re-scored: 47/50).
3. **Two wrong matches were still "strong"** (L41 code + Nano, L44/L45 code only): look-alike details reached the threshold with no name evidence. **Change:** "strong" now also needs a name clue (the person's name or the family member's name). This moved many right matches to "maybe" too, which is the honest cost of safety. The table above is the result after this change.

## Limits
- I (the builder) wrote both the test notes and the plain-code word lists. Pairs 1–40 favour code; pairs 41–50 were written to resist it. Real desk notes will be messier. **Next:** collect real (consented, anonymised) Khoya-Paya desk notes before claiming anything.
- One laptop, one Chrome build. Nano speed varies a lot (median 5 s, worst 31 s); queueing several phones behind one desk adds wait time.
- Cloud Gemini (run 3 in `study.html`) was **not run**: it needs the user's OK first (Firebase project billing).
- Nano lines for run 2 are saved in the study page's localStorage on the desk laptop; "Download results JSON" exports them.
