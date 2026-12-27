# iQOO v3LARA

This interactive prototype shows how a person could start a task on a PC and approve it on a phone. Both views share a single React session inside the browser. The demo uses scripted responses, so a presentation can run without a model account or a paired handset.

## Run the demo

Use Node.js 24 and pnpm 11 from the workspace root.

```bash
pnpm --filter @workspace/lara-prototype... install --frozen-lockfile --ignore-scripts
PORT=5173 BASE_PATH=/ pnpm --filter @workspace/lara-prototype run dev
```

Open http://localhost:5173 and follow the tour. Try a workflow requiring approval and watch the phone and desktop views update together. Camera and microphone access depend on browser permissions.

## Source and checks

The session logic and views live in [App.tsx](artifacts/lara-prototype/src/App.tsx). The logo lives under `attached_assets/`. The browser demo runs independently of the API server and database packages.

```bash
pnpm --filter @workspace/lara-prototype run typecheck
PORT=5173 BASE_PATH=/ pnpm --filter @workspace/lara-prototype run build
```

The static output goes to `artifacts/lara-prototype/dist/public/`. Set `BASE_PATH` to the intended deployment path when building for a subdirectory.

[Project state and verification results](PROJECT_STATE.md)
