---
title: EdityourPDF AI Enhancer
emoji: ✨
colorFrom: purple
colorTo: blue
sdk: docker
app_port: 7860
---

# EdityourPDF — Real-ESRGAN + GFPGAN Backend

Free Docker backend for **Hugging Face Spaces** providing real AI **super-resolution (Real-ESRGAN x4plus)** + **face, hair & skin restoration (GFPGAN v1.4)**.

## Deploy in 5 Steps (100% Free)
1. Create a new Space on https://huggingface.co/new-space
2. Choose **SDK: Docker** → **Blank** → Hardware: **CPU basic (Free)** (or **ZeroGPU / T4** if available).
3. Upload all 4 files from this folder (`README.md`, `Dockerfile`, `requirements.txt`, `app.py`).
4. Wait ~3–5 minutes for the Docker build to turn **Running**.
5. Copy your Space URL (`https://YOUR-USER-YOUR-SPACE.hf.space`) and paste it into `glassy-tools/js/config.js` as `AI_ENHANCE_API_URL`.

## Endpoints
- `GET /` — Health check
- `POST /enhance` — Multipart form (`file`, `scale=2|4`, `face_enhance=true|false`) → returns enhanced PNG image
