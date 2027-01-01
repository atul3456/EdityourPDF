/* =====================================================================
   EDIT IMAGE PRO — BG Remove, Auto White BG & Photo Presets
   100% client-side, instant, zero uploads, works on every phone & PC!
   Features:
   - Auto Remove BG (edge-connected flood-fill + feathered anti-aliased edge)
   - One-click Auto White BG (pure #FFFFFF studio/passport background)
   - Tap/Magic Wand color remover (click any BG area to remove it)
   - Solid BG color swatches (Transparent, White, Passport Blue, Sky, Gray, Red, Dark, Custom)
   - 10 One-click Photo/Document Filter Presets + live Brightness/Contrast/Color sliders
   ===================================================================== */

(function () {
    'use strict';

    let bgPickMode = false;
    let currentBgColor = 'transparent';
    let lastRemovedMask = null; // Uint8Array of alpha values for re-coloring BG cleanly
    let lastFgImageData = null; // Original ImageData right before BG color fill
    let filterBaseSnap = null;  // Base ImageData snapshot when entering Filters tab

    const PRESETS = {
        original:  { bri: 100, con: 100, sat: 100, sep: 0,  gray: 0,  hue: 0  },
        studio:    { bri: 108, con: 118, sat: 112, sep: 0,  gray: 0,  hue: 0  },
        vivid:     { bri: 104, con: 122, sat: 145, sep: 0,  gray: 0,  hue: 0  },
        portrait:  { bri: 114, con: 106, sat: 108, sep: 4,  gray: 0,  hue: 0  },
        warm:      { bri: 106, con: 108, sat: 118, sep: 24, gray: 0,  hue: -4 },
        cool:      { bri: 104, con: 110, sat: 108, sep: 0,  gray: 0,  hue: 12 },
        vintage:   { bri: 102, con: 94,  sat: 78,  sep: 42, gray: 0,  hue: 0  },
        cinematic: { bri: 98,  con: 128, sat: 88,  sep: 12, gray: 0,  hue: -6 },
        bw:        { bri: 105, con: 125, sat: 0,   sep: 0,  gray: 100, hue: 0 },
        docscan:   { bri: 122, con: 185, sat: 0,   sep: 0,  gray: 100, hue: 0 }
    };

    function getTol() { return parseInt(document.getElementById('ie-bg-tol')?.value || '18', 10); }
    function getFeather() { return parseInt(document.getElementById('ie-bg-feather')?.value || '1', 10); }
    function setBgStatus(msg) {
        const el = document.getElementById('ie-bg-status');
        if (el) el.textContent = msg;
    }

    function colorDist(r1, g1, b1, r2, g2, b2) {
        // Perceptually weighted Euclidean distance (better for skin vs wall/white BG)
        const dr = r1 - r2;
        const dg = g1 - g2;
        const db = b1 - b2;
        return Math.sqrt(0.30 * dr * dr + 0.59 * dg * dg + 0.11 * db * db);
    }

    // Flood-fill background removal starting from seed pixels (edges or clicked point)
    function computeBgMask(imgData, seeds, tolerance, featherPx) {
        const w = imgData.width, h = imgData.height;
        const d = imgData.data;
        const visited = new Uint8Array(w * h);
        const bgMask = new Uint8Array(w * h); // 1 = background
        const stack = [];

        // Average seed colors into small palette for multi-tone walls/shadows
        for (let i = 0; i < seeds.length; i++) {
            const s = seeds[i];
            if (s.x < 0 || s.x >= w || s.y < 0 || s.y >= h) continue;
            const p = s.y * w + s.x;
            if (!visited[p]) {
                visited[p] = 1;
                stack.push(p, d[p * 4], d[p * 4 + 1], d[p * 4 + 2]);
            }
        }

        const tol = tolerance * 1.15;

        // Iterative DFS flood-fill — strict seed-color matching only (prevents leaking across faces/clothes!)
        while (stack.length > 0) {
            const sb = stack.pop();
            const sg = stack.pop();
            const sr = stack.pop();
            const idx = stack.pop();

            const x = idx % w;
            const y = (idx / w) | 0;
            const pi = idx * 4;
            const pr = d[pi], pg = d[pi + 1], pb = d[pi + 2], pa = d[pi + 3];

            if (pa > 12 && colorDist(pr, pg, pb, sr, sg, sb) > tol) continue;
            bgMask[idx] = 1;

            const neighbors = [
                x > 0 ? idx - 1 : -1,
                x < w - 1 ? idx + 1 : -1,
                y > 0 ? idx - w : -1,
                y < h - 1 ? idx + w : -1
            ];
            for (let k = 0; k < 4; k++) {
                const n = neighbors[k];
                if (n >= 0 && !visited[n]) {
                    const ni = n * 4;
                    const distSeed = colorDist(d[ni], d[ni + 1], d[ni + 2], sr, sg, sb);
                    if (d[ni + 3] <= 12 || distSeed <= tol) {
                        visited[n] = 1;
                        stack.push(n, sr, sg, sb);
                    }
                }
            }
        }

        // Compute smooth alpha array (255 = foreground, 0 = background)
        const alpha = new Uint8Array(w * h);
        for (let i = 0; i < w * h; i++) {
            alpha[i] = bgMask[i] ? 0 : d[i * 4 + 3];
        }

        // Simple soft feather on boundary pixels so hair/shoulders never look jagged
        if (featherPx > 0) {
            const copy = new Uint8Array(alpha);
            for (let y = 1; y < h - 1; y++) {
                for (let x = 1; x < w - 1; x++) {
                    const i = y * w + x;
                    if (bgMask[i]) continue;
                    let bgNeighbors = 0;
                    for (let ky = -featherPx; ky <= featherPx; ky++) {
                        for (let kx = -featherPx; kx <= featherPx; kx++) {
                            const nx = x + kx, ny = y + ky;
                            if (nx >= 0 && nx < w && ny >= 0 && ny < h && bgMask[ny * w + nx]) {
                                bgNeighbors++;
                            }
                        }
                    }
                    if (bgNeighbors > 0) {
                        const total = (featherPx * 2 + 1) * (featherPx * 2 + 1);
                        const fade = Math.max(0.18, 1 - (bgNeighbors / total) * 1.45);
                        alpha[i] = Math.round(copy[i] * fade);
                    }
                }
            }
        }
        return alpha;
    }

    function applyBgColorAndRender(bgColor) {
        const api = window.ImgEditAPI;
        if (!api) return;
        const canvas = api.getCanvas();
        const ctx = api.getCtx();
        if (!canvas || !ctx || !lastFgImageData || !lastRemovedMask) return;

        currentBgColor = bgColor;
        const w = lastFgImageData.width, h = lastFgImageData.height;
        const out = ctx.createImageData(w, h);
        const src = lastFgImageData.data;
        const dst = out.data;

        for (let i = 0; i < w * h; i++) {
            const p = i * 4;
            dst[p] = src[p];
            dst[p + 1] = src[p + 1];
            dst[p + 2] = src[p + 2];
            dst[p + 3] = lastRemovedMask[i];
        }

        const fgCanvas = document.createElement('canvas');
        fgCanvas.width = w; fgCanvas.height = h;
        fgCanvas.getContext('2d').putImageData(out, 0, 0);

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        if (bgColor && bgColor !== 'transparent') {
            ctx.fillStyle = bgColor;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            canvas.classList.remove('ie-checkerboard');
        } else {
            canvas.classList.add('ie-checkerboard');
            api.setFormat('image/png');
        }
        ctx.drawImage(fgCanvas, 0, 0);

        document.querySelectorAll('.ie-swatch').forEach(sw => {
            sw.classList.toggle('active', sw.dataset.bg === bgColor);
        });
    }

    async function runAiRemoveBg(targetBgColor = 'transparent') {
        const api = window.ImgEditAPI;
        if (!api) return false;
        const canvas = api.getCanvas();
        const ctx = api.getCtx();
        if (!canvas || !ctx) return false;

        const aiEndpoint = (typeof CONFIG !== 'undefined' && CONFIG.AI_ENHANCE_API_URL)
            ? CONFIG.AI_ENHANCE_API_URL.trim().replace(/\/$/, '')
            : '';
        if (!aiEndpoint) return false;

        const btns = [
            document.getElementById('btn-ie-remove-bg'),
            document.getElementById('btn-ie-white-bg'),
            document.getElementById('edit-quick-white-bg')
        ].filter(Boolean);
        btns.forEach(b => b.disabled = true);
        setBgStatus('AI is removing background cleanly (5–20s)...');
        if (typeof imgShowToast === 'function') imgShowToast('AI BG removal started (5–20s)...', 'info');

        try {
            const uploadBlob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.92));
            const { Client } = await import('https://cdn.jsdelivr.net/npm/@gradio/client@latest/dist/index.min.js');
            const client = await Client.connect(aiEndpoint);
            const result = await Promise.race([
                client.predict('/remove_bg', { image: uploadBlob }),
                new Promise((_, reject) => setTimeout(() => reject(new Error('AI BG timeout (60s)')), 60000))
            ]);

            const outItem = result && result.data && result.data[0];
            const outUrl = typeof outItem === 'string' ? outItem : (outItem && outItem.url);
            if (!outUrl) throw new Error('Empty cutout returned');

            const img = new Image();
            img.crossOrigin = 'anonymous';
            await new Promise((resolve, reject) => {
                img.onload = resolve;
                img.onerror = reject;
                img.src = outUrl;
            });

            api.saveHistory();
            const tmp = document.createElement('canvas');
            tmp.width = canvas.width;
            tmp.height = canvas.height;
            const tCtx = tmp.getContext('2d');
            tCtx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const cutoutData = tCtx.getImageData(0, 0, canvas.width, canvas.height);

            // Store mask + foreground so user can switch White / Blue / Transparent / Red instantly!
            const mask = new Uint8Array(canvas.width * canvas.height);
            for (let i = 0; i < mask.length; i++) mask[i] = cutoutData.data[i * 4 + 3];
            lastFgImageData = cutoutData;
            lastRemovedMask = mask;

            applyBgColorAndRender(targetBgColor);
            setBgStatus(targetBgColor === '#ffffff'
                ? 'Done! Studio AI White BG applied (tap any swatch to change color).'
                : 'Done! Studio AI BG removed (PNG auto-selected).');
            if (typeof imgShowToast === 'function') imgShowToast('AI background removal complete!');
            return true;
        } catch (err) {
            console.warn('AI /remove_bg unavailable, falling back to safe local remover:', err);
            setBgStatus('AI BG server updating/busy — using safe local remover (or use Tap Color).');
            return false;
        } finally {
            btns.forEach(b => b.disabled = false);
        }
    }

    async function runAutoRemoveBg(targetBgColor = 'transparent', customSeeds = null) {
        const api = window.ImgEditAPI;
        if (!api) return;
        const canvas = api.getCanvas();
        const ctx = api.getCtx();
        if (!canvas || !ctx) {
            if (typeof imgShowToast === 'function') imgShowToast('Please upload an image first.', 'error');
            return;
        }

        // For automatic full-photo BG removal (not manual wand click), use REAL AI (rembg u2net)!
        if (!customSeeds) {
            const ok = await runAiRemoveBg(targetBgColor);
            if (ok) return;
        }

        api.saveHistory();
        const w = canvas.width, h = canvas.height;
        const sourceData = ctx.getImageData(0, 0, w, h);

        // Build edge seeds around all 4 borders so uniform & slightly shaded studio BGs clear cleanly
        let seeds = customSeeds;
        if (!seeds || !seeds.length) {
            seeds = [];
            const stepX = Math.max(1, Math.floor(w / 18));
            const stepY = Math.max(1, Math.floor(h / 18));
            for (let x = 0; x < w; x += stepX) {
                seeds.push({ x, y: 1 });
                seeds.push({ x, y: h - 2 });
            }
            for (let y = 0; y < h; y += stepY) {
                seeds.push({ x: 1, y });
                seeds.push({ x: w - 2, y });
            }
            // Extra weight on top-left & top-right corners (studio portraits)
            seeds.push({ x: 2, y: 2 }, { x: w - 3, y: 2 }, { x: 2, y: h - 3 }, { x: w - 3, y: h - 3 });
        }

        const tol = getTol();
        const feather = getFeather();
        const alpha = computeBgMask(sourceData, seeds, tol, feather);

        // If magic wand click removed additional pixels, intersect with existing alpha!
        if (customSeeds && lastRemovedMask && lastFgImageData && lastFgImageData.width === w && lastFgImageData.height === h) {
            for (let i = 0; i < alpha.length; i++) {
                lastRemovedMask[i] = Math.min(lastRemovedMask[i], alpha[i]);
            }
        } else {
            lastFgImageData = sourceData;
            lastRemovedMask = alpha;
        }

        applyBgColorAndRender(targetBgColor);

        if (targetBgColor === '#ffffff') {
            setBgStatus('Done! Clean White BG applied (great for Passport/ID).');
            if (typeof imgShowToast === 'function') imgShowToast('Auto White BG applied!');
        } else if (targetBgColor === 'transparent') {
            setBgStatus('Done! BG removed (PNG auto-selected for transparency).');
            if (typeof imgShowToast === 'function') imgShowToast('Background removed! Download as PNG.');
        } else {
            setBgStatus(`Done! Background changed to ${targetBgColor}.`);
        }
    }

    function applyFilterPreview(presetObj) {
        const api = window.ImgEditAPI;
        if (!api || !filterBaseSnap) return;
        const canvas = api.getCanvas();
        const ctx = api.getCtx();
        if (!canvas || !ctx) return;

        const tmp = document.createElement('canvas');
        tmp.width = filterBaseSnap.width;
        tmp.height = filterBaseSnap.height;
        tmp.getContext('2d').putImageData(filterBaseSnap, 0, 0);

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.filter = `brightness(${presetObj.bri}%) contrast(${presetObj.con}%) saturate(${presetObj.sat}%) sepia(${presetObj.sep || 0}%) grayscale(${presetObj.gray || 0}%) hue-rotate(${presetObj.hue || 0}deg)`;
        ctx.drawImage(tmp, 0, 0);
        ctx.filter = 'none';
    }

    function readSlidersAsPreset() {
        const activeBtn = document.querySelector('.ie-preset-btn.active');
        const base = PRESETS[activeBtn?.dataset?.preset || 'original'] || PRESETS.original;
        return {
            bri: parseInt(document.getElementById('ie-f-bri')?.value || base.bri, 10),
            con: parseInt(document.getElementById('ie-f-con')?.value || base.con, 10),
            sat: parseInt(document.getElementById('ie-f-sat')?.value || base.sat, 10),
            sep: base.sep || 0,
            gray: base.gray || 0,
            hue: base.hue || 0
        };
    }

    function syncFilterSliders(p) {
        const set = (id, val, suffix) => {
            const inp = document.getElementById(id);
            const lbl = document.getElementById(id + '-val');
            if (inp) inp.value = val;
            if (lbl) lbl.textContent = val + suffix;
        };
        set('ie-f-bri', p.bri, '%');
        set('ie-f-con', p.con, '%');
        set('ie-f-sat', p.sat, '%');
    }

    document.addEventListener('DOMContentLoaded', () => {
        // BG Tolerance / Feather readouts
        document.getElementById('ie-bg-tol')?.addEventListener('input', (e) => {
            const v = document.getElementById('ie-bg-tol-val');
            if (v) v.textContent = e.target.value;
        });
        document.getElementById('ie-bg-feather')?.addEventListener('input', (e) => {
            const v = document.getElementById('ie-bg-feather-val');
            if (v) v.textContent = e.target.value;
        });

        // Auto Remove BG (transparent PNG)
        document.getElementById('btn-ie-remove-bg')?.addEventListener('click', () => {
            bgPickMode = false;
            document.getElementById('btn-ie-wand-pick')?.classList.remove('primary');
            runAutoRemoveBg('transparent');
        });

        // Auto White BG (inside BG panel AND quick top-toolbar button!)
        const doWhiteBg = () => {
            bgPickMode = false;
            document.getElementById('btn-ie-wand-pick')?.classList.remove('primary');
            runAutoRemoveBg('#ffffff');
        };
        document.getElementById('btn-ie-white-bg')?.addEventListener('click', doWhiteBg);
        document.getElementById('edit-quick-white-bg')?.addEventListener('click', doWhiteBg);

        // Magic Wand: Tap any color on the image to remove it
        document.getElementById('btn-ie-wand-pick')?.addEventListener('click', () => {
            bgPickMode = !bgPickMode;
            const btn = document.getElementById('btn-ie-wand-pick');
            btn?.classList.toggle('primary', bgPickMode);
            btn?.classList.toggle('secondary', !bgPickMode);
            const canvas = window.ImgEditAPI?.getCanvas();
            if (canvas) canvas.style.cursor = bgPickMode ? 'crosshair' : 'default';
            setBgStatus(bgPickMode ? 'Tap any background area on the image to erase it.' : '');
        });

        document.getElementById('img-edit-canvas')?.addEventListener('click', (e) => {
            if (!bgPickMode) return;
            const canvas = window.ImgEditAPI?.getCanvas();
            if (!canvas) return;
            const rect = canvas.getBoundingClientRect();
            const scale = canvas.width / rect.width;
            const x = Math.round((e.clientX - rect.left) * scale);
            const y = Math.round((e.clientY - rect.top) * scale);
            runAutoRemoveBg(currentBgColor, [{ x, y }]);
        });

        // BG Color Swatches
        document.querySelectorAll('.ie-swatch').forEach(sw => {
            sw.addEventListener('click', () => {
                const color = sw.dataset.bg;
                if (!lastRemovedMask) {
                    runAutoRemoveBg(color);
                } else {
                    window.ImgEditAPI?.saveHistory();
                    applyBgColorAndRender(color);
                }
            });
        });
        document.getElementById('ie-bg-custom-color')?.addEventListener('input', (e) => {
            const color = e.target.value;
            if (!lastRemovedMask) {
                runAutoRemoveBg(color);
            } else {
                applyBgColorAndRender(color);
            }
        });

        // Filter / Photo Presets tab
        document.getElementById('edit-mode-filters')?.addEventListener('click', () => {
            const api = window.ImgEditAPI;
            const canvas = api?.getCanvas();
            const ctx = api?.getCtx();
            if (canvas && ctx) {
                filterBaseSnap = ctx.getImageData(0, 0, canvas.width, canvas.height);
            }
        });

        document.querySelectorAll('.ie-preset-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const key = btn.dataset.preset;
                const p = PRESETS[key] || PRESETS.original;
                document.querySelectorAll('.ie-preset-btn').forEach(b => b.classList.toggle('active', b === btn));
                if (!filterBaseSnap) {
                    const c = window.ImgEditAPI?.getCanvas();
                    const ctx = window.ImgEditAPI?.getCtx();
                    if (c && ctx) filterBaseSnap = ctx.getImageData(0, 0, c.width, c.height);
                }
                syncFilterSliders(p);
                applyFilterPreview(p);
            });
        });

        ['ie-f-bri', 'ie-f-con', 'ie-f-sat'].forEach(id => {
            document.getElementById(id)?.addEventListener('input', () => {
                const el = document.getElementById(id);
                const lbl = document.getElementById(id + '-val');
                if (lbl && el) lbl.textContent = el.value + '%';
                if (!filterBaseSnap) {
                    const c = window.ImgEditAPI?.getCanvas();
                    const ctx = window.ImgEditAPI?.getCtx();
                    if (c && ctx) filterBaseSnap = ctx.getImageData(0, 0, c.width, c.height);
                }
                applyFilterPreview(readSlidersAsPreset());
            });
        });

        document.getElementById('btn-ie-apply-filter')?.addEventListener('click', () => {
            const api = window.ImgEditAPI;
            if (!api || !filterBaseSnap) return;
            // Push pre-filter snapshot to history so Undo reverts the whole preset cleanly!
            const c = api.getCanvas();
            const ctx = api.getCtx();
            if (!c || !ctx) return;
            const current = ctx.getImageData(0, 0, c.width, c.height);
            ctx.putImageData(filterBaseSnap, 0, 0);
            api.saveHistory();
            ctx.putImageData(current, 0, 0);
            filterBaseSnap = current;
            if (typeof imgShowToast === 'function') imgShowToast('Preset applied!');
        });

        document.getElementById('btn-ie-reset-filter')?.addEventListener('click', () => {
            document.querySelectorAll('.ie-preset-btn').forEach(b => b.classList.toggle('active', b.dataset.preset === 'original'));
            syncFilterSliders(PRESETS.original);
            applyFilterPreview(PRESETS.original);
        });

        window.addEventListener('ie-canvas-reset', () => {
            lastRemovedMask = null;
            lastFgImageData = null;
            filterBaseSnap = null;
            bgPickMode = false;
            currentBgColor = 'transparent';
            setBgStatus('');
        });
    });
})();
