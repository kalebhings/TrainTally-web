# TrainTally

A browser app for scoring Ticket to Ride games, built with React, TypeScript and Vite. Game versions are described by JSON in `public/data/` and share one scoring engine in `src/domain/`.

Read the relevant doc before making changes:

- [docs/architecture.md](docs/architecture.md): structure, data flow, rules to keep, and where to find things
- [docs/adding-a-version.md](docs/adding-a-version.md): checklist for adding a game version or expansion

Update these docs when a change makes them out of date.

Before finishing a change, run:

```bash
npm run test:run
npm run lint
npm run build
```
