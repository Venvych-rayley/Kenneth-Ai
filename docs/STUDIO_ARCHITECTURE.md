# KENNETH AI STUDIO — technical architecture

## Architecture principles

The studio is a modular creative application. Each technology has a defined responsibility; do not add languages or services without a concrete need. Keep media inference separate from the user-facing application.

## Frontend application

Location: `studio-app/`

- **React**: reusable interface components and interactive studio screens.
- **TypeScript**: typed project, character, scene, asset and render-job models.
- **Vite**: local development server and production bundler.
- **CSS**: responsive design system.

New frontend work belongs in `studio-app/`. The root `index.html` remains as a legacy prototype until the modern app has been fully validated and deployed.

## Backend and data services

- **TypeScript + Cloudflare Workers**: lightweight HTTP API, authentication integration, validation, project orchestration and render-job dispatch.
- **SQL + Cloudflare D1**: users, projects, characters, scenes, shots, dialogue, asset metadata and render-job state.
- **R2 or S3-compatible object storage**: private reference files and rendered outputs, subject to storage and bandwidth quotas.

Workers should coordinate work and enforce access control. They are not the place to run heavyweight image or video inference.

## Media execution

- **Python**: model adapters, inference orchestration, preprocessing and postprocessing.
- **ComfyUI or another compatible open-source runtime**: visual/model workflows for image and video generation where model support and licences permit.
- **FFmpeg**: assemble scene clips, voice tracks, music, subtitles, transitions and export formats.

Long films should be generated as short scene-level clips. Character reference images, wardrobe, locations, lighting and shot continuity should be tracked between scenes. Every model adapter must declare supported duration, resolution, VRAM requirements, licence and commercial-use restrictions.

## Current implementation

The React + TypeScript frontend currently provides:
- Project creation and selection.
- Character profiles with identity, role, age, appearance, wardrobe, personality, voice, motivation and backstory.
- Browser-local persistence.

The current browser storage is only a prototype persistence layer. It is not a secure backup, cloud database or multi-device sync system. The old HTML prototype is retained at the repository root during the migration.

## Data model direction

- `users`: account identity and preferences.
- `projects`: title, format, genre, synopsis, target duration and timestamps.
- `characters`: project, name, role, appearance, wardrobe, personality, voice, motivation and backstory.
- `scenes`: project, order, location, action, mood and duration target.
- `shots`: scene, framing, camera movement, prompt and continuity notes.
- `dialogues`: scene, character, language, text and delivery direction.
- `assets`: owner, project, type, storage key, licence and metadata.
- `render_jobs`: provider, model, status, progress, error and output asset.

## Quality and deployment

- Run `npm run typecheck` and `npm run build` in `studio-app/` before frontend deployment.
- Pull requests run a dedicated frontend type-check/build workflow.
- GitHub Pages production deployment builds `studio-app/` and publishes its `dist/` output from the default branch.
- Add component tests, data validation tests and accessibility checks as the application grows.

## Security and privacy

- Never put provider API keys or private credentials in frontend code.
- Validate file types, file sizes and ownership on upload.
- Enforce per-user access checks for every project and asset.
- Keep assets private by default.
- Provide export and deletion paths before introducing accounts.
- Require explicit confirmation for external publishing actions.

## Cost and licensing

The current frontend has no paid API dependency. Future hosting, GPU time, storage and bandwidth may have costs. Do not create paid resources or enable paid providers without explicit approval. Verify licences for code, model weights, datasets, voices, music and generated assets before enabling commercial use.
