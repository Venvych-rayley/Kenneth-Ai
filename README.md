# KENNETH AI STUDIO

**AI Cinematic Story Generator** — an evolving workspace for developing stories, characters, scenes and audiovisual productions.

KENNETH AI STUDIO aims to help independent creators prepare short films, episodic series and cinematic stories. The first milestone focuses on reliable pre-production tools; AI generation engines will be connected incrementally.

## Current prototype

The current web interface includes:
- Project creation with genre, format, target duration and synopsis.
- Character records for identity, role and personality traits.
- Scene/storyboard planning.
- Dialogue notes with language selection.
- A local project library and basic counters.
- Responsive layout for desktop and mobile browsers.

Data in this prototype is saved in the browser's local storage. It is not yet synced between devices and should not be considered cloud backup.

## Roadmap

### Milestone 1 — Creative workspace
- [x] Responsive studio interface
- [x] Project creation and local persistence
- [x] Character records
- [x] Scene planning
- [x] Dialogue notes

### Milestone 2 — Production foundation
- [ ] Move from local-only storage to a secure project API and database.
- [ ] Add project export/import and backups.
- [ ] Add structured screenplay and shot-list formats.
- [ ] Add automated tests and accessibility checks.

### Milestone 3 — Open-source media engines
- [ ] Provider interface for image generation.
- [ ] Provider interface for video generation (short clips per scene).
- [ ] Voice synthesis and subtitle pipeline.
- [ ] FFmpeg-based assembly and export.
- [ ] Character reference workflow for visual continuity.

### Milestone 4 — Production and publishing
- [ ] Render job queue and progress tracking.
- [ ] Project asset management and storage.
- [ ] Export presets for social platforms.
- [ ] Publishing integrations where APIs and permissions allow.

## Important technical limits

The current prototype is a pre-production workspace. It does not generate video, images or audio yet. Video generation requires compatible model weights and substantial compute resources, often a GPU. Open-source software does not automatically mean free unlimited compute or unrestricted commercial rights.

No paid API or subscription is required by the current prototype. Any future paid infrastructure or provider must remain optional and must be clearly disclosed before use. Model code, model weights, datasets, voices, music and generated assets must each be checked for their applicable licences and usage terms.

## Legacy code

This repository contains legacy revChatGPT code. It is retained for now and is not used by the new studio interface. Do not expose access tokens or credentials in frontend code, committed files or public issues.

## Development

The first interface is a static HTML application. Open index.html in a modern browser or serve the repository with a local static web server.

The current prototype requires no build step and no API key.

## Project principles

- Preserve existing work and make changes incrementally.
- Prefer open-source and self-hostable components.
- Never pretend a media generation completed when no generation engine is connected.
- Keep user projects private and avoid collecting unnecessary personal data.
- Explain compute requirements and licence limitations before enabling a model.
