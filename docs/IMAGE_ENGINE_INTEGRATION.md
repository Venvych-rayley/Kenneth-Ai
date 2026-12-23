# Image engine integration contract

## Current status

The React application currently creates text prompts only. The typed client in
`studio-app/src/lib/engines/` defines the frontend contract for a future image
generation service; it is **not connected to a running server yet**.

The selected first adapter is ComfyUI because it is open source and exposes
HTTP and WebSocket routes. This does not make compute free: a machine with a
compatible GPU, or a separately available hosted runtime, is still required.

## Architecture

```text
React / TypeScript
       |
       | authenticated Studio API
       v
Cloudflare Worker (auth, validation, rate limits)
       |
       | private server-to-server request
       v
ComfyUI adapter ----> ComfyUI runtime ----> image output
       |
       v
Object storage (later: R2 or S3-compatible)
```

The browser must never receive ComfyUI credentials, private workflow files,
model paths, or storage secrets. Do not expose an unauthenticated ComfyUI
instance to the public internet.

## Frontend API contract

Base path: `/api/studio/v1`

- `GET /engines/image/capabilities`
  - Returns provider, connection state, available models and supported limits.
- `POST /images/jobs`
  - Accepts an `ImageGenerationRequest`; validates project/scene ownership,
    prompt length, dimensions, reference assets and user quota.
  - Returns an `ImageGenerationJob` with a server-generated job ID.
- `GET /images/jobs/:jobId`
  - Returns queued/running/succeeded/failed/cancelled status and output assets.
- `POST /images/jobs/:jobId/cancel`
  - Requests cancellation when supported by the runtime.

The TypeScript request and response types live in
`studio-app/src/lib/engines/types.ts`. The HTTP client lives in
`studio-app/src/lib/engines/image-engine-client.ts`.

## ComfyUI adapter responsibilities

The server-side adapter, not the browser, will:

1. Load a reviewed API-format workflow from server-controlled storage.
2. Verify that the requested checkpoint and nodes are installed.
3. Inject the validated positive/negative prompt, dimensions, seed and
   approved reference-image inputs into known workflow nodes.
4. Submit the workflow to ComfyUI using `POST /prompt`.
5. Track completion using `/ws` and/or `GET /history/{prompt_id}`.
6. Retrieve generated files through `GET /view`, then store them in managed
   object storage and return application asset IDs/URLs.
7. Enforce timeouts, per-user quotas, file-size limits and safe error messages.

Official ComfyUI routes and workflow examples:
- https://github.com/Comfy-Org/docs/blob/main/development/comfyui-server/comms_routes.mdx
- https://github.com/Comfy-Org/ComfyUI/blob/master/script_examples/websockets_api_example.py

## Before enabling generation

- Choose and test a specific model and license.
- Install and pin the exact ComfyUI workflow and required custom nodes.
- Add authentication and authorization to the Worker.
- Keep provider URLs and secrets in server-side environment secrets.
- Add queue limits, cancellation, retry policy and output retention rules.
- Test prompt injection into the intended workflow nodes.
- Add user-visible consent and clear notices about compute/storage costs.

## Free-tier reality

The software stack can be open source and the frontend can be hosted at no
cost within service limits. Image generation still consumes GPU resources.
No unlimited free GPU or always-on generation service is promised by this
project. The first integration should support a user-controlled ComfyUI
instance, which avoids requiring a paid inference API.
