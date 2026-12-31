/* =====================================================================
   LOCAL AI IMAGE UPSCALER — EdityourPDF (100% Client-Side, Lazy-Loaded)
   Uses TensorFlow.js + UpscalerJS (@upscalerjs/esrgan-slim) directly
   in the browser (WebGL/CPU). Scripts are loaded ONLY when the user
   clicks "Upscale with AI" so normal page load stays instant.
   ===================================================================== */

(function () {
    'use strict';

    let aiFile = null;
    let aiImg = null;
    let resultDataUrl = null;
    const loadedScripts = new Set();

    function loadScript(src) {
        if (loadedScripts.has(src)) return Promise.resolve();
        return new Promise((resolve, reject) => {
            const s = document.createElement('script');
            s.src = src;
            s.async = true;
            s.onload = () => { loadedScripts.add(src); resolve(); };
            s.onerror = () => reject(new Error('Failed to load ' + src));
            document.head.appendChild(s);
        });
    }

    function openSection(id) {
        document.querySelectorAll('.img-tool-section, #img-editor-dashboard').forEach(s => s.classList.add('hidden'));
        document.getElementById(id)?.classList.remove('hidden');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function setStatus(msg) {
        const el = document.getElementById('ai-up-status');
        if (el) el.textContent = msg;
    }

    async function runAiUpscale() {
        if (!aiImg) return;
        const scale = parseInt(document.getElementById('ai-up-scale')?.value || '2', 10);
        const btn = document.getElementById('btn-run-ai-upscale');
        const progWrap = document.getElementById('ai-up-progress-wrap');
        const progBar = document.getElementById('ai-up-progress-bar');

        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Loading AI Model...';
        progWrap?.classList.remove('hidden');
        if (progBar) progBar.style.width = '5%';

        try {
            setStatus('Loading TensorFlow.js & UpscalerJS (first time only)...');
            await loadScript('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@latest/dist/tf.min.js');
            if (progBar) progBar.style.width = '20%';

            const modelFile = scale === 4 ? '4x.min.js' : '2x.min.js';
            const modelKey = scale === 4 ? 'ESRGANSlim4x' : 'ESRGANSlim2x';

            await loadScript(`https://cdn.jsdelivr.net/npm/@upscalerjs/esrgan-slim@latest/dist/umd/${modelFile}`);
            if (progBar) progBar.style.width = '40%';

            const model = window[modelKey];
            if (!model) throw new Error(`Model ${modelKey} failed to initialize.`);
            // Satisfy upscaler.min.js UMD global dependency without loading a duplicate default model
            window.DefaultUpscalerJSModel = model;

            await loadScript('https://cdn.jsdelivr.net/npm/upscaler@latest/dist/browser/umd/upscaler.min.js');
            if (progBar) progBar.style.width = '50%';

            if (typeof window.Upscaler !== 'function') {
                throw new Error('UpscalerJS failed to initialize.');
            }
            if (window.tf && typeof window.tf.ready === 'function') {
                await window.tf.ready();
            }

            // Cap large inputs to prevent mobile browser out-of-memory crashes
            const MAX_DIM = scale === 4 ? 512 : 900;
            const inputCanvas = document.createElement('canvas');
            let iw = aiImg.naturalWidth, ih = aiImg.naturalHeight;
            if (Math.max(iw, ih) > MAX_DIM) {
                const ratio = MAX_DIM / Math.max(iw, ih);
                iw = Math.round(iw * ratio);
                ih = Math.round(ih * ratio);
                setStatus(`Input resized to ${iw}×${ih}px for safe browser memory, upscaling ${scale}×...`);
            } else {
                setStatus(`Running local AI ${scale}× super-resolution (${iw}×${ih} → ${iw * scale}×${ih * scale})...`);
            }
            inputCanvas.width = iw;
            inputCanvas.height = ih;
            inputCanvas.getContext('2d').drawImage(aiImg, 0, 0, iw, ih);

            btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Enhancing with AI...';

            const upscaler = new window.Upscaler({ model });
            resultDataUrl = await upscaler.upscale(inputCanvas, {
                patchSize: 64,
                padding: 4,
                output: 'base64',
                progress: (percent) => {
                    const pct = Math.min(99, Math.round(50 + percent * 49));
                    if (progBar) progBar.style.width = pct + '%';
                    setStatus(`AI enhancing locally... ${Math.round(percent * 100)}%`);
                }
            });

            if (progBar) progBar.style.width = '100%';
            const beforeImg = document.getElementById('ai-up-before');
            const afterImg = document.getElementById('ai-up-after');
            if (beforeImg) beforeImg.src = inputCanvas.toDataURL('image/png');
            if (afterImg) afterImg.src = resultDataUrl;
            document.getElementById('ai-up-result')?.classList.remove('hidden');
            setStatus(`Done! Enhanced to ${iw * scale}×${ih * scale}px locally (zero server upload).`);
            if (typeof imgShowToast === 'function') imgShowToast(`AI ${scale}× upscale complete!`);
        } catch (err) {
            console.error(err);
            setStatus('AI upscale failed: ' + err.message);
            if (typeof imgShowToast === 'function') imgShowToast('AI upscale failed: ' + err.message, 'error');
        } finally {
            btn.disabled = false;
            btn.innerHTML = `<i class="fa-solid fa-wand-magic-sparkles"></i> Upscale with AI`;
        }
    }

    document.addEventListener('DOMContentLoaded', () => {
        document.getElementById('img-card-ai-upscale')?.addEventListener('click', () => openSection('img-ai-upscale-section'));

        const drop = document.getElementById('ai-up-drop-zone');
        const inp = document.getElementById('ai-up-input');
        const handleFile = async (file) => {
            if (!file || !file.type.startsWith('image/')) {
                if (typeof imgShowToast === 'function') imgShowToast('Please upload an image.', 'error');
                return;
            }
            aiFile = file;
            const { img } = await imgFileToCanvas(file);
            aiImg = img;
            resultDataUrl = null;
            document.getElementById('ai-up-orig-info').textContent =
                `Selected: ${file.name} (${img.naturalWidth}×${img.naturalHeight}px — ${formatBytes(file.size)})`;
            document.getElementById('ai-up-workspace')?.classList.remove('hidden');
            document.getElementById('ai-up-result')?.classList.add('hidden');
            setStatus('Ready — click "Upscale with AI" to start.');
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

        document.getElementById('btn-run-ai-upscale')?.addEventListener('click', runAiUpscale);
        document.getElementById('btn-download-ai-up')?.addEventListener('click', () => {
            if (!resultDataUrl) return;
            const a = document.createElement('a');
            a.href = resultDataUrl;
            const baseName = aiFile ? aiFile.name.replace(/\.[^.]+$/, '') : 'image';
            a.download = `${baseName}_ai_upscaled.png`;
            a.click();
        });
    });
})();
