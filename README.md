# ARIA Guide: survivorship prototype

A working prototype of the survivorship section for the [ARIA Guide](https://aria.stjude.org): late effects guidelines, survivorship by treatment plan, and a care plan generator.

**For testing only. Not for clinical use.** The content was taken from published IGHG recommendations (July 2026) and ARIA guidelines, and has not been reviewed by ARIA panels.

- **Try it:** https://nbhakta82.github.io/aria-survivorship/
- **See who is working on what:** https://nbhakta82.github.io/aria-survivorship/#/team
- **Content that needs review:** https://nbhakta82.github.io/aria-survivorship/#/review

| I want to | Read |
|---|---|
| Comment, or change something with my AI agent | [Working together](docs/WORKING-TOGETHER.md) |
| Put this into ARIA | [Integration guide](docs/INTEGRATION.md) |
| Understand the code | [Architecture](docs/ARCHITECTURE.md) |
| Set the rules for AI agents | [AGENTS.md](AGENTS.md) |

## Run it on your computer

Needs [Node.js](https://nodejs.org) 22 or later.

```
npm ci
npm run dev
```

`npm run check` runs every check.

## Sources

- International Late Effects of Childhood Cancer Guideline Harmonization Group (IGHG), published recommendations, July 2026. Used with permission.
- ARIA Guide adapted management guidelines: Hodgkin lymphoma, acute lymphoblastic leukemia, osteosarcoma, low-grade glioma, unilateral retinoblastoma; and drafts for the Steering Committee (November 2026): neuroblastoma, medulloblastoma.
- Co-design workshops by the Health Design and Impact Lab, Washington University in St. Louis (wireframes and report, 2026).
- UK follow-up levels: Frobisher C, et al. Br J Cancer 2017;117:1723-1731.

No patient information belongs in this repository, its issues or its comments.
