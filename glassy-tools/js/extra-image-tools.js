/* =====================================================================
   EXTRA IMAGE & UTILITY TOOLS — EdityourPDF (100% Client-Side)
   1. Passport Photo Sheet Maker (A4 / 4x6 printable grid)
   2. Photo + Signature Joiner (SSC / UPSC / Exam Forms)
   3. QR Code Generator (Text / URL / WiFi / UPI)
   4. Image Privacy Cleaner (EXIF / GPS Stripper)
   5. Image Collage Maker (2-4 photos)
   ===================================================================== */

(function () {
    'use strict';

    function bindDrop(dropId, inputId, onFiles, multiple = false) {
        const drop = document.getElementById(dropId);
        const inp = document.getElementById(inputId);
        if (!drop || !inp) return;
        drop.addEventListener('click', () => inp.click());
        drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('drag-over'); });
        drop.addEventListener('dragleave', () => drop.classList.remove('drag-over'));
        drop.addEventListener('drop', (e) => {
            e.preventDefault();
            drop.classList.remove('drag-over');
            if (e.dataTransfer?.files?.length) onFiles(multiple ? e.dataTransfer.files : e.dataTransfer.files[0]);
        });
        inp.addEventListener('change', (e) => {
            if (e.target.files?.length) onFiles(multiple ? e.target.files : e.target.files[0]);
            inp.value = '';
        });
    }

    function openImgSection(sectionId) {
        document.querySelectorAll('.img-tool-section, #img-editor-dashboard').forEach(s => s.classList.add('hidden'));
        document.getElementById(sectionId)?.classList.remove('hidden');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function drawCover(ctx, img, x, y, w, h) {
        const ir = img.naturalWidth / img.naturalHeight;
        const tr = w / h;
        let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
        if (ir > tr) { sw = sh * tr; sx = (img.naturalWidth - sw) / 2; }
        else { sh = sw / tr; sy = (img.naturalHeight - sh) / 2; }
        ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
    }

    async function exportUnderKB(canvas, targetKB) {
        if (!targetKB || targetKB <= 0) return await canvasToBlob(canvas, 'image/jpeg', 0.92);
        const maxBytes = targetKB * 1024;
        let lo = 0.05, hi = 0.95, best = null;
        for (let i = 0; i < 10; i++) {
            const q = (lo + hi) / 2;
            const b = await canvasToBlob(canvas, 'image/jpeg', q);
            if (b.size <= maxBytes) { best = b; lo = q; } else { hi = q; }
        }
        return best || await canvasToBlob(canvas, 'image/jpeg', 0.08);
    }

    document.addEventListener('DOMContentLoaded', () => {
        const routes = {
            'img-card-passport': 'img-passport-section',
            'img-card-joiner': 'img-joiner-section',
            'img-card-qr': 'img-qr-section',
            'img-card-exif': 'img-exif-section',
            'img-card-collage': 'img-collage-section'
        };
        Object.entries(routes).forEach(([cardId, secId]) => {
            document.getElementById(cardId)?.addEventListener('click', () => openImgSection(secId));
        });

        // 1. PASSPORT PHOTO SHEET MAKER (300 DPI printable)
        let passImg = null;
        function renderPassportSheet() {
            if (!passImg) return;
            const preset = document.getElementById('pp-sheet-preset')?.value || '4x6-8';
            const addLines = !!document.getElementById('pp-cut-lines')?.checked;
            const cvs = document.getElementById('pp-preview-canvas');
            if (!cvs) return;
            // 300 DPI sizes: 4x6" = 1200x1800 (landscape 1800x1200), A4 = 2480x3508
            const configs = {
                '4x6-8':  { W: 1800, H: 1200, cols: 4, rows: 2, pw: 413, ph: 531 },
                'a4-6':   { W: 2480, H: 3508, cols: 3, rows: 2, pw: 413, ph: 531 },
                'a4-12':  { W: 2480, H: 3508, cols: 4, rows: 3, pw: 413, ph: 531 },
                'a4-30':  { W: 2480, H: 3508, cols: 5, rows: 6, pw: 413, ph: 531 }
            };
            const cfg = configs[preset] || configs['4x6-8'];
            cvs.width = cfg.W; cvs.height = cfg.H;
            const ctx = cvs.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, cfg.W, cfg.H);

            const gapX = Math.max(24, Math.floor((cfg.W - cfg.cols * cfg.pw) / (cfg.cols + 1)));
            const gapY = Math.max(24, Math.floor((cfg.H - cfg.rows * cfg.ph) / (cfg.rows + 1)));
            for (let r = 0; r < cfg.rows; r++) {
                for (let c = 0; c < cfg.cols; c++) {
                    const x = gapX + c * (cfg.pw + gapX);
                    const y = gapY + r * (cfg.ph + gapY);
                    drawCover(ctx, passImg, x, y, cfg.pw, cfg.ph);
                    if (addLines) {
                        ctx.strokeStyle = '#999999';
                        ctx.lineWidth = 2;
                        ctx.setLineDash([8, 6]);
                        ctx.strokeRect(x - 1, y - 1, cfg.pw + 2, cfg.ph + 2);
                        ctx.setLineDash([]);
                    }
                }
            }
        }
        bindDrop('pp-drop-zone', 'pp-input', async (file) => {
            if (!file.type.startsWith('image/')) return imgShowToast('Please upload an image.', 'error');
            const { img } = await imgFileToCanvas(file);
            passImg = img;
            document.getElementById('pp-workspace')?.classList.remove('hidden');
            renderPassportSheet();
        });
        document.getElementById('pp-sheet-preset')?.addEventListener('change', renderPassportSheet);
        document.getElementById('pp-cut-lines')?.addEventListener('change', renderPassportSheet);
        document.getElementById('btn-download-passport')?.addEventListener('click', async () => {
            const cvs = document.getElementById('pp-preview-canvas');
            if (!cvs || !passImg) return;
            const blob = await canvasToBlob(cvs, 'image/jpeg', 0.94);
            downloadBlob(blob, 'passport_photo_sheet.jpg');
            imgShowToast(`Saved printable sheet (${formatBytes(blob.size)})`);
        });

        // 2. PHOTO + SIGNATURE JOINER (Exam Forms)
        let jPhoto = null, jSig = null;
        function renderJoiner() {
            const cvs = document.getElementById('joiner-canvas');
            if (!cvs || (!jPhoto && !jSig)) return;
            const nameTxt = (document.getElementById('joiner-name')?.value || '').trim();
            const dateTxt = (document.getElementById('joiner-date')?.value || '').trim();
            const W = 413, photoH = 440, stripH = (nameTxt || dateTxt) ? 62 : 0, sigH = 140;
            cvs.width = W;
            cvs.height = photoH + stripH + sigH;
            const ctx = cvs.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, cvs.width, cvs.height);

            if (jPhoto) drawCover(ctx, jPhoto, 0, 0, W, photoH);
            if (stripH > 0) {
                ctx.fillStyle = '#000000';
                ctx.font = 'bold 20px Arial, sans-serif';
                ctx.textAlign = 'center';
                if (nameTxt && dateTxt) {
                    ctx.fillText(nameTxt.toUpperCase(), W / 2, photoH + 24);
                    ctx.font = '18px Arial, sans-serif';
                    ctx.fillText(dateTxt, W / 2, photoH + 49);
                } else {
                    ctx.fillText((nameTxt || dateTxt).toUpperCase(), W / 2, photoH + 38);
                }
            }
            if (jSig) {
                const sy = photoH + stripH + 8;
                const sh = sigH - 16;
                const fit = Math.min((W - 24) / jSig.naturalWidth, sh / jSig.naturalHeight);
                const dw = jSig.naturalWidth * fit;
                const dh = jSig.naturalHeight * fit;
                ctx.drawImage(jSig, (W - dw) / 2, sy + (sh - dh) / 2, dw, dh);
            }
            ctx.strokeStyle = '#111111';
            ctx.lineWidth = 3;
            ctx.strokeRect(1.5, 1.5, cvs.width - 3, cvs.height - 3);
            document.getElementById('joiner-workspace')?.classList.remove('hidden');
        }
        bindDrop('joiner-photo-drop', 'joiner-photo-input', async (file) => {
            if (!file.type.startsWith('image/')) return imgShowToast('Upload a photo image.', 'error');
            const { img } = await imgFileToCanvas(file);
            jPhoto = img;
            document.getElementById('joiner-photo-label').innerText = `✓ Photo: ${file.name}`;
            renderJoiner();
        });
        bindDrop('joiner-sig-drop', 'joiner-sig-input', async (file) => {
            if (!file.type.startsWith('image/')) return imgShowToast('Upload a signature image.', 'error');
            const { img } = await imgFileToCanvas(file);
            jSig = img;
            document.getElementById('joiner-sig-label').innerText = `✓ Signature: ${file.name}`;
            renderJoiner();
        });
        document.getElementById('joiner-name')?.addEventListener('input', renderJoiner);
        document.getElementById('joiner-date')?.addEventListener('input', renderJoiner);
        document.getElementById('btn-download-joiner')?.addEventListener('click', async () => {
            const cvs = document.getElementById('joiner-canvas');
            if (!cvs || !jPhoto || !jSig) return imgShowToast('Please upload both photo and signature.', 'warning');
            const kb = parseFloat(document.getElementById('joiner-max-kb')?.value || '0');
            const blob = await exportUnderKB(cvs, kb);
            downloadBlob(blob, 'photo_with_signature.jpg');
            imgShowToast(`Downloaded (${formatBytes(blob.size)})`);
        });

        // 3. QR CODE GENERATOR (URL / Text / WiFi / UPI)
        const qrTypeEl = document.getElementById('qr-type');
        function updateQrFields() {
            const t = qrTypeEl?.value || 'text';
            document.getElementById('qr-field-text')?.classList.toggle('hidden', t !== 'text');
            document.getElementById('qr-field-wifi')?.classList.toggle('hidden', t !== 'wifi');
            document.getElementById('qr-field-upi')?.classList.toggle('hidden', t !== 'upi');
        }
        qrTypeEl?.addEventListener('change', updateQrFields);

        function buildQrPayload() {
            const t = qrTypeEl?.value || 'text';
            if (t === 'wifi') {
                const ssid = document.getElementById('qr-wifi-ssid')?.value?.trim() || '';
                const pwd = document.getElementById('qr-wifi-pass')?.value || '';
                if (!ssid) return '';
                return `WIFI:T:WPA;S:${ssid};P:${pwd};;`;
            }
            if (t === 'upi') {
                const id = document.getElementById('qr-upi-id')?.value?.trim() || '';
                const name = document.getElementById('qr-upi-name')?.value?.trim() || '';
                const amt = document.getElementById('qr-upi-amount')?.value?.trim() || '';
                if (!id) return '';
                return `upi://pay?pa=${encodeURIComponent(id)}&pn=${encodeURIComponent(name)}${amt ? `&am=${encodeURIComponent(amt)}` : ''}&cu=INR`;
            }
            return document.getElementById('qr-text-input')?.value?.trim() || '';
        }

        document.getElementById('btn-generate-qr')?.addEventListener('click', () => {
            const payload = buildQrPayload();
            if (!payload) return imgShowToast('Please fill in the QR details first.', 'warning');
            if (typeof qrcode !== 'function') return imgShowToast('QR library failed to load. Check internet.', 'error');
            try {
                const qr = qrcode(0, 'M');
                qr.addData(payload);
                qr.make();
                const size = parseInt(document.getElementById('qr-size')?.value || '512', 10);
                const fg = document.getElementById('qr-fg')?.value || '#000000';
                const bg = document.getElementById('qr-bg')?.value || '#ffffff';
                const cvs = document.getElementById('qr-canvas');
                cvs.width = size; cvs.height = size;
                const ctx = cvs.getContext('2d');
                const count = qr.getModuleCount();
                const pad = Math.floor(size * 0.08);
                const cell = (size - pad * 2) / count;
                ctx.fillStyle = bg;
                ctx.fillRect(0, 0, size, size);
                ctx.fillStyle = fg;
                for (let r = 0; r < count; r++) {
                    for (let c = 0; c < count; c++) {
                        if (qr.isDark(r, c)) {
                            ctx.fillRect(Math.floor(pad + c * cell), Math.floor(pad + r * cell), Math.ceil(cell), Math.ceil(cell));
                        }
                    }
                }
                document.getElementById('qr-result')?.classList.remove('hidden');
            } catch (e) {
                console.error(e);
                imgShowToast('QR generation failed: ' + e.message, 'error');
            }
        });
        document.getElementById('btn-download-qr')?.addEventListener('click', async () => {
            const cvs = document.getElementById('qr-canvas');
            if (!cvs) return;
            const blob = await canvasToBlob(cvs, 'image/png');
            downloadBlob(blob, 'qrcode.png');
            imgShowToast('QR Code downloaded!');
        });

        // 4. IMAGE PRIVACY CLEANER (EXIF / GPS Stripper)
        bindDrop('exif-drop-zone', 'exif-input', async (file) => {
            if (!file.type.startsWith('image/')) return imgShowToast('Please upload an image.', 'error');
            try {
                const { canvas } = await imgFileToCanvas(file);
                const isPng = file.type === 'image/png';
                const mime = isPng ? 'image/png' : 'image/jpeg';
                const cleanBlob = await canvasToBlob(canvas, mime, 0.94);
                const ext = isPng ? 'png' : 'jpg';
                const info = document.getElementById('exif-info');
                if (info) {
                    info.innerHTML = `Original: <strong>${formatBytes(file.size)}</strong> → Clean (Zero EXIF/GPS): <strong>${formatBytes(cleanBlob.size)}</strong>`;
                    info.classList.remove('hidden');
                }
                downloadBlob(cleanBlob, `clean_${file.name.replace(/\.[^.]+$/, '')}.${ext}`);
                imgShowToast('All EXIF, GPS & camera metadata stripped!');
            } catch (e) {
                console.error(e);
                imgShowToast('Failed to clean image.', 'error');
            }
        });

        // 5. IMAGE COLLAGE MAKER (2-4 photos)
        let collageImgs = [];
        function renderCollage() {
            if (collageImgs.length < 2) return;
            const layout = document.getElementById('collage-layout')?.value || 'grid';
            const gap = parseInt(document.getElementById('collage-gap')?.value || '12', 10);
            const bg = document.getElementById('collage-bg')?.value || '#ffffff';
            const cvs = document.getElementById('collage-canvas');
            if (!cvs) return;
            const imgs = collageImgs.slice(0, 4);
            let cols = 2, rows = 2;
            if (layout === 'row') { cols = imgs.length; rows = 1; }
            else if (layout === 'col') { cols = 1; rows = imgs.length; }
            else { cols = 2; rows = Math.ceil(imgs.length / 2); }
            const cellW = 600, cellH = 600;
            cvs.width = cols * cellW + (cols + 1) * gap;
            cvs.height = rows * cellH + (rows + 1) * gap;
            const ctx = cvs.getContext('2d');
            ctx.fillStyle = bg;
            ctx.fillRect(0, 0, cvs.width, cvs.height);
            imgs.forEach((im, idx) => {
                const c = idx % cols;
                const r = Math.floor(idx / cols);
                drawCover(ctx, im, gap + c * (cellW + gap), gap + r * (cellH + gap), cellW, cellH);
            });
            document.getElementById('collage-workspace')?.classList.remove('hidden');
        }
        bindDrop('collage-drop-zone', 'collage-input', async (files) => {
            const list = Array.from(files).filter(f => f.type.startsWith('image/')).slice(0, 4);
            if (list.length < 2) return imgShowToast('Please select 2 to 4 images.', 'warning');
            collageImgs = [];
            for (const f of list) {
                const { img } = await imgFileToCanvas(f);
                collageImgs.push(img);
            }
            renderCollage();
        }, true);
        document.getElementById('collage-layout')?.addEventListener('change', renderCollage);
        document.getElementById('collage-gap')?.addEventListener('input', renderCollage);
        document.getElementById('collage-bg')?.addEventListener('input', renderCollage);
        document.getElementById('btn-download-collage')?.addEventListener('click', async () => {
            const cvs = document.getElementById('collage-canvas');
            if (!cvs || collageImgs.length < 2) return;
            const blob = await canvasToBlob(cvs, 'image/jpeg', 0.92);
            downloadBlob(blob, 'collage.jpg');
            imgShowToast(`Collage saved (${formatBytes(blob.size)})`);
        });
    });
})();
