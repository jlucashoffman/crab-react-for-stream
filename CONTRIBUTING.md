# Contributing to crab-react-for-stream

Thanks for your interest in contributing! Whether you are fixing a bug, improving the animation, or adding support for another streaming platform, your help is welcome.

## Ways to Contribute

- Report bugs or regressions using the **Bug Report** issue template.
- Suggest features or new platform integrations using the **Feature Request** issue template.
- Submit pull requests for fixes, docs, tests, or new chat providers (e.g., Twitch, YouTube).

## Local Setup

Requires **Node.js 22+** (Node 24 recommended).

```bash
git clone https://github.com/<your-username>/crab-react-for-stream.git
cd crab-react-for-stream
npm install
npm run dev
```

## Guidelines

- **Svelte 5 runes**: use `$props()`, `$state()`, `$derived()`, and `$effect()`.
- **Strict TypeScript**: keep types accurate and avoid `any`.
- **Keep the OBS overlay clean**: `/kick/[channel]` must stay 100% transparent with no visible UI unless `?debug=1` is passed.
- **Keep dependencies minimal**: prefer built-in Web and Node APIs over heavy libraries.
- **Modular providers**: put new platform integrations in `src/lib/server/providers/` implementing the `ChatProvider` interface in `types.ts`.

## Pull Request Workflow

1. Fork the repository and create a branch from `main`:
   ```bash
   git checkout -b feat/your-change
   ```
2. Make your changes and add or update unit tests in `src/lib/crab.test.ts` when touching core logic.
3. Run the verification suite before committing:
   ```bash
   npm test
   npm run check
   npm run build
   ```
4. Open a pull request against `main` with a clear summary of what changed and why.
