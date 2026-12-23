# KENNETH AI STUDIO — Architecture notes

## Product boundary

The studio is split into two distinct layers:

1. Creator workspace — projects, screenplay, characters, scenes, dialogue, shot lists and asset references.
2. Media execution layer — image/video/voice models, rendering queue, storage and export.

The browser interface must never contain model-provider secrets or private credentials.

## Suggested future architecture

- Frontend: React + TypeScript + Vite when the static prototype outgrows a single HTML file; responsive PWA support.
- API: Cloudflare Workers for lightweight authentication, project APIs and job orchestration.
- Database: Cloudflare D1 or another compatible SQL database for users, projects, characters, scenes and job metadata.
- Object storage: R2 or another S3-compatible service for uploaded references and finished assets, subject to quotas and costs.
- Media worker: Python service running ComfyUI or another supported open-source inference runtime on a suitable GPU host.
- Rendering: FFmpeg for assembling short clips, voice tracks, music, captions and final exports.

Cloudflare Workers should orchestrate jobs, not run heavyweight video inference. GPU workloads need a separate execution environment.

## Core data entities

- users: account identity and settings.
- projects: title, format, genre, synopsis, target duration and timestamps.
- characters: project, name, role, traits, visual description and reference assets.
- scenes: project, order, location, action, mood and duration target.
- shots: scene, framing, camera movement, prompt and continuity notes.
- dialogues: scene, character, language, text and delivery direction.
- assets: owner, project, type, storage key, licence and metadata.
- render_jobs: provider, model, status, progress, error and output asset.

## Generation strategy

A long film should be assembled from short scene-level clips. The workflow should preserve character reference images, wardrobe, locations, lighting and shot continuity across scenes. Every model adapter must expose its requirements, supported resolutions, duration limits, licence and compute needs.

## Security and privacy

- Keep API keys on the server or secret manager only.
- Validate file types, sizes and ownership on upload.
- Use per-user access checks for every project and asset.
- Do not publish private user assets by default.
- Provide deletion/export paths before introducing accounts.
- Keep an audit trail for external publishing actions.

## Cost and licensing policy

The prototype is free to run as a static page. Future hosting, GPU time, storage and bandwidth can have costs. Do not enable a paid provider or create paid resources without explicit approval. Verify the licence of both source code and model weights, and the rights for training data, voices, music and output use before offering commercial workflows.
