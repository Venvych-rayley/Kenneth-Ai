import gradio as gr
import spaces
import torch
from diffusers import AutoPipelineForText2Image

APP_NAME = "KENNETH AI STUDIO"
MODEL_ID = "segmind/tiny-sd"
_pipe = None

STYLE_SUFFIX = {
    "Realistic": "photorealistic, natural lighting, detailed textures",
    "Anime": "anime illustration, expressive character, detailed background",
    "Fantasy": "epic fantasy artwork, magical atmosphere, cinematic lighting",
    "Cartoon": "polished 3D cartoon illustration, playful colors",
    "Artistic": "fine art composition, expressive brushwork, creative color palette",
    "Cinematic": "cinematic composition, dramatic lighting, film color grading, depth of field",
}

def get_pipeline():
    global _pipe
    if _pipe is None:
        dtype = torch.float16 if torch.cuda.is_available() else torch.float32
        _pipe = AutoPipelineForText2Image.from_pretrained(
            MODEL_ID,
            torch_dtype=dtype,
            use_safetensors=True,
        )
    return _pipe

def improve_prompt(prompt, style):
    if not prompt or not prompt.strip():
        raise gr.Error("Please enter an image description first.")
    return f"{prompt.strip()}, {STYLE_SUFFIX.get(style, STYLE_SUFFIX['Cinematic'])}"

@spaces.GPU(duration=120)
def generate_image(prompt, style, negative_prompt, steps, seed):
    if not prompt or not prompt.strip():
        raise gr.Error("Describe the image you want to create.")
    if not torch.cuda.is_available():
        raise gr.Error("A ZeroGPU execution slot is required. Please try again in a moment.")
    try:
        pipe = get_pipeline()
        pipe.to("cuda")
        generator = torch.Generator(device="cuda").manual_seed(int(seed)) if int(seed) >= 0 else None
        result = pipe(
            prompt=improve_prompt(prompt, style),
            negative_prompt=negative_prompt or None,
            num_inference_steps=int(steps),
            guidance_scale=7.5,
            width=512,
            height=512,
            generator=generator,
        ).images[0]
        pipe.to("cpu")
        torch.cuda.empty_cache()
        return result
    except gr.Error:
        raise
    except Exception as error:
        if _pipe is not None:
            try:
                _pipe.to("cpu")
            except Exception:
                pass
        torch.cuda.empty_cache()
        raise gr.Error("Local model generation failed: " + str(error)[:300])

CSS = """
.gradio-container {max-width:1200px!important;background:#f4f8ff!important}
#hero {background:linear-gradient(110deg,#1264e8,#1748c9 65%,#8b39ef);color:white;border-radius:22px;padding:24px}
#hero h1 {margin:0 0 8px;font-size:30px}
#hero p {margin:0;color:#e8f1ff}
"""

with gr.Blocks(theme=gr.themes.Soft(), css=CSS, title=APP_NAME) as demo:
    gr.HTML("<div id='hero'><h1>👑 KENNETH AI STUDIO</h1><p>Independent image generation · Open model · No paid inference API</p></div>")
    gr.Markdown("### Create an image")
    with gr.Row():
        with gr.Column():
            prompt = gr.Textbox(label="Image description", lines=4, placeholder="A majestic lion standing on a cliff at sunrise...")
            style = gr.Dropdown(list(STYLE_SUFFIX), value="Cinematic", label="Visual style")
            negative = gr.Textbox(label="Negative prompt (optional)", placeholder="blurry, distorted, low quality")
            with gr.Row():
                steps = gr.Slider(2, 8, value=4, step=1, label="Inference steps")
                seed = gr.Number(value=-1, precision=0, label="Seed (-1 = random)")
            improve = gr.Button("✨ Improve prompt")
            generate = gr.Button("✦ Generate image", variant="primary")
        with gr.Column():
            output = gr.Image(label="Your creation", type="pil")
    improve.click(improve_prompt, [prompt, style], prompt)
    generate.click(generate_image, [prompt, style, negative, steps, seed], output)
    gr.Markdown(
        "**Model:** segmind/tiny-sd. Model weights are downloaded from the public Hugging Face repository "
        "and run inside the Space GPU session. This version does not call the paid Inference API and does "
        "not require HF_TOKEN. Tiny-SD is a lightweight starter model; output quality is below large models."
    )

demo.queue().launch()
