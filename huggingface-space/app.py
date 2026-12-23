import random

import gradio as gr
import spaces
import torch
from diffusers import AutoPipelineForText2Image

MODEL_ID = "stabilityai/sd-turbo"

# ZeroGPU requires the pipeline to be initialized at module scope.
pipe = AutoPipelineForText2Image.from_pretrained(
    MODEL_ID,
    torch_dtype=torch.float16,
    variant="fp16",
)
pipe.to("cuda")


@spaces.GPU(duration=60)
def generate_image(prompt: str, seed: float):
    prompt = (prompt or "").strip()
    if not prompt:
        raise gr.Error("Please enter a description for your image.")
    if len(prompt) > 900:
        raise gr.Error("Please keep the prompt under 900 characters.")

    seed_value = int(seed) if seed is not None and int(seed) >= 0 else random.randint(0, 2**31 - 1)
    generator = torch.Generator(device="cuda").manual_seed(seed_value)

    result = pipe(
        prompt=prompt,
        width=512,
        height=512,
        num_inference_steps=2,
        guidance_scale=0.0,
        generator=generator,
    )
    return result.images[0]


demo = gr.Interface(
    fn=generate_image,
    inputs=[
        gr.Textbox(
            label="Image prompt",
            placeholder="A cinematic portrait of a traveller standing under a dramatic sunrise...",
            lines=4,
            max_lines=6,
        ),
        gr.Number(label="Seed (-1 for random)", value=-1, precision=0),
    ],
    outputs=gr.Image(label="Generated image", type="pil"),
    title="KENNETH AI STUDIO — Image Lab",
    description=(
        "Free experimental text-to-image demo. Uses SD-Turbo at 512×512 with "
        "two inference steps. ZeroGPU quota and queue limits apply."
    ),
    api_name="generate",
    allow_flagging="never",
)

if __name__ == "__main__":
    demo.launch()
