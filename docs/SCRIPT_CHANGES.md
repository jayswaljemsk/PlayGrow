# Script changes from the research pack

On 7 Nov 2026 Claude (AI) read all 80 pilot scripts for safety, clarity and warmth, at the founders' request. The games were strong, so they were not rewritten. These are the only changes, and they apply to the app's copy in `content/scripts/`. **The originals in the research folder are unchanged**, so reviewers should use the app's copy.

**This is not expert sign-off.** The founders decided on 7 Nov 2026 to launch without an expert review, so the scripts' status stays DRAFT, recording that the review didn't happen. If an expert or a family reports a problem, fix it in `content/scripts/` and add it here.

## Safety

| Script | Was | Now | Why |
|---|---|---|---|
| A Day 9 | Chalk and tape not mentioned in safety | The adult draws, then puts chalk and tape away | A chalk stick breaks Band A's toilet-roll rule |
| A Day 13 | Crunchy kheera with no guidance | Cut into thin sticks | Choking risk at age 2 |
| A Day 17 | Small torn pieces and small paper balls | Long strips and big balls from whole sheets | Small paper is a choking risk for children who mouth things |
| A Day 6, B Day 6 | "A bottle" as a roller | "A plastic bottle" | It could have been glass |
| A Day 19, B Day 19 | "A dabba" or "a tin" as a drum | A steel dabba with a smooth rim; no cut-open tins | Cut tins have sharp edges |
| B Day 9 | The child tosses a coin | Chits first; if a coin is used, the adult tosses it and keeps it | A coin can be swallowed at age 3 |
| B Day 13 | "Small bites" with eyes closed | "Small, soft bites" | Lower choking risk |
| B Day 16 | Ribbon on the wrist | Tied loosely and taken off after | Tight or forgotten ribbon |
| C Day 12 | Raw chilli in the sorting pile | No chillies | They can burn a child's eyes |
| C Day 16 | Matchboxes as building pieces | Small empty boxes | Matches should not be near a 4-year-old's play |
| C Day 17 | A "maala" necklace, never worn, then given as a gift | A "toran" (door garland) hung on a door handle | The script contradicted itself and invited wearing a string |

## Tone and research rules

| Script | Change | Why |
|---|---|---|
| D Day 20 | "My best play partner" became "I love being your play partner" | "Best" compares siblings, which the product rules forbid |
| B Day 12, D Day 11, D Day 18 | Praise moved from the child ("flexible brain", "kind heart") to what they did | Micro-lesson 3: praise the effort, not the child |
| A Day 1 | Added the link to micro-lesson ML1 | Band A was the only band missing it |

## Plain language and corrections

| Script | Change |
|---|---|
| B Day 1, C Day 1 | "Aarav" and "Meera" in the talk lines became [Name], so parents see their own child's name |
| A Day 1 voice note | Removed "Riya" from the spoken example, because a recording can't use each child's name |
| A Day 7 | "Kahin nahi dikh raha" assumed a boy, and the app doesn't ask for gender: now "Kya pata kahan hai" |
| D Day 1 | The parent's reporter line said "main hoon [Name]", which had the parent speaking as the child: now "yeh hai PlayGrow News" |
| All bands | Removed internal routine codes such as (R10) and (GH4) from Bonus lines |
| A Day 1 | Removed the note "(process praise)" |
| B, C and D Day 9 | "Dose" became "Play it again" |
| C Day 7, D Day 7 | "Inhibitory control" became "stopping before acting" |
| D Day 10 | Removed the reference to the Tools of the Mind programme |
| C Day 10 | "Green (any other colour)" became "any other colour" |
| D Day 9 | Spelling: "Mai" became "Main" |
| D Day 11 | Respectful form for Mummy: "uska" became "unka" |

## Voice notes now say the safety warning

On 7 Nov 2026 a check found that many voice notes left out the game's safety warning, so a parent who only listened could miss it, including choking warnings. Each of these 44 games now ends its voice script, in both languages, with a short line from its written safety note, opening "Dhyaan rahe:" or "Safety:". The written pages didn't change, and the new Hinglish needs a native speaker's check.

A: 2, 3, 4, 5, 10, 11, 12, 16, 18. B: 1, 3, 5, 9, 10, 11, 12, 16, 18, 19. C: 1, 2, 3, 5, 6, 9, 11, 12, 14, 16, 17, 19. D: 1, 2, 3, 5, 6, 9, 10, 11, 12, 13, 16, 18, 19.

## Kept in place

`src/content/content.test.ts` now checks every script on each build: internal codes, claims such as IQ or "smarter", ranking children, and items such as matches, chillies and coins in Band A.
