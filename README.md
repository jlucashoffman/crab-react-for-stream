# 🦀 crab-react-for-stream

A lightweight, transparent **OBS Browser Source** overlay built with **SvelteKit**, **Svelte 5**, and **TypeScript** that listens to live chat on **Kick** and glides animated `🦀` reactions across the screen from right to left while gently steering left and right like a wheel.

## Features

- **Real-time Kick chat integration** via Kick's Centrifugo WebSocket protocol (no OAuth or API keys required).
- **100% transparent OBS overlay** at `/kick/[channel]` with zero visible chrome by default.
- **Right-to-left steering animation** — each crab spawns at a randomized vertical position (avoiding the previous lane), glides across the viewport, and wobbles gently like a steering wheel.
- **One reaction per message** — even if a viewer posts 100 `🦀` emojis in a single message, it triggers exactly one crab.
- **FIFO queue** — paces bursts smoothly with configurable concurrency (`maxActive`), queue cap (`maxQueue`), and spawn interval (`spawnIntervalMs`).
- **Modular provider architecture** — ready to add Twitch, YouTube, or other platforms behind a single `ChatProvider` interface.

## Quick Start

**Requirements:** Node.js 22+ (Node 24 recommended for native TypeScript test execution).

```bash
git clone https://github.com/jlucashoffman/crab-react-for-stream.git
cd crab-react-for-stream
npm install
npm run dev
```

Open `http://localhost:5173` in your browser to generate a ready-to-copy OBS URL and preview the animation.

### Production Build

This project uses `@sveltejs/adapter-node` so long-lived Server-Sent Events (SSE) streams work reliably:

```bash
npm run build
node build
```

By default, the production server listens on port `3000` (configurable via `PORT` and `HOST` environment variables).

## OBS Studio Setup

1. In OBS Studio, add a new **Browser** source to your scene.
2. Set the URL to:
   ```
   http://localhost:5173/kick/<channel-slug>
   ```
   (or your deployed host, e.g. `https://your-domain.com/kick/<channel-slug>`).
3. Match the width and height to your canvas (for example, `1920` × `1080`). The background is already transparent.

### Optional Query Parameters

| Parameter | Example | Description |
| --- | --- | --- |
| `debug` | `?debug=1` | Shows a compact top-left panel with connection status, total crab count, test buttons, and the last 5 chat messages. |
| `demo` | `?demo=1` | Enqueues 3 sample crabs when the page loads. |
| `size` | `?size=1.3` | Scales the emoji size (clamped between `0.5` and `3`). |

Example: `http://localhost:5173/kick/your-channel?debug=1&demo=1&size=1.2`

## Architecture

Kick enforces CORS on its channel API and validates the `Origin` header on its Centrifugo WebSocket (`wss://realtime.*.platform.kick.com/connection/websocket`). Because a browser source on `localhost` cannot pass that check directly, the connection runs on the SvelteKit server and forwards only filtered events to the browser over **Server-Sent Events (SSE)**.

```text
Kick Channel API + Centrifugo WS
              │ (server-side with Origin: https://kick.com)
              ▼
src/lib/server/providers/kick.ts
              │ (hasCrab filter — 1 reaction per message)
              ▼
GET /api/kick/[channel]/stream  (SSE)
              │
              ▼
src/routes/kick/[channel]/+page.svelte
              │
              ▼
src/lib/components/CrabOverlay.svelte  (FIFO queue + CSS animation)
```

### Project Structure

```text
src/
├── app.css                                    # Global transparent reset for OBS
├── lib/
│   ├── crab.ts                                # hasCrab(), particle physics, FIFO queue
│   ├── crab.test.ts                           # Unit tests (node:test)
│   ├── components/
│   │   └── CrabOverlay.svelte                 # Animated overlay component
│   └── server/
│       └── providers/
│           ├── types.ts                       # Shared ChatProvider interface
│           └── kick.ts                        # Kick Centrifugo provider
└── routes/
    ├── +layout.svelte
    ├── +page.svelte                           # URL generator & preview
    ├── api/kick/[channel]/stream/+server.ts   # SSE endpoint
    └── kick/[channel]/+page.svelte            # Transparent OBS overlay route
```

## Adding a New Platform

1. Create a new provider in `src/lib/server/providers/<platform>.ts` implementing `ChatProvider` from `types.ts`.
2. Add an SSE endpoint at `src/routes/api/<platform>/[channel]/stream/+server.ts` reusing `hasCrab` from `#lib/crab.ts`.
3. Add an overlay route at `src/routes/<platform>/[channel]/+page.svelte` rendering `<CrabOverlay />`.

## Development & Testing

```bash
npm test        # Run unit tests with node:test
npm run check   # Sync SvelteKit types and run svelte-check
npm run build   # Build the production Node server
```

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) and our [Code of Conduct](CODE_OF_CONDUCT.md) before opening a pull request.

## License

This project is licensed under the [MIT License](LICENSE).
