# Hugging Face ZeroGPU — free image-generation test

This is an optional, separate test engine for KENNETH AI STUDIO. It does not replace the ComfyUI Worker and is not connected to the studio frontend yet.

## What it provides

- A Gradio text-to-image demo in `huggingface-space/`.
- The public `stabilityai/sd-turbo` model.
- 512×512 output with two inference steps.
- A Gradio API endpoint named `/generate`.

SD-Turbo is designed for very short inference (1–4 steps), but image quality and prompt accuracy are lower than larger models. Faces and legible text can be unreliable. Check the model card and license before any commercial use:
https://huggingface.co/stabilityai/sd-turbo

## Create the Space from Android

1. Sign in to https://huggingface.co/.
2. Open https://huggingface.co/new-space.
3. Name the Space, for example `kenneth-ai-image-lab`.
4. Choose **Gradio** as the SDK.
5. Choose **ZeroGPU** as the hardware, if that option is available to your account.
6. Create the Space.
7. Open the repository folder `huggingface-space/` in this GitHub project.
8. Upload its three files to the **root** of your new Hugging Face Space:
   - `app.py`
   - `requirements.txt`
   - `README.md`
9. Wait for the Space to build and download the model. The first startup can take longer than later requests.
10. Open the running Space and test a short English prompt.

Free personal accounts can host up to two ZeroGPU Spaces only when the account meets Hugging Face's eligibility conditions (including verified email and account age). ZeroGPU is quota-limited; the current documented free-account allowance is 5 GPU minutes per daily quota window. It is not unlimited free GPU hosting.

Official references:
- ZeroGPU setup and limits: https://huggingface.co/docs/hub/spaces-zerogpu
- Calling a Space as an API: https://huggingface.co/docs/hub/spaces-api-endpoints

## API access

In the Space, use **Use via API** to inspect the live endpoint schema. The app declares the endpoint as `/generate`, with a prompt and seed input. Gradio exposes a queued HTTP API; the exact request schema should be taken from that Space's API page rather than guessed.

## Security and current integration status

- Do not commit Hugging Face access tokens.
- Do not put a private token in browser JavaScript.
- This is currently a standalone test Space. The Cloudflare Worker still expects a ComfyUI-compatible host. A separate secure server-side Gradio provider adapter must be implemented and configured before the Studio's Scene-to-Image screen can use this Space directly.
- No Worker deployment, production deployment, or pull-request merge is performed by this setup.
