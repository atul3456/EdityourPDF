import os
import sys
import urllib.request
import cv2
import numpy as np
import torch
import torchvision.transforms.functional as _tv_func
import gradio as gr
from PIL import Image

# Fix basicsr 1.4.2 incompatibility with torchvision >= 0.17
# (functional_tensor was renamed to functional)
sys.modules.setdefault("torchvision.transforms.functional_tensor", _tv_func)

# Optional ZeroGPU support (pre-installed on HF ZeroGPU Spaces)
try:
    import spaces
    gpu_decorator = spaces.GPU(duration=120)
except Exception:
    def gpu_decorator(fn):
        return fn

from basicsr.archs.rrdbnet_arch import RRDBNet
from realesrgan import RealESRGANer
from gfpgan import GFPGANer

WEIGHT_DIR = os.path.join(os.path.dirname(__file__), "weights")
os.makedirs(WEIGHT_DIR, exist_ok=True)
REALESRGAN_PATH = os.path.join(WEIGHT_DIR, "RealESRGAN_x4plus.pth")
GFPGAN_PATH = os.path.join(WEIGHT_DIR, "GFPGANv1.4.pth")


def ensure_weights():
    if not os.path.exists(REALESRGAN_PATH):
        urllib.request.urlretrieve(
            "https://github.com/xinntao/Real-ESRGAN/releases/download/v0.1.0/RealESRGAN_x4plus.pth",
            REALESRGAN_PATH,
        )
    if not os.path.exists(GFPGAN_PATH):
        urllib.request.urlretrieve(
            "https://github.com/TencentARC/GFPGAN/releases/download/v1.3.4/GFPGANv1.4.pth",
            GFPGAN_PATH,
        )


_upsampler = None
_face_enhancer = None
_loaded_device = None


def get_models():
    global _upsampler, _face_enhancer, _loaded_device
    device = "cuda" if torch.cuda.is_available() else "cpu"
    use_half = device == "cuda"
    ensure_weights()
    if _upsampler is None or _loaded_device != device:
        model = RRDBNet(
            num_in_ch=3, num_out_ch=3, num_feat=64,
            num_block=23, num_grow_ch=32, scale=4,
        )
        _upsampler = RealESRGANer(
            scale=4,
            model_path=REALESRGAN_PATH,
            model=model,
            tile=400,
            tile_pad=10,
            pre_pad=0,
            half=use_half,
            device=device,
        )
        _face_enhancer = GFPGANer(
            model_path=GFPGAN_PATH,
            upscale=2,
            arch="clean",
            channel_multiplier=2,
            bg_upsampler=_upsampler,
            device=device,
        )
        _loaded_device = device
    return _upsampler, _face_enhancer, device


@gpu_decorator
def enhance(image: Image.Image, scale: int = 2, face_enhance: bool = True) -> Image.Image:
    if image is None:
        raise gr.Error("Please upload an image.")
    scale = int(scale) if int(scale) in (2, 4) else 2
    img_bgr = cv2.cvtColor(np.array(image.convert("RGB")), cv2.COLOR_RGB2BGR)

    upsampler, face_enhancer, device = get_models()

    # Safe input cap so processing stays fast & never times out
    max_input = 1600 if device == "cuda" else 1024
    h, w = img_bgr.shape[:2]
    if max(h, w) > max_input:
        ratio = max_input / max(h, w)
        img_bgr = cv2.resize(img_bgr, (int(w * ratio), int(h * ratio)), interpolation=cv2.INTER_AREA)

    if face_enhance:
        face_enhancer.upscale = scale
        _, _, output_bgr = face_enhancer.enhance(
            img_bgr, has_aligned=False, only_center_face=False, paste_back=True
        )
    else:
        output_bgr, _ = upsampler.enhance(img_bgr, outscale=scale)

    return Image.fromarray(cv2.cvtColor(output_bgr, cv2.COLOR_BGR2RGB))


_rembg_session = None


def get_rembg_session():
    global _rembg_session
    if _rembg_session is None:
        from rembg import new_session
        _rembg_session = new_session("u2net")
    return _rembg_session


@gpu_decorator
def remove_bg(image: Image.Image) -> Image.Image:
    if image is None:
        raise gr.Error("Please upload an image.")
    from rembg import remove
    rgba = image.convert("RGBA")
    # Cap huge inputs to 1600px so cutout stays fast & crisp
    max_side = 1600
    w, h = rgba.size
    if max(w, h) > max_side:
        ratio = max_side / max(w, h)
        rgba = rgba.resize((int(w * ratio), int(h * ratio)), Image.LANCZOS)
    session = get_rembg_session()
    return remove(rgba, session=session)


with gr.Blocks(title="EdityourPDF — AI Enhancer & BG Remover") as demo:
    gr.Markdown("# EdityourPDF — Real-ESRGAN + GFPGAN & AI BG Remover\n100% free GPU-powered photo enhancement & studio-grade background removal.")
    with gr.Tab("AI Enhance & Restore"):
        with gr.Row():
            enh_in = gr.Image(type="pil", label="Upload Photo")
            enh_out = gr.Image(type="pil", label="Enhanced Result")
        with gr.Row():
            enh_scale = gr.Dropdown(choices=[2, 4], value=2, label="Upscale Factor")
            enh_face = gr.Checkbox(value=True, label="Restore Face, Hair & Skin Texture (GFPGAN)")
        enh_btn = gr.Button("Enhance & Upscale", variant="primary")
        enh_btn.click(fn=enhance, inputs=[enh_in, enh_scale, enh_face], outputs=enh_out, api_name="enhance")
    with gr.Tab("AI Background Remover"):
        with gr.Row():
            bg_in = gr.Image(type="pil", label="Upload Photo")
            bg_out = gr.Image(type="pil", image_mode="RGBA", label="Transparent Cutout")
        bg_btn = gr.Button("Remove Background", variant="primary")
        bg_btn.click(fn=remove_bg, inputs=[bg_in], outputs=bg_out, api_name="remove_bg")

if __name__ == "__main__":
    demo.launch()
