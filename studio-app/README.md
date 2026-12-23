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
