# KENNETH AI — Free Neural Router

This Worker is an OpenAI-compatible gateway with automatic free-provider fallback.

## Providers and order
1. Cloudflare Workers AI (native `AI` binding; uses the account's shared daily Neurons allowance).
2. Google Gemini Developer API (only models/accounts with an active free tier).
3. Groq API (model- and organization-specific free limits).

The router moves to the next configured provider when the previous provider returns HTTP 429, 408, or 5xx, or fails to produce a usable response. Invalid requests and most 4xx errors do not trigger blind retries. No provider is unlimited; quotas, availability, data terms and free eligibility can change. Hugging Face Inference is intentionally not enabled by default because its free monthly credit is small and model/provider availability varies.

## Deploy
From this directory, install Wrangler and authenticate:
```sh
npm install --save-dev wrangler
npx wrangler login
npx wrangler deploy
```
Add secrets (never commit keys):
```sh
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put GROQ_API_KEY
# Optional: protect the public endpoint with a long random shared secret.
npx wrangler secret put ROUTER_SHARED_SECRET
```
Cloudflare AI is enabled by the `AI` binding in wrangler.toml. Gemini and Groq are optional: the router skips providers without secrets. To use a different free-eligible model, change the model vars after checking the provider console and current model availability.

## Frontend
Set `VITE_KENNETH_AI_ROUTER_URL` to the deployed Worker URL (for example `https://kenneth-ai-neural-router.<account>.workers.dev`) in the Vite build environment, then rebuild and redeploy GitHub Pages. If a shared secret is configured, also set `VITE_KENNETH_AI_ROUTER_TOKEN` for a private single-user deployment; do not use this approach for a public multi-user application because a browser token is visible to visitors. For public use, add proper user authentication and per-user rate limits before exposing the endpoint.

## Important
- A second Worker on the same Cloudflare account does not add another Workers AI daily quota.
- Separate providers have separate quotas; this is a fallback pool, not unlimited compute.
- Free-tier providers may review/use submitted content according to their terms. Do not send passwords, financial secrets, confidential files or sensitive personal data.
- The Worker health endpoint reports configured providers, not remaining quota. Provider dashboards remain authoritative.
