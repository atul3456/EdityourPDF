import io
import os
import cv2
import numpy as np
import torch
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from PIL import Image
from basicsr.archs.rrdbnet_arch import RRDBNet
from realesrgan import RealESRGANer
from gfpgan import GFPGANer

app = FastAPI(title="EdityourPDF AI Enhancer API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

DEVICE = "cuda" if torch.cuda.is_available() else "cpu"
USE_HALF = DEVICE == "cuda"

WEIGHT_DIR = "/app/weights"
REALESRGAN_PATH = os.path.join(WEIGHT_DIR, "RealESRGAN_x4plus.pth")
GFPGAN_PATH = os.path.join(WEIGHT_DIR, "GFPGANv1.4.pth")

_upsampler = None
_face_enhancer = None


def get_models():
    global _upsampler, _face_enhancer
    if _upsampler is None:
        model = RRDBNet(
            num_in_ch=3, num_out_ch=3, num_feat=64,
            num_block=23, num_grow_ch=32, scale=4
        )
        _upsampler = RealESRGANer(
            scale=4,
            model_path=REALESRGAN_PATH,
            model=model,
            tile=400,
            tile_pad=10,
            pre_pad=0,
            half=USE_HALF,
            device=DEVICE,
        )
    if _face_enhancer is None:
        _face_enhancer = GFPGANer(
            model_path=GFPGAN_PATH,
            upscale=2,
            arch="clean",
            channel_multiplier=2,
            bg_upsampler=_upsampler,
            device=DEVICE,
        )
    return _upsampler, _face_enhancer


@app.get("/")
def health():
    return {
        "status": "ok",
        "device": DEVICE,
        "models": ["Real-ESRGAN x4plus", "GFPGAN v1.4"],
    }


@app.post("/enhance")
async def enhance_image(
    file: UploadFile = File(...),
    scale: int = Form(2),
    face_enhance: bool = Form(True),
):
    if scale not in (2, 4):
        scale = 2

    raw = await file.read()
    if len(raw) > 15 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Image too large (max 15 MB).")

    try:
        pil_img = Image.open(io.BytesIO(raw)).convert("RGB")
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid image file.")

    # Convert RGB -> BGR for OpenCV/Real-ESRGAN
    img_bgr = cv2.cvtColor(np.array(pil_img), cv2.COLOR_RGB2BGR)

    # Cap huge inputs safely on CPU so request doesn't time out
    max_input = 1600 if DEVICE == "cuda" else 1024
    h, w = img_bgr.shape[:2]
    if max(h, w) > max_input:
        ratio = max_input / max(h, w)
        img_bgr = cv2.resize(img_bgr, (int(w * ratio), int(h * ratio)), interpolation=cv2.INTER_AREA)

    upsampler, face_enhancer = get_models()

    try:
        if face_enhance:
            face_enhancer.upscale = scale
            _, _, output_bgr = face_enhancer.enhance(
                img_bgr,
                has_aligned=False,
                only_center_face=False,
                paste_back=True,
            )
        else:
            output_bgr, _ = upsampler.enhance(img_bgr, outscale=scale)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"AI enhancement failed: {exc}")

    # Convert BGR -> PNG bytes in memory (never saved to disk!)
    out_rgb = cv2.cvtColor(output_bgr, cv2.COLOR_BGR2RGB)
    buf = io.BytesIO()
    Image.fromarray(out_rgb).save(buf, format="PNG", optimize=True)
    buf.seek(0)

    return StreamingResponse(
        buf,
        media_type="image/png",
        headers={"Content-Disposition": 'inline; filename="ai_enhanced.png"'},
    )
