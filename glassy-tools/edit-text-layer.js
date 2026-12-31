/* =====================================================================
   EDIT EXISTING PDF TEXT — EdityourPDF (Sejda-style, 100% Client-Side)
   Detects PDF text lines via pdf.js, samples exact background & ink
   colors from the rendered canvas, aligns replacement text pixel-for-
   pixel, and lets users edit or delete text seamlessly.
   ===================================================================== */

(function () {
    'use strict';

    let editTextActive = false;

    function clearHotspots() {
        document.querySelectorAll('.pdf-text-hotspot').forEach(el => el.remove());
        document.querySelectorAll('.sidebar-tool-btn[data-editor-tool="edit-existing-text"]').forEach(b => b.classList.remove('active'));
        editTextActive = false;
    }

    function toHex(r, g, b) {
        const h = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
        return `#${h(r)}${h(g)}${h(b)}`;
    }

    function sampleBgAndTextColors(canvas, x, y, w, h) {
        try {
            const ctx = canvas.getContext('2d');
            const scaleX = canvas.width / (parseFloat(canvas.style.width) || canvas.width);
            const scaleY = canvas.height / (parseFloat(canvas.style.height) || canvas.height);

            // Sample background from a safe pixel just outside the left edge of the text
            const bx = Math.max(0, Math.min(canvas.width - 1, Math.floor((x - 3) * scaleX)));
            const by = Math.max(0, Math.min(canvas.height - 1, Math.floor((y + h * 0.5) * scaleY)));
            const bgPx = ctx.getImageData(bx, by, 1, 1).data;
            const bgR = bgPx[0], bgG = bgPx[1], bgB = bgPx[2];

            // Sample text ink = pixel inside text box with max color distance from background
            const sx = Math.max(0, Math.floor(x * scaleX));
            const sy = Math.max(0, Math.floor(y * scaleY));
            const sw = Math.max(1, Math.min(canvas.width - sx, Math.ceil(w * scaleX)));
            const sh = Math.max(1, Math.min(canvas.height - sy, Math.ceil(h * scaleY)));
            const data = ctx.getImageData(sx, sy, sw, sh).data;

            let bestDist = 0, txtR = 17, txtG = 17, txtB = 17;
            const step = Math.max(4, Math.floor(data.length / 4 / 800) * 4);
            for (let i = 0; i < data.length; i += step) {
                const r = data[i], g = data[i + 1], b = data[i + 2];
                const dist = Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB);
                if (dist > bestDist) {
                    bestDist = dist;
                    txtR = r; txtG = g; txtB = b;
                }
            }
            if (bestDist < 40) {
                const lum = 0.299 * bgR + 0.587 * bgG + 0.114 * bgB;
                txtR = txtG = txtB = lum > 128 ? 17 : 255;
            }
            return { bg: toHex(bgR, bgG, bgB), text: toHex(txtR, txtG, txtB) };
        } catch (_) {
            return { bg: '#ffffff', text: '#111111' };
        }
    }

    function detectFontStyle(item, styles, page) {
        let realName = '';
        try {
            const obj = page && page.commonObjs && page.commonObjs.has(item.fontName)
                ? page.commonObjs.get(item.fontName)
                : null;
            if (obj && obj.name) realName = obj.name;
        } catch (_) {}
        const name = (item.fontName || '').toLowerCase();
        const styleFamily = ((styles && styles[item.fontName] && styles[item.fontName].fontFamily) || '').toLowerCase();
        const combined = (realName + ' ' + name + ' ' + styleFamily).toLowerCase();
        const isBold = /bold|black|heavy|semibold|demi|medi|700|800|900|-b\b|_b\b/.test(combined);
        const isItalic = /italic|oblique|-i\b|_i\b/.test(combined);
        let family = 'Helvetica, Arial, sans-serif';
        if (/times|serif|georgia|cambria|garamond|palatino|merriweather/.test(combined) && !/sans/.test(combined)) {
            family = '"Times New Roman", Georgia, serif';
        } else if (/courier|mono|consolas|menlo|fira/.test(combined)) {
            family = '"Courier New", monospace';
        }
        return { family, isBold, isItalic };
    }

    function groupTextLines(items, viewport, styles, page) {
        const lines = [];
        for (const item of items) {
            if (!item.str || !item.str.trim()) continue;
            const tx = pdfjsLib.Util.transform(viewport.transform, item.transform);
            const fontHeight = Math.hypot(tx[2], tx[3]) || Math.abs(item.height * viewport.scale) || 12;
            const x = tx[4];
            const y = tx[5] - fontHeight * 0.85;
            const width = Math.max(item.width * viewport.scale, fontHeight * 0.5);
            const height = fontHeight * 1.15;
            const fontInfo = detectFontStyle(item, styles, page);

            let line = lines.find(l =>
                Math.abs(l.baseline - tx[5]) < fontHeight * 0.35 &&
                x >= l.x - 4 &&
                x <= l.x + l.width + fontHeight * 1.1
            );
            if (line) {
                const gap = x - (line.x + line.width);
                line.text += (gap > fontHeight * 0.18 ? ' ' : '') + item.str;
                line.width = Math.max(line.width, (x + width) - line.x);
                line.height = Math.max(line.height, height);
                line.fontSize = Math.max(line.fontSize, fontHeight);
            } else {
                lines.push({
                    text: item.str, x, y, width, height,
                    fontSize: fontHeight, baseline: tx[5], fontInfo
                });
            }
        }
        return lines;
    }

    async function activateEditExistingText() {
        if (editTextActive) {
            clearHotspots();
            showToast('Edit Text mode off.', 'info');
            return;
        }
        if (typeof currentPdfDoc === 'undefined' || !currentPdfDoc) {
            showToast('Please open a PDF first.', 'warning');
            return;
        }
        clearHotspots();
        showProgress('Detecting editable text...');
        try {
            const bytes = await currentPdfDoc.save();
            const pdf = await pdfjsLib.getDocument(bytes).promise;
            const wrappers = document.querySelectorAll('.page-wrapper');
            let totalHotspots = 0;

            for (let i = 0; i < wrappers.length && i < pdf.numPages; i++) {
                const w = wrappers[i];
                const overlay = w.querySelector('.interaction-layer');
                const canvas = w.querySelector('canvas');
                if (!overlay || !canvas) continue;
                const domW = parseFloat(w.dataset.originalWidth) || canvas.clientWidth;
                const page = await pdf.getPage(i + 1);
                const baseVP = page.getViewport({ scale: 1.0 });
                const scale = domW / baseVP.width;
                const vp = page.getViewport({ scale });
                const content = await page.getTextContent();
                const lines = groupTextLines(content.items, vp, content.styles, page);

                lines.forEach(line => {
                    const hs = document.createElement('div');
                    hs.className = 'pdf-text-hotspot';
                    hs.style.left = `${Math.max(0, line.x - 2)}px`;
                    hs.style.top = `${Math.max(0, line.y - 1)}px`;
                    hs.style.width = `${line.width + 6}px`;
                    hs.style.height = `${line.height + 2}px`;
                    hs.title = 'Click to edit or delete this text';

                    hs.addEventListener('click', (e) => {
                        e.stopPropagation();
                        const colors = sampleBgAndTextColors(canvas, line.x, line.y, line.width, line.height);

                        // 1. Place seamless auto-cover matching exact sampled background
                        const cover = document.createElement('div');
                        cover.className = 'whiteout-element existing-text-cover';
                        cover.style.left = `${Math.max(0, line.x - 2)}px`;
                        cover.style.top = `${Math.max(0, line.y - 1)}px`;
                        cover.style.width = `${line.width + 6}px`;
                        cover.style.height = `${line.height + 3}px`;
                        cover.style.backgroundColor = colors.bg;
                        cover.style.border = 'none';
                        overlay.appendChild(cover);

                        // 2. Spawn pixel-aligned editable text box (drag bar floats above so Y matches!)
                        const box = document.createElement('div');
                        box.className = 'added-text-element editing-existing-text';
                        box.style.left = `${Math.max(0, line.x)}px`;
                        box.style.top = `${Math.max(0, line.y)}px`;
                        box.style.fontSize = `${line.fontSize.toFixed(1)}px`;
                        box.style.color = colors.text;
                        box.style.fontFamily = line.fontInfo.family;
                        if (line.fontInfo.isBold) box.style.fontWeight = 'bold';
                        if (line.fontInfo.isItalic) box.style.fontStyle = 'italic';
                        box.dataset.scale = '1';

                        const bar = document.createElement('div');
                        bar.className = 'element-drag-bar';
                        bar.innerHTML = '<i class="fa-solid fa-grip-lines"></i>';

                        const del = document.createElement('button');
                        del.className = 'element-delete-btn';
                        del.title = 'Delete this text';
                        del.innerHTML = '×';
                        del.addEventListener('click', (ev) => {
                            ev.stopPropagation();
                            box.remove(); // Leaves background cover => text cleanly deleted
                        });

                        const txt = document.createElement('div');
                        txt.className = 'text-content';
                        txt.contentEditable = 'true';
                        txt.innerText = line.text;
                        txt.style.minWidth = `${Math.max(24, line.width)}px`;

                        box.appendChild(bar);
                        box.appendChild(del);
                        box.appendChild(txt);
                        overlay.appendChild(box);
                        if (typeof attachDrag === 'function') attachDrag(box, bar);

                        hs.remove();
                        txt.focus();
                        // Place cursor cleanly at end of text
                        try {
                            const range = document.createRange();
                            range.selectNodeContents(txt);
                            range.collapse(false);
                            const sel = window.getSelection();
                            sel.removeAllRanges();
                            sel.addRange(range);
                        } catch (_) {}
                    });

                    overlay.appendChild(hs);
                    totalHotspots++;
                });
            }
            hideProgress();
            if (totalHotspots === 0) {
                showToast('No selectable text found (scanned PDF). Use Whiteout or OCR.', 'warning');
                return;
            }
            editTextActive = true;
            document.querySelectorAll('.sidebar-tool-btn[data-editor-tool="edit-existing-text"]').forEach(b => b.classList.add('active'));
            showToast(`Found ${totalHotspots} text lines — click any text to edit or delete!`, 'success');
        } catch (err) {
            console.error(err);
            hideProgress();
            showToast('Failed to scan text: ' + err.message, 'error');
        }
    }

    document.addEventListener('DOMContentLoaded', () => {
        document.querySelector('.sidebar-tool-btn[data-editor-tool="edit-existing-text"]')?.addEventListener('click', (e) => {
            e.stopImmediatePropagation();
            activateEditExistingText();
        }, true);

        document.querySelectorAll('#bottom-toolbar .tool-btn[data-tool]').forEach(btn => {
            btn.addEventListener('click', () => { if (editTextActive) clearHotspots(); });
        });
    });
})();
