/* =====================================================================
   EDIT EXISTING PDF TEXT — EdityourPDF (Sejda-style, 100% Client-Side)
   Extracts text positions from pdf.js, overlays clickable hotspots,
   samples canvas background color, and lets users edit or delete text
   directly on top of the PDF.
   ===================================================================== */

(function () {
    'use strict';

    let editTextActive = false;

    function clearHotspots() {
        document.querySelectorAll('.pdf-text-hotspot').forEach(el => el.remove());
        document.querySelectorAll('.sidebar-tool-btn[data-editor-tool="edit-existing-text"]').forEach(b => b.classList.remove('active'));
        editTextActive = false;
    }

    function sampleBackgroundHex(canvas, x, y, w, h) {
        try {
            const ctx = canvas.getContext('2d');
            const scaleX = canvas.width / (parseFloat(canvas.style.width) || canvas.width);
            const scaleY = canvas.height / (parseFloat(canvas.style.height) || canvas.height);
            const sx = Math.max(0, Math.min(canvas.width - 1, Math.floor((x - 2) * scaleX)));
            const sy = Math.max(0, Math.min(canvas.height - 1, Math.floor((y + h * 0.5) * scaleY)));
            const px = ctx.getImageData(sx, sy, 1, 1).data;
            const toHex = (n) => n.toString(16).padStart(2, '0');
            return `#${toHex(px[0])}${toHex(px[1])}${toHex(px[2])}`;
        } catch (_) {
            return '#ffffff';
        }
    }

    function groupTextLines(items, viewport) {
        const lines = [];
        for (const item of items) {
            if (!item.str || !item.str.trim()) continue;
            const tx = pdfjsLib.Util.transform(viewport.transform, item.transform);
            const fontHeight = Math.hypot(tx[2], tx[3]) || Math.abs(item.height * viewport.scale) || 12;
            const x = tx[4];
            const y = tx[5] - fontHeight * 0.85;
            const width = Math.max(item.width * viewport.scale, fontHeight * 0.5);
            const height = fontHeight * 1.15;

            // Merge contiguous items on the same horizontal baseline
            let line = lines.find(l => Math.abs(l.baseline - tx[5]) < fontHeight * 0.45 && x >= l.x - 4 && x <= l.x + l.width + fontHeight * 1.5);
            if (line) {
                const gap = x - (line.x + line.width);
                line.text += (gap > fontHeight * 0.2 ? ' ' : '') + item.str;
                line.width = Math.max(line.width, (x + width) - line.x);
                line.height = Math.max(line.height, height);
                line.fontSize = Math.max(line.fontSize, fontHeight);
            } else {
                lines.push({ text: item.str, x, y, width, height, fontSize: fontHeight, baseline: tx[5] });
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
                const lines = groupTextLines(content.items, vp);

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
                        const bgHex = sampleBackgroundHex(canvas, line.x, line.y, line.width, line.height);

                        // 1. Place auto-cover rectangle over original text
                        const cover = document.createElement('div');
                        cover.className = 'whiteout-element';
                        cover.style.left = `${Math.max(0, line.x - 2)}px`;
                        cover.style.top = `${Math.max(0, line.y - 1)}px`;
                        cover.style.width = `${line.width + 6}px`;
                        cover.style.height = `${line.height + 2}px`;
                        cover.style.background = bgHex;
                        cover.style.border = 'none';
                        overlay.appendChild(cover);

                        // 2. Spawn editable text replacement at the exact same spot
                        const box = document.createElement('div');
                        box.className = 'added-text-element editing-existing-text';
                        box.style.left = `${Math.max(0, line.x)}px`;
                        box.style.top = `${Math.max(0, line.y)}px`;
                        box.style.fontSize = `${Math.round(line.fontSize)}px`;
                        box.style.color = '#111111';
                        box.dataset.scale = '1';

                        const bar = document.createElement('div');
                        bar.className = 'element-drag-bar';
                        const del = document.createElement('button');
                        del.className = 'delete-btn';
                        del.title = 'Delete this text';
                        del.innerHTML = '×';
                        del.addEventListener('click', (ev) => {
                            ev.stopPropagation();
                            box.remove(); // Leaves cover behind => text deleted!
                        });

                        const txt = document.createElement('div');
                        txt.className = 'text-content';
                        txt.contentEditable = 'true';
                        txt.innerText = line.text;
                        txt.style.minWidth = `${Math.max(30, line.width)}px`;

                        box.appendChild(bar);
                        box.appendChild(del);
                        box.appendChild(txt);
                        overlay.appendChild(box);
                        if (typeof attachDrag === 'function') attachDrag(box, bar);

                        hs.remove();
                        txt.focus();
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

        // Auto-turn off hotspots when user switches to another bottom tool
        document.querySelectorAll('#bottom-toolbar .tool-btn[data-tool]').forEach(btn => {
            btn.addEventListener('click', () => { if (editTextActive) clearHotspots(); });
        });
    });
})();
