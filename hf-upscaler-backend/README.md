---
title: EdityourPDF AI Enhancer
emoji: ✨
colorFrom: purple
colorTo: blue
sdk: gradio
app_file: app.py
pinned: false
---

# EdityourPDF — Real-ESRGAN + GFPGAN (Free Gradio Space)

100% FREE **Gradio SDK** Hugging Face Space running **Real-ESRGAN x4plus** + **GFPGAN v1.4** for real AI face, hair, and skin texture restoration!

## Deploy in 4 Steps (₹0 — No Docker / No Card!)
1. Create a new Space on https://huggingface.co/new-space
2. Choose **SDK: Gradio** → **Blank** → Hardware: **CPU basic (Free)**.
3. Upload these 4 files from `hf-upscaler-backend/`:
   - `README.md`
   - `app.py`
   - `requirements.txt`
   - `packages.txt`
4. Wait ~3–5 minutes for status to turn **Running**, then copy your Space URL (`https://YOUR-USER-YOUR-SPACE.hf.space`) and paste it into `glassy-tools/js/config.js` as `AI_ENHANCE_API_URL`.
