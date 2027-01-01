FROM python:3.10-slim

WORKDIR /app

# System libraries required by OpenCV & Pillow
RUN apt-get update && apt-get install -y --no-install-recommends \
    libgl1 \
    libglib2.0-0 \
    wget \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r requirements.txt

# Patch torchvision >=0.17 compatibility issue inside basicsr
RUN python -c "import pathlib, basicsr; p = pathlib.Path(basicsr.__file__).parent / 'data' / 'degradations.py'; txt = p.read_text(); p.write_text(txt.replace('from torchvision.transforms.functional_tensors import rgb_to_grayscale', 'from torchvision.transforms.functional import rgb_to_grayscale'))" || true

# Pre-download weights so first user request is fast
RUN mkdir -p /app/weights && \
    wget -q -O /app/weights/RealESRGAN_x4plus.pth \
      https://github.com/xinntao/Real-ESRGAN/releases/download/v0.1.0/RealESRGAN_x4plus.pth && \
    wget -q -O /app/weights/GFPGANv1.4.pth \
      https://github.com/TencentARC/GFPGAN/releases/download/v1.3.4/GFPGANv1.4.pth

COPY app.py .

ENV PYTHONUNBUFFERED=1
EXPOSE 7860

CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "7860"]
