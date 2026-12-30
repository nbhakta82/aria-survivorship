# Working together

For clinicians and designers. You do not need to program.

- Live page: https://nbhakta82.github.io/aria-survivorship/
- Project page: https://github.com/nbhakta82/aria-survivorship

Everything there is public. **Never include patient information**, also not in screenshots.

## Clinical experts: answer the open questions

https://nbhakta82.github.io/aria-survivorship/#/review is a form. No account is needed: choose your answers, type your name and role, and press **Send** (or download them and email them). Nickhill's agent puts them together, and he decides.
How such questions are written: [rules for questions](../.agents/skills/update-guideline/references/questions.md).

## Editing text yourself on GitHub (director only)

Open the file, press the pencil, change the words, press **Commit changes**, choose **Commit directly to the main branch**. It is live at once (the website in a few minutes). No check stops it, so keep to text. To undo, open the file's history and put the old words back.

## The three versions

The current screens: https://nbhakta82.github.io/aria-survivorship/ . Two trials: https://nbhakta82.github.io/aria-survivorship/recommended/ and https://nbhakta82.github.io/aria-survivorship/full/ . The trials live in draft pull requests 29 and 30; closing one removes its website. If a number changes, change `src/host/versions.js`, `public/recommended` and `public/full`; a trial branch names itself in `src/host/this-version.js`.

## Content and design experts: answer the questions on the screens

https://nbhakta82.github.io/aria-survivorship/#/review/screens asks which screens to build on, how they should behave, and whether each difference from the ARIA Guide may stay, with a picture of each. No account is needed. Answers come back the same way.

## Your part

| You are | You do | You need |
|---|---|---|
| **A reviewer** (most people) | Answer the question forms, or comment | Nothing to send a form; a free GitHub account to comment |
| **An editor** | Tell your AI agent what to change | An account, an invitation, and an AI agent that can open files and run commands |
| **A trusted publisher** (named by Nickhill) | As an editor, but your changes publish without waiting, and you may approve others' | As an editor |
| **The director** (Nickhill) | Approve colleagues' clinical changes, settle disagreements between experts, invite and trust people | |

**What waits for the director:** [changes to approve](https://github.com/pulls/review-requested) and [answers assigned to him](https://github.com/issues/assigned).

## Reviewers

Choose your answers on a question form, type your name and role, and press **Send**. No account is needed; the answers go privately to Nickhill, and the form says what is still unanswered. If Send does not work, press **Download my answers** and email the file to Nickhill. To change an answer, send again with the same name.

To say something else is wrong or missing: open the item on the live page and use its comment link, or go to the project page, **Issues**, **New issue**. Say what is wrong, what you suggest, and the source.

## Editors

### Once per computer

Make a free account at https://github.com/signup and send Nickhill your username. Accept the invitation in GitHub's email within 7 days. Then give your AI agent this:

> Set up my computer for the project https://github.com/nbhakta82/aria-survivorship.
> Install git, Python 3, the GitHub command line tool (gh) and Node 22 if they are missing,
> help me sign in with `gh auth login`, download the project into my home folder (not into
> Documents, Desktop, OneDrive, iCloud or Dropbox), then read AGENTS.md and tell me in plain English who is working on what.

**Each time**, say what you want in your own words:

| You want to | Say |
|---|---|
| Change something | "Open the aria-survivorship project and follow AGENTS.md. Change ______. The source is ______." |
| See it before it goes live | add: "Show me first." |
| Deal with a comment | "Look at comment number ___ and propose a change." |
| Deal with answers from a review form | "Handle the expert answers in number ___." |
| Know where things stand | "What is waiting for me, and who is working on what?" |
| Take back something that is live | "Revert pull request number ___." |
| Stop without finishing | "Release my check-out." |

## What happens after you ask

1. Your agent **checks out** the part, so that nobody else changes it at the same time. You do not have to do anything. The team page on the live site shows who has what.
2. It makes the change in a copy of its own and **saves** it on GitHub. Nothing is live yet.
3. It **publishes**: GitHub runs the checks once (a few minutes).
4. Then:

| What changed | What happens |
|---|---|
| Screens, the test site, instructions | Live once the checks pass |
| Clinical content, the rules engine, questions for experts, tests, the safeguards | Live once the checks pass **and Nickhill (or a trusted publisher) approves**. Their own changes need no second step |

Every earlier version is kept, and any change can be taken back in one sentence.

Your agent tells you when it knows a reason against a change you ask for, for example that ARIA uses another word. It says so once, before it starts. You decide, and it then does what you decided. It refuses only what a fixed rule forbids, first of all a change that contradicts the sources.

Some things do not change in passing: the order of the sources, the look of ARIA, the names behind links and QR codes, and the safeguards ([RULES.md](../RULES.md)). Your agent tells you **before it starts** if what you ask would break one. Only the director of ARIA can make an exception.

If a change alters what the tool recommends, GitHub shows it in a table: what changes, and for how many of about 700 invented patients. Read it before you approve.

## The instructions are kept up to date

At every save, your agent looks at which instructions your change affects, updates them, and writes down what it did. You can ask: "Which instructions did you read, and why are they still right?"

## When somebody else has the part

Your agent says who. **Ask them** in a comment on their check-out, or work on something else meanwhile. If they agree, or after 48 quiet hours with no change sent, it can be taken over; their saved work is kept.

## Approving a change (the director)

Open the link GitHub sends you (or [changes to approve](https://github.com/pulls/review-requested)). Read the summary and try the preview link. Choose **Review changes**, then **Approve**: it publishes itself. To refuse, choose **Request changes** and say why. Your Approve also covers a change of look.

## If something goes wrong

- **A red cross** means a check failed. Nothing is lost: "The checks failed on my change. Find out why and fix it."
- **"Two versions cannot be combined"** means somebody changed the same lines. Ask your agent to combine them, keeping what both meant.
- Do not keep the project in OneDrive, iCloud or Dropbox: it damages the history.
- Anything else: comment on your check-out, or ask Nickhill.

How versions work, and how to go back: [VERSION-CONTROL.md](VERSION-CONTROL.md).
