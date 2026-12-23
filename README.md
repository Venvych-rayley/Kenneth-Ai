# KENNETH AI STUDIO

**AI Cinematic Story Generator** — a modular workspace for developing stories, characters, scenes and audiovisual productions.

## Current direction

The project is moving from a single-file HTML prototype to a maintainable application architecture. The modern frontend lives in `studio-app/` and uses:

- **React** for the interactive user interface.
- **TypeScript** for typed application logic and domain models.
- **Vite** for development and production builds.
- **CSS** for responsive styling.

The earlier root-level `index.html` is retained as a legacy prototype during the transition. New frontend development should happen in `studio-app/`.

## Run the modern frontend

```bash
cd studio-app
npm install
npm run dev
```

Check types and create a production build:

```bash
npm run typecheck
npm run build
```

## Current frontend capabilities

- Project creation with genre, format and synopsis.
- Character Studio with role, age, physical appearance, wardrobe, personality, voice, motivation and backstory.
- Project-specific character lists.
- Local browser persistence.
- Responsive interface for desktop and mobile.
- Rule-based Story Builder with editable narrative outline and text export.
- Storyboard Studio with scene, location, action, character, dialogue and camera notes.
- Visual Character Engine that builds reusable character-reference prompts.
- Scene-to-Image Engine that combines storyboard scenes with character and visual-reference details to prepare cinematic image prompts.
- Local text export and clipboard actions for creative prompts.
- JSON backup and restore for projects and characters, with validated import, merge or replace options.

The modern creative workspace is a functional local-first prototype. Story outlines, storyboard scenes and visual prompts are prepared in the browser; this does not yet generate image, voice or video media. It is not yet a cloud-synced product. Data is stored in local browser storage and does not automatically transfer between devices.

## Planned system architecture

| Layer | Technology | Responsibility |
|---|---|---|
| Frontend | React + TypeScript + Vite | Creative workspace and user interactions |
| Styling | CSS | Responsive visual system |
| API | TypeScript + Cloudflare Workers | Authentication, project API and job orchestration |
| Database | SQL / Cloudflare D1 | Users, projects, characters, scenes and job metadata |
| Media worker | Python | Model inference and media processing |
| Image/video workflows | ComfyUI or compatible open-source runtimes | Scene-level image and video generation |
| Editing/rendering | FFmpeg | Assemble clips, audio, subtitles and final exports |
| Object storage | R2 or S3-compatible storage | Reference assets and rendered outputs |

The frontend must never contain private provider credentials. Heavy video inference should run on a suitable GPU worker, not inside a browser or a lightweight Cloudflare Worker.

## Roadmap

### Foundation
- [x] Preserve the existing prototype while introducing a separate modern app.
- [x] React + TypeScript + Vite project scaffold.
- [x] Character Studio first implementation.
- [x] Build and type-check workflows.
- [ ] Add automated component and data-model tests.
- [x] Add JSON export/import and backup tools for projects and characters.

### Creative production
- [x] Rule-based story outline builder and structured scene breakdown.
- [x] Storyboard scenes with camera directions and continuity notes.
- [x] Scene-to-image prompt preparation using character reference profiles.
- [ ] Character reference image generation and image-based visual consistency workflow.
- [x] Text-based storyboard workspace.
- [ ] Visual asset library with image uploads and previews.

### AI and media pipeline
- [ ] Provider adapters for open-source image models.
- [ ] Video generation in short scene-level clips.
- [ ] Voice synthesis and subtitle pipeline.
- [ ] FFmpeg assembly and export presets.
- [ ] Render queue with progress and error reporting.

### Accounts and cloud
- [ ] Secure authentication and project API.
- [ ] Database-backed project persistence.
- [ ] Private asset storage and access controls.
- [ ] Optional integrations for publishing.

## Cost, compute and licensing

No paid API is required by the current frontend. Open-source software does not mean unlimited free GPU compute. Video generation requires compatible model weights and substantial compute resources, often a GPU. Hosting, storage, bandwidth and model execution may have quotas or costs.

Any future paid service must remain optional and be clearly disclosed before use. Check licences for model code, weights, datasets, voices, music and generated assets before enabling commercial workflows.

## Legacy code and security

This repository contains legacy revChatGPT code. It is retained for now and is not used by the new studio. Never commit access tokens, passwords, private keys or provider credentials. Keep secrets on the server or in a secret manager.

## Project principles

- Build incrementally and preserve existing work.
- Use the right language for each responsibility; avoid unnecessary complexity.
- Prefer open-source and self-hostable components.
- Never claim an AI image, voice or video was generated when no engine is connected.
- Keep user projects private by default.
