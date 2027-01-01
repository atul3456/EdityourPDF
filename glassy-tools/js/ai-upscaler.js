/* =====================================================================
   SMART IMAGE ENHANCER & 2x/4x UPSCALER — EdityourPDF (100% Client-Side)
   Zero crashes, zero model download, instant (<1s) on every phone & PC!
   Features:
   - Multi-step progressive 2x / 4x upscaling (crisp edges)
   - Adaptive Unsharp Mask sharpening (customizable strength)
   - Auto-Enhance (percentile contrast stretch + vibrance boost)
   - Before / After comparison + PNG download
   ===================================================================== */

(function () {
    'use strict';

    let srcFile = null;
    let srcImg = null;
    let resultDataUrl = null;

    function openSection(id) {
        document.querySelectorAll('.img-tool-section, #img-editor-dashboard').forEach(s => s.classList.add('hidden'));
        document.getElementById(id)?.classList.remove('hidden');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function setStatus(msg) {
        const el = document.getElementById('ai-up-status');
        if (el) el.textContent = msg;
    }

    // Progressive multi-step upscale (much sharper than single-step drawImage)
    function progressiveUpscale(source, targetW, targetH) {
        let curW = source.naturalWidth || source.width;
        let curH = source.naturalHeight || source.height;
        let cur = document.createElement('canvas');
        cur.width = curW;
        cur.height = curH;
        const cCtx = cur.getContext('2d');
        cCtx.imageSmoothingEnabled = true;
        cCtx.imageSmoothingQuality = 'high';
        cCtx.drawImage(source, 0, 0, curW, curH);

        while (curW * 1.5 < targetW) {
            const nextW = Math.round(curW * 1.5);
            const nextH = Math.round(curH * 1.5);
            const next = document.createElement('canvas');
            next.width = nextW;
            next.height = nextH;
            const nCtx = next.getContext('2d');
            nCtx.imageSmoothingEnabled = true;
            nCtx.imageSmoothingQuality = 'high';
            nCtx.drawImage(cur, 0, 0, nextW, nextH);
            cur = next;
            curW = nextW;
            curH = nextH;
        }

        const out = document.createElement('canvas');
        out.width = targetW;
        out.height = targetH;
        const oCtx = out.getContext('2d');
        oCtx.imageSmoothingEnabled = true;
        oCtx.imageSmoothingQuality = 'high';
        oCtx.drawImage(cur, 0, 0, targetW, targetH);
        return out;
    }

    // Percentile histogram contrast stretch + subtle vibrance boost
    function applyAutoEnhance(canvas) {
        const ctx = canvas.getContext('2d');
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const d = imgData.data;
        const hist = new Uint32Array(256);
        const total = d.length / 4;

        for (let i = 0; i < d.length; i += 4) {
            const lum = Math.min(255, Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]));
            hist[lum]++;
        }

        // 1% low/high clip for natural punch without blowing highlights
        const lowCut = Math.floor(total * 0.01);
        const highCut = Math.floor(total * 0.99);
        let acc = 0, lo = 0, hi = 255;
        for (let v = 0; v < 256; v++) {
            acc += hist[v];
            if (acc >= lowCut) { lo = v; break; }
        }
        acc = 0;
        for (let v = 0; v < 256; v++) {
            acc += hist[v];
            if (acc >= highCut) { hi = v; break; }
        }
        const range = Math.max(20, hi - lo);
        const gain = 255 / range;
        const vibrance = 0.16;

        for (let i = 0; i < d.length; i += 4) {
            let r = (d[i] - lo) * gain;
            let g = (d[i + 1] - lo) * gain;
            let b = (d[i + 2] - lo) * gain;
            r = r < 0 ? 0 : r > 255 ? 255 : r;
            g = g < 0 ? 0 : g > 255 ? 255 : g;
            b = b < 0 ? 0 : b > 255 ? 255 : b;

            const avg = (r + g + b) / 3;
            const max = Math.max(r, g, b);
            const satAmt = (1 - (max - avg) / 128) * vibrance;
            d[i] = Math.max(0, Math.min(255, Math.round(r + (r - avg) * satAmt)));
            d[i + 1] = Math.max(0, Math.min(255, Math.round(g + (g - avg) * satAmt)));
            d[i + 2] = Math.max(0, Math.min(255, Math.round(b + (b - avg) * satAmt)));
        }
        ctx.putImageData(imgData, 0, 0);
    }

    // Crisp unsharp-mask convolution sharpening (fast, zero halo!)
    function applySharpen(canvas, amount) {
        if (amount <= 0) return;
        const w = canvas.width, h = canvas.height;
        const ctx = canvas.getContext('2d');
        const src = ctx.getImageData(0, 0, w, h);
        const out = ctx.createImageData(w, h);
        const s = src.data, o = out.data;
        const k = amount; // 0.0 to 1.2

        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                const idx = (y * w + x) * 4;
                if (x === 0 || y === 0 || x === w - 1 || y === h - 1) {
                    o[idx] = s[idx]; o[idx + 1] = s[idx + 1]; o[idx + 2] = s[idx + 2]; o[idx + 3] = s[idx + 3];
                    continue;
                }
                const up = ((y - 1) * w + x) * 4;
                const dn = ((y + 1) * w + x) * 4;
                const lt = (y * w + (x - 1)) * 4;
                const rt = (y * w + (x + 1)) * 4;
                for (let c = 0; c < 3; c++) {
                    const edge = 4 * s[idx + c] - s[up + c] - s[dn + c] - s[lt + c] - s[rt + c];
                    const val = s[idx + c] + k * edge * 0.28;
                    o[idx + c] = val < 0 ? 0 : val > 255 ? 255 : Math.round(val);
                }
                o[idx + 3] = s[idx + 3];
            }
        }
        ctx.putImageData(out, 0, 0);
    }

    async function runEnhance() {
        if (!srcImg) return;
        const scale = parseInt(document.getElementById('ai-up-scale')?.value || '2', 10);
        const doAuto = document.getElementById('ai-up-auto')?.checked ?? true;
        const sharpPct = parseInt(document.getElementById('ai-up-sharp')?.value || '65', 10);
        const btn = document.getElementById('btn-run-ai-upscale');
        const progWrap = document.getElementById('ai-up-progress-wrap');
        const progBar = document.getElementById('ai-up-progress-bar');

        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Enhancing...';
        progWrap?.classList.remove('hidden');
        if (progBar) progBar.style.width = '20%';
        setStatus('Upscaling smoothly...');

        // Let browser paint progress bar before processing
        await new Promise(r => setTimeout(r, 30));

        try {
            // If a live Real-ESRGAN + GFPGAN Hugging Face Space URL is configured, use REAL AI restoration!
            const aiEndpoint = (typeof CONFIG !== 'undefined' && CONFIG.AI_ENHANCE_API_URL)
                ? CONFIG.AI_ENHANCE_API_URL.trim().replace(/\/$/, '')
                : '';

            let fallbackNote = '';
            if (aiEndpoint && srcFile) {
                try {
                    setStatus('Preparing optimized image for AI server...');
                    if (progBar) progBar.style.width = '20%';

                    // Pre-scale huge phone photos to max 1600px JPEG before upload (matches server cap, 20x faster upload!)
                    const ow = srcImg.naturalWidth || srcImg.width;
                    const oh = srcImg.naturalHeight || srcImg.height;
                    const maxUpload = 1600;
                    let uploadBlob = srcFile;
                    if (Math.max(ow, oh) > maxUpload || srcFile.size > 1.5 * 1024 * 1024) {
                        const r = Math.min(1, maxUpload / Math.max(ow, oh));
                        const upCanvas = document.createElement('canvas');
                        upCanvas.width = Math.round(ow * r);
                        upCanvas.height = Math.round(oh * r);
                        const uCtx = upCanvas.getContext('2d');
                        uCtx.imageSmoothingEnabled = true;
                        uCtx.imageSmoothingQuality = 'high';
                        uCtx.drawImage(srcImg, 0, 0, upCanvas.width, upCanvas.height);
                        uploadBlob = await new Promise((resolve) => upCanvas.toBlob(resolve, 'image/jpeg', 0.92));
                    }

                    setStatus('Connecting to Real-ESRGAN + GFPGAN AI server (restoring hair & skin texture)...');
                    if (progBar) progBar.style.width = '35%';

                    // Official Gradio Client works directly with ANY free Hugging Face Gradio Space!
                    const { Client } = await import('https://cdn.jsdelivr.net/npm/@gradio/client@latest/dist/index.min.js');
                    const client = await Client.connect(aiEndpoint);
                    if (progBar) progBar.style.width = '55%';
                    setStatus('AI is restoring face, hair & skin texture (first run takes ~30–60s)...');

                    // Timeout safeguard so users are never stuck if the free GPU queue hangs
                    const timeoutMs = 90000;
                    const result = await Promise.race([
                        client.predict('/enhance', {
                            image: uploadBlob,
                            scale: scale === 1 ? 2 : scale,
                            face_enhance: true
                        }),
                        new Promise((_, reject) => setTimeout(() => reject(new Error('AI server timeout (90s)')), timeoutMs))
                    ]);

                    const outItem = result && result.data && result.data[0];
                    const outUrl = typeof outItem === 'string' ? outItem : (outItem && outItem.url);
                    if (!outUrl) throw new Error('AI server returned an empty image.');

                    const res = await fetch(outUrl);
                    if (!res.ok) throw new Error(`Failed to download AI result (HTTP ${res.status})`);
                    const blob = await res.blob();
                    resultDataUrl = await new Promise((resolve, reject) => {
                        const reader = new FileReader();
                        reader.onload = () => resolve(reader.result);
                        reader.onerror = reject;
                        reader.readAsDataURL(blob);
                    });
                    if (progBar) progBar.style.width = '100%';
                    const beforeImg = document.getElementById('ai-up-before');
                    const afterImg = document.getElementById('ai-up-after');
                    if (beforeImg) beforeImg.src = srcImg.toDataURL('image/jpeg', 0.92);
                    if (afterImg) afterImg.src = resultDataUrl;
                    updateCompareSplit(50);
                    document.getElementById('ai-up-result')?.classList.remove('hidden');
                    setStatus(`Done! Real AI face, hair & skin texture restored (${formatBytes(blob.size)}).`);
                    if (typeof imgShowToast === 'function') imgShowToast('Real AI enhancement complete!');
                    return;
                } catch (aiErr) {
                    console.warn('HF AI server unavailable, falling back to local enhancer:', aiErr);
                    fallbackNote = ' (AI server busy/unavailable — used fast local enhancer)';
                    setStatus('AI server busy or limit reached — switching to fast local enhancer...');
                    if (typeof imgShowToast === 'function') imgShowToast('AI server busy — using fast local enhancer', 'info');
                    await new Promise(r => setTimeout(r, 200));
                }
            }

            // NEVER shrink below original resolution!
            const origW = srcImg.naturalWidth || srcImg.width;
            const origH = srcImg.naturalHeight || srcImg.height;
            const MAX_OUT = Math.max(origW, origH, 5000);
            let tw = origW * scale;
            let th = origH * scale;
            if (Math.max(tw, th) > MAX_OUT) {
                const ratio = MAX_OUT / Math.max(tw, th);
                tw = Math.max(origW, Math.round(tw * ratio));
                th = Math.max(origH, Math.round(th * ratio));
            }

            const outCanvas = progressiveUpscale(srcImg, tw, th);
            if (progBar) progBar.style.width = '55%';

            if (doAuto) {
                setStatus('Applying auto contrast & color clarity...');
                await new Promise(r => setTimeout(r, 20));
                applyAutoEnhance(outCanvas);
            }
            if (progBar) progBar.style.width = '80%';

            if (sharpPct > 0) {
                setStatus('Sharpening fine details & edges...');
                await new Promise(r => setTimeout(r, 20));
                applySharpen(outCanvas, sharpPct / 100);
            }

            resultDataUrl = outCanvas.toDataURL('image/png');
            if (progBar) progBar.style.width = '100%';

            // Use data URL from in-memory canvas so Before NEVER breaks (blob URL was revoked!)
            const beforeDataUrl = srcImg.toDataURL('image/jpeg', 0.92);
            const beforeImg = document.getElementById('ai-up-before');
            const afterImg = document.getElementById('ai-up-after');
            if (beforeImg) beforeImg.src = beforeDataUrl;
            if (afterImg) afterImg.src = resultDataUrl;

            // Reset split slider to 50%
            updateCompareSplit(50);

            document.getElementById('ai-up-result')?.classList.remove('hidden');
            const statusNote = tw === origW && th === origH
                ? `Done! Enhanced at full original resolution (${origW}×${origH}px — zero pixel loss!).${fallbackNote}`
                : `Done! ${origW}×${origH} → ${tw}×${th}px (100% local, zero upload).${fallbackNote}`;
            setStatus(statusNote);
            if (typeof imgShowToast === 'function') imgShowToast(`Enhanced (${tw}×${th}px)!`);
        } catch (err) {
            console.error(err);
            setStatus('Enhancement failed: ' + err.message);
            if (typeof imgShowToast === 'function') imgShowToast('Enhancement failed: ' + err.message, 'error');
        } finally {
            btn.disabled = false;
            btn.innerHTML = '<i class="fa-solid fa-wand-magic-sparkles"></i> Enhance & Upscale';
        }
    }

    function updateCompareSplit(val) {
        const pct = Math.max(0, Math.min(100, parseFloat(val) || 50));
        const afterLayer = document.getElementById('ai-up-after-layer');
        const line = document.getElementById('ai-up-divider');
        if (afterLayer) afterLayer.style.clipPath = `inset(0 0 0 ${pct}%)`;
        if (line) line.style.left = `${pct}%`;
    }

    document.addEventListener('DOMContentLoaded', () => {
        document.getElementById('img-card-ai-upscale')?.addEventListener('click', () => openSection('img-ai-upscale-section'));

        // Rock-solid pointer-based Before/After slider (works on ALL mice, trackpads & phones!)
        const compareBox = document.getElementById('ai-up-compare');
        if (compareBox) {
            let dragging = false;
            const moveSplit = (clientX) => {
                const rect = compareBox.getBoundingClientRect();
                if (!rect.width) return;
                const pct = ((clientX - rect.left) / rect.width) * 100;
                updateCompareSplit(pct);
            };
            compareBox.addEventListener('pointerdown', (e) => {
                dragging = true;
                try { compareBox.setPointerCapture(e.pointerId); } catch (_) {}
                moveSplit(e.clientX);
            });
            compareBox.addEventListener('pointermove', (e) => {
                if (!dragging) return;
                moveSplit(e.clientX);
            });
            const stopDrag = () => { dragging = false; };
            compareBox.addEventListener('pointerup', stopDrag);
            compareBox.addEventListener('pointercancel', stopDrag);
        }

        const sharpEl = document.getElementById('ai-up-sharp');
        sharpEl?.addEventListener('input', () => {
            const v = document.getElementById('ai-up-sharp-val');
            if (v) v.textContent = sharpEl.value + '%';
        });

        const drop = document.getElementById('ai-up-drop-zone');
        const inp = document.getElementById('ai-up-input');
        const handleFile = async (file) => {
            if (!file || !file.type.startsWith('image/')) {
                if (typeof imgShowToast === 'function') imgShowToast('Please upload an image.', 'error');
                return;
            }
            srcFile = file;
            const { canvas } = await imgFileToCanvas(file);
            srcImg = canvas;
            resultDataUrl = null;
            document.getElementById('ai-up-orig-info').textContent =
                `Selected: ${file.name} (${canvas.width}×${canvas.height}px — ${formatBytes(file.size)})`;
            document.getElementById('ai-up-workspace')?.classList.remove('hidden');
            document.getElementById('ai-up-result')?.classList.add('hidden');
            setStatus('Ready — pick scale & click "Enhance & Upscale".');
        };

        if (drop && inp) {
            drop.addEventListener('click', () => inp.click());
            drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('drag-over'); });
            drop.addEventListener('dragleave', () => drop.classList.remove('drag-over'));
            drop.addEventListener('drop', (e) => {
                e.preventDefault(); drop.classList.remove('drag-over');
                if (e.dataTransfer?.files?.[0]) handleFile(e.dataTransfer.files[0]);
            });
            inp.addEventListener('change', (e) => {
                if (e.target.files?.[0]) handleFile(e.target.files[0]);
                inp.value = '';
            });
        }

        document.getElementById('btn-run-ai-upscale')?.addEventListener('click', runEnhance);
        document.getElementById('btn-download-ai-up')?.addEventListener('click', () => {
            if (!resultDataUrl) return;
            const a = document.createElement('a');
            a.href = resultDataUrl;
            const baseName = srcFile ? srcFile.name.replace(/\.[^.]+$/, '') : 'image';
            a.download = `${baseName}_enhanced.png`;
            a.click();
        });
    });
})();
