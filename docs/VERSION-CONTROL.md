# Version control

How several people change this tool at the same time without losing work, and how to go back. For clinicians and designers; the last part is for engineers.

## The idea

**GitHub holds the one approved version, called `main`.** Everybody works on a copy of their own. Nothing reaches `main`, or the live page, without checks and an approval.

```mermaid
flowchart LR
  A["main<br/>(approved, live page)"] -->|start| B["Maria's work folder"]
  A -->|start| C["Nickhill's work folder"]
  B -->|save| D["Maria's branch on GitHub"]
  C -->|save| E["Nickhill's branch on GitHub"]
  D -->|finish| F{"Checks, preview,<br/>approval"}
  E -->|finish| F
  F -->|merge| A
  A -.->|copy, one way| G["OneDrive folder<br/>(to read)"]
```

| Step | What happens | Who sees it |
|---|---|---|
| **Start** | Your agent checks out a section in your name and makes a work folder from the newest approved version | Everybody, on the team page |
| **Save** | Your changes are kept and sent to your own branch on GitHub | Everybody, but nothing is live |
| **Sync** | Changes that others got approved come into your folder | You |
| **Finish** | Checks run, and a pull request with a preview opens | Everybody |
| **Approve and merge** | The change becomes part of `main`, and the live page follows | Everybody |

## What keeps us from overwriting each other

1. **Sections.** One person at a time in each section. GitHub refuses a change to a section somebody else has.
2. **Own folders.** Two agents never work in the same folder.
3. **Combining, not replacing.** If two people changed different lines, both are kept. If they changed the same lines, the tool stops and shows both.
4. **Fixed rules.** Sources, look and safeguards cannot be changed in passing. See [RULES.md](../RULES.md).
5. **History.** Every save is kept for good, with who and when. Nobody can delete or rewrite `main`, not even an owner.

## Going back

| You want | Say to your agent |
|---|---|
| Undo what I have not saved yet | "Put this file back to my last save." |
| Go back to an earlier save of mine | "Show me my saves, and bring back the one from ___." |
| Take back something that is already live | "Revert pull request number ___ and send it for approval." The old state returns; the history shows both. |
| See how something was before | "Show me what this page said on ___." |
| Look at a fixed version | The releases: https://github.com/nbhakta82/aria-survivorship/releases |

## Versions

A **release** is a version with a number that never changes. The ARIA engineer takes releases, not `main`.

| Number | Goes up when |
|---|---|
| First (1.0.0) | Something that ARIA relies on changes: options, routes, plan links |
| Second (0.2.0) | New content or functions, or recommendations change for patients |
| Third (0.1.1) | Corrections that change nothing for patients |

To make one: "Prepare release ___". The agent brings `CHANGELOG.md`, `package.json` and the documents up to date in a pull request, and after its approval sets the tag and attaches the built module and the software bill of materials.

## OneDrive

A OneDrive folder may hold **a copy to read**, and the reports. It is not where we work together.

- The copy is filled from GitHub, one way. It is brought up to date whenever an agent on that computer uses `tools/work.py`.
- **Do not edit the copy.** Edits there reach nobody. The tool notices them, says so, and does not overwrite them.
- **Never put a work folder or the project's history in OneDrive, iCloud, Dropbox, Documents or Desktop.** Such services copy files while they are being written and can damage the history. The tool refuses to work in the first three, and warns in the last two.
- Do not share the OneDrive copy with colleagues to edit. Send them the link to the live page or this repository.

## For engineers

- Trunk-based: short branches `work/<section>-<login>-<date>`, pull request, merge commit. Branches are deleted after the merge.
- `main` has three GitHub rulesets. **History**, without exception for anybody: no force-push, no deletion. **Checks**: pull request and required checks `app`, `tools`, `guard`, `instructions`, `effect`, `rules`. **Approval**: the code owner's review for content, engine and safeguards. The repository admin (the director) may bypass Checks and Approval, so that he can commit straight to `main` (29 December 2026).
- `rules` is a commit status written by `.github/workflows/rules.yml`. It starts after `guard` (`workflow_run`) or when somebody writes, edits or deletes an override comment, always in the approved version, and only reads the change. The others are jobs of `checks.yml` and `guard.yml`. `checks.yml` also has `journey` (the browser tests, when a page changes); it is not a required check yet, so a red `journey` does not stop a merge. The director decided on 29 December 2026 that it becomes a required check after about ten green runs on GitHub; until then, look at it on the pull request.
- Worktrees: `tools/work.py` makes one for each check-out, under `.worktrees/`. The read-only copy is a worktree on `main`; its `.git` is a file that points to the history outside OneDrive.
- `gh-pages` is written by the workflow only.
