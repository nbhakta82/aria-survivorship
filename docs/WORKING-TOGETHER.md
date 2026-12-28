# Working together

For clinicians and designers. You do not need to program.

- Live page: https://nbhakta82.github.io/aria-survivorship/
- Project page: https://github.com/nbhakta82/aria-survivorship

Everything there is public. **Never include patient information**, also not in screenshots.

## Clinical experts: answer the open questions

https://nbhakta82.github.io/aria-survivorship/#/review is a form. No account is needed: choose your answers, download them and send them by email. Nickhill's agent puts them together, and he decides.
How such questions are written: [rules for questions](../.agents/skills/update-guideline/references/questions.md).

## Content and design experts: answer the questions on the screens

https://nbhakta82.github.io/aria-survivorship/#/review/screens asks which screens to build on, how they should behave, and whether each difference from the ARIA Guide may stay, with a picture of each. No account is needed. Answers come back the same way.

## Three ways to take part

| You want to | You need |
|---|---|
| Say what is wrong or missing | A free GitHub account |
| Change something yourself | An account, an invitation, and an AI agent |
| Check and approve a change | An account |

## 1. Comment only

1. Open the live page and find the item.
2. Use its comment or review link, or go to the project page, then **Issues**, then **New issue**.
3. Choose **Comment on the content** or **Comment on the design**.
4. Say what is wrong, what you suggest, and the source (guideline or article).

Somebody picks it up from there.

## 2. Make a change with your AI agent

### Once per computer

1. Make a free account at https://github.com/signup and send Nickhill your username.
   He adds you to the project. Accept the invitation in the email from GitHub.
2. Give your AI agent this:

> Set up my computer for the project https://github.com/nbhakta82/aria-survivorship.
> Install git, the GitHub command line tool (gh) and Node 22 if they are missing,
> help me sign in with `gh auth login`, download the project into my home folder (not into
> Documents, Desktop, OneDrive, iCloud or Dropbox), run `npm ci`, then read AGENTS.md and tell me in plain English who is working on what.

GitHub holds the shared version. Do not share the project folder through OneDrive or a similar service:
such services can damage its history, and changes made there do not reach anybody else.

### Each time

Copy a prompt, fill in the gaps, and paste it to your agent.

**See what is going on**

> Open the aria-survivorship project, follow AGENTS.md, and tell me who is working on what.

**Change content**

> Follow AGENTS.md. I want to change ______ (which late effect or cancer).
> The change: ______. The source: ______.
> Check the area out in my name first. Show me the change before you save it.

**Change a screen**

> Follow AGENTS.md. On the ______ screen I would like ______.
> Check the area out first, make the change, and show it to me on my computer.

**Deal with a comment**

> Follow AGENTS.md. Look at comment number ___ on the project page and propose a change.

**Deal with answers from the review form**

> Follow AGENTS.md. Here are the answers of ______ to the review form (file or issue ___).
> Put them beside the earlier answers. Show me where experts agree and disagree, and what each change would do for patients.
> Change nothing until I have decided.

**Finish**

> Save, run the checks, and send it for approval. Give me the preview link.

**Stop without finishing**

> Release my check-out. Tell me what stays on my computer.

## What "checking out" means

The project is split into **areas** (for example one late effect, or one screen).
Before changing an area, your agent **checks it out** in your name. Others see this and leave it alone.
The team page on the live site shows who has what.

## Fixed rules

Some things do not change in passing: the order of the sources, the look of ARIA, the names behind links and QR codes, and the safeguards. They are listed in [RULES.md](../RULES.md) and checked on every change.
If your change breaks one, GitHub stops it and says which. Only the director of ARIA can make an exception, in writing, for that one change.

If a change alters what the tool recommends, GitHub shows it in a table: what changes, and for how many of about 700 invented patients. Read it before you approve.

How versions work, and how to go back: [VERSION-CONTROL.md](VERSION-CONTROL.md).

## The instructions are kept up to date

At every save, your agent looks at which instructions your change affects, updates them, and writes down what it did.
A change cannot be saved or approved without this. The documents are shared, so you never have to wait for somebody to finish with them.

If your agent says that nothing needs changing, you can ask: "Which instructions did you read, and why are they still right?"

## When somebody else has the area

Your agent will tell you who it is and give a link. Then:

1. **Ask them.** Comment on their link. Your suggestion may fit into their change.
2. **Work elsewhere** in the meantime.
3. **Take over** only if they agree, or if nothing has happened for 48 hours.
   Tell your agent: "They agreed, take over the area." Their saved work is kept.

If you are away for a while, release your area or leave a note:
"Add a note to my check-out saying ______."

## Previews

A few minutes after a change is sent for approval, a second copy of the site appears with
that change in it (public, like the live page). The link is posted on the change's page
and looks like `.../aria-survivorship/pr/12/`. The live page does not change until approval.

## 3. Approve a change

A change waiting for approval is called a **pull request**.

1. Open the link you were sent, or the **Pull requests** tab.
2. Open the preview link and try it.
3. Read the description. To see the exact wording, open **Files changed**.
4. Choose **Review changes**, then **Approve** or **Request changes**, and write why.

Clinical content and the rules engine need Nickhill's approval.
After approval the change is **merged** (added to the live version), the live page updates
and the area becomes free again.

## If something goes wrong

- A red cross on a pull request means an automatic check failed. Tell your agent:
  "The checks failed on my pull request. Find out why and fix it."
- "Two versions cannot be combined" means somebody changed the same lines.
  Your work is not lost. Ask your agent to combine them, or ask Nickhill.
- Anything else: leave a comment on your check-out or ask Nickhill.
