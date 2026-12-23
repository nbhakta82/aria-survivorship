# How to read a guideline for this tool

For the two readers of step 3. Return only what stands in the guideline, with its page.

## Treatment plans (format: `schemas/treatment-plans.schema.json`)

1. **One entry for each treatment a patient can have received**, for each resource stratum and risk group. Variants with other total doses are entries of their own.
2. **Total dose = dose x doses per cycle x cycles.** Write the calculation so that it can be checked: `ABVD: 25 x 2 (d1, 15) = 50/cycle x 4 cycles = 200`. End with the total. Several blocks: end with `total 400`.
3. **Unit** as printed. Per kg stays per kg; never convert. Doses in the spinal fluid are fixed amounts by age: leave `dose: null` and describe them in the calculation.
4. **`dose: null`** when the guideline gives no dose, only a range of durations, or says "according to protocol". Say so in the calculation.
5. **Radiation:** `conditional: true` for everything that only some patients get. Boost and field are separate entries and are not added together. `involved_site` when the field depends on the patient.
6. **Transplant** only if it is part of the plan. **Surgery:** `relevant: true` if it matters for late effects.
7. Choice between drugs, second cycles for poor responders, optional blocks: `addOns`, never in the main total.
8. **Pages:** every page needed to check the number: the regimen table, and the page that says how many cycles.
9. A footnote can change a dose. Read all footnotes of a table.
10. Take the regimen tables, not the evidence tables: those describe published trials, often with other doses.

## Late effects (format: `schemas/late-effect.schema.json`)

1. **Who is at risk:** each group with its limit. "100 mg/m2 or more" is `gte`; "more than 100" is `gt`. This difference changes care for patients who are exactly at the limit.
2. **What to do:** one entry for each test and group: the test, how often, from when, until when.
3. **Strength:** "is recommended" is `strong`; "is reasonable" and "may be reasonable" are `moderate`, with the words kept in `text`; "is not recommended" is `notRecommended`; a decision with the survivor is `shared`.
4. **Interval given as a range** (2 to 5 years): `range` with both numbers, `everyYears` with the longer, and a question for the expert.
5. **"From" what?** End of treatment, end of radiation, diagnosis and a minimum age are different starts. If the guideline names two, both go in; the later counts.
6. **No interval given:** `context`, or a question. Never "yearly" because it is usual.
7. Take the recommendation, not the discussion or the evidence text. If they differ, note it.
8. If a point comes from an AMG because IGHG is silent: `basis: "aria-amg"`, and `ighgGap` says what IGHG does and does not cover, with the page.

## Before you return it

Read each number once more against the page. Mark every value you were not sure of; that is more useful than a clean list.
