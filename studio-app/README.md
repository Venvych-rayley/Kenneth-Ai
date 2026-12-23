# KENNETH AI STUDIO — application frontend

This folder contains the modern application foundation.

## Stack
- React for the component-based interface.
- TypeScript for typed domain models and application logic.
- Vite for development and production builds.
- CSS for responsive visual design.

## Run locally
```bash
cd studio-app
npm install
npm run dev
```

## Validate and build
```bash
npm run typecheck
npm run build
```

The current Character Studio and project workspace use browser local storage. They are a frontend prototype, not a secure multi-user cloud product. The API, database, media workers and model runtimes will be developed as separate services. The typed image-engine client contract is in `src/lib/engines/`; see `../docs/IMAGE_ENGINE_INTEGRATION.md` for the ComfyUI adapter plan. Image generation is not connected yet.

No paid API is required by this frontend.


## Image generation backend

The Scene-to-Image screen can submit and poll image-generation jobs through the
authenticated Cloudflare Worker API. The Worker source is in `../worker/`.

Before generation works, deploy and secure the Worker, configure a ComfyUI API
workflow and connect a reachable ComfyUI host. See
`../docs/CLOUDFLARE_WORKER_SETUP.md`. The browser never receives ComfyUI
credentials. A GPU host is still required; this project does not provide free
unlimited GPU compute.

The API base can be overridden with `VITE_STUDIO_API_BASE` (see
`.env.example`). Prefer a same-origin Worker route protected by Cloudflare
Access so browser requests and generated-image URLs share the authenticated
site origin.
