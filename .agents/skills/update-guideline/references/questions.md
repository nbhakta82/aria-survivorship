# How to put a question to a clinical expert

Questions for experts stand in the review form (`src/host/review-form.json`, shown on the page `#/review`). They follow the rules for forms of the SHEENA kit.

1. **One thing to a question.** It can be decided from the text on the screen, by someone who has never seen the tool.
2. **Three plain parts:** what the tool does now, with a number or a short case; what is asked; what does not change whichever answer is chosen.
3. **Two to four real options,** each with what it changes for patients. An option that needs a word from the expert has a `note`: the page then asks for it.
4. **A suggestion only with a source.** `why` names the guideline and page. If there is no source, `recommended` is `null` and `why` says so. `sure` is true only if the source says it directly.
5. **More information and an example,** with numbers from the tool, for a reader from another field.
6. File names, identifiers and code only in `detail`.
7. Points that need no answer go under `information`; settled points under `decided`, with the reason.
8. `covers` holds the exact text of every open question in the content that this entry puts. `tests/review.test.js` fails if an open question is not covered.
9. **Numbers are permanent.** A new question gets the next number. Never renumber or reuse: answers that were already sent refer to them.
10. Before it goes to experts, an agent on another AI model reads the new questions cold and says which it could not decide.

When an answer comes back: do not change the content yet. Put the answers together, show the director what each would change (`npm run clinical:effect`), and where experts disagree show both. After his decision, make the change, name the source, and move the question to `decided` with the date.
