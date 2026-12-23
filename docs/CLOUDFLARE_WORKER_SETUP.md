# KENNETH AI STUDIO — Cloudflare Worker setup

This Worker is a server-side adapter between the Studio frontend and a private
ComfyUI instance. It is source code only until it is deployed and configured.

## Required configuration

Deploy the Worker from the `worker/` directory, then configure:

- `COMFYUI_BASE_URL`: private/reachable ComfyUI origin, for example
  `http://127.0.0.1:8188` only when the Worker can actually reach that host.
- `COMFYUI_WORKFLOW_JSON`: an API-format ComfyUI workflow JSON. It must contain
  the configured positive text node and latent image node.
- Authentication: either `STUDIO_API_TOKEN` for controlled server-side
  clients, or Cloudflare Access with `CF_ACCESS_TEAM_DOMAIN` and
  `CF_ACCESS_AUD`. Do not publish the token in frontend code.
- Optional `COMFYUI_API_KEY`: sent as a Bearer credential to a protected
  ComfyUI reverse proxy, if one is configured.
- Optional node IDs: positive prompt (default 6), negative prompt (7), latent
  dimensions (5), sampler seed (3).

Use Wrangler secrets for credentials, not committed files:

```bash
cd worker
npm install
npx wrangler secret put COMFYUI_BASE_URL
npx wrangler secret put COMFYUI_WORKFLOW_JSON
npx wrangler secret put STUDIO_API_TOKEN
npx wrangler deploy
```

If Cloudflare Access is used instead of the bearer token, configure the Access
application/policy and set the team domain and application audience as Worker
variables. The Worker validates the Access JWT signature, issuer, audience and
expiry using the Access JWKS endpoint.

## API routes

Base: `/api/studio/v1`

- `GET /health` — public, non-sensitive service status.
- `GET /engines/image/capabilities` — authenticated ComfyUI availability.
- `POST /images/jobs` — validates input, injects prompt/dimensions/seed into
  the configured workflow, and submits it to ComfyUI `POST /prompt`.
- `GET /images/jobs/:promptId` — checks ComfyUI `GET /history/:promptId`.
- `GET /images/jobs/:promptId/outputs/:nodeId/:index` — streams an output image
  through the authenticated Worker rather than exposing ComfyUI publicly.
- `POST /images/jobs/:promptId/cancel` — removes a pending job only. A running
  ComfyUI job is not interrupted because `/interrupt` is global and could stop
  another user's generation.

## Security and operational notes

- Put ComfyUI behind a private network or authenticated reverse proxy. Never
  expose an unauthenticated ComfyUI server to the public internet.
- Configure Cloudflare Access before connecting an ordinary browser frontend.
  A static bearer token must not be embedded in React/Vite client bundles.
- The current Worker does not yet implement user accounts, per-user quotas,
  durable job history, reference-image uploads, or object-storage retention.
- Output image dimensions are currently returned as zero because ComfyUI's
  history metadata does not guarantee width/height in a stable common shape.
- The workflow node IDs and input fields must match the actual workflow.
- GPU execution is not provided by Cloudflare Workers. A reachable GPU host or
  hosted ComfyUI runtime is still required; this does not create unlimited free
  image generation.

## Local test

Use a reachable ComfyUI host and configure local variables in an untracked
`.dev.vars` file. Never commit `.dev.vars`. Start with:

```bash
npx wrangler dev
```

Test `GET /api/studio/v1/health` first, then authenticate and test capabilities
and a small image job. The Worker should return a clear 503 until all engine
configuration is present.


Starter workflow: `worker/workflows/basic-txt2img-api.json`. Replace its placeholder checkpoint name with a model actually installed in your ComfyUI instance before using it.
