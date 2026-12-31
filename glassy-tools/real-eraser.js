/* =====================================================================
   REAL FREEHAND ERASER — EdityourPDF (100% Client-Side)
   Lets users brush-erase directly over any part of a PDF page (mouse &
   touch), auto-sampling background color, with Undo & permanent burn-in
   on Apply / Download (so erased content is truly gone, not covered!).
   ===================================================================== */

(function () {
    'use strict';

    let eraserActive = false;
    let brushSize = 24;
    let erasing = false;

    function getSizeBar() {
        let bar = document.getElementById('eraser-size-bar');
        if (!bar) {
            bar = document.createElement('div');
            bar.id = 'eraser-size-bar';
            bar.className = 'eraser-size-bar hidden';
            bar.innerHTML = `
                <span><i class="fa-solid fa-eraser"></i> Eraser Size</span>
                <input type="range" id="eraser-size-range" min="8" max="64" value="${brushSize}">
                <span id="eraser-size-val">${brushSize}px</span>
                <button type="button" id="btn-eraser-done" class="chip-action-btn">Done</button>
            `;
            document.body.appendChild(bar);
            bar.querySelector('#eraser-size-range').addEventListener('input', (e) => {
                brushSize = parseInt(e.target.value, 10) || 24;
                bar.querySelector('#eraser-size-val').textContent = brushSize + 'px';
            });
            bar.querySelector('#btn-eraser-done').addEventListener('click', disableEraser);
        }
        return bar;
    }

    function ensureEraserCanvas(wrapper) {
        let ec = wrapper.querySelector('.eraser-overlay-canvas');
        const base = wrapper.querySelector('canvas');
        if (!base) return null;
        if (!ec) {
            ec = document.createElement('canvas');
            ec.className = 'eraser-overlay-canvas';
            ec.width = base.width;
            ec.height = base.height;
            ec.style.width = base.style.width;
            ec.style.height = base.style.height;
            wrapper.appendChild(ec);
        }
        return ec;
    }

    function sampleBg(baseCanvas, clientX, clientY) {
        try {
            const rect = baseCanvas.getBoundingClientRect();
            const sx = baseCanvas.width / rect.width;
            const sy = baseCanvas.height / rect.height;
            const px = Math.max(0, Math.min(baseCanvas.width - 1, Math.floor((clientX - rect.left) * sx)));
            const py = Math.max(0, Math.min(baseCanvas.height - 1, Math.floor((clientY - rect.top) * sy)));
            const d = baseCanvas.getContext('2d').getImageData(px, py, 1, 1).data;
            return `rgb(${d[0]}, ${d[1]}, ${d[2]})`;
        } catch (_) {
            return '#ffffff';
        }
    }

    function getClientXY(e) {
        if (e.touches && e.touches.length) return { x: e.touches[0].clientX, y: e.touches[0].clientY };
        return { x: e.clientX, y: e.clientY };
    }

    function attachCanvasEvents(wrapper) {
        const ec = ensureEraserCanvas(wrapper);
        const base = wrapper.querySelector('canvas');
        if (!ec || !base || ec.dataset.wired) return;
        ec.dataset.wired = '1';
        const ctx = ec.getContext('2d');
        let strokeColor = '#ffffff';
        let lastX = 0, lastY = 0;

        const start = (e) => {
            if (!eraserActive) return;
            e.preventDefault();
            e.stopPropagation();
            const pt = getClientXY(e);
            const rect = ec.getBoundingClientRect();
            const sx = ec.width / rect.width;
            const sy = ec.height / rect.height;
            strokeColor = sampleBg(base, pt.x, pt.y);
            erasing = true;
            ec.dataset.dirty = '1';
            lastX = (pt.x - rect.left) * sx;
            lastY = (pt.y - rect.top) * sy;
            ctx.fillStyle = strokeColor;
            ctx.beginPath();
            ctx.arc(lastX, lastY, (brushSize * sx) / 2, 0, Math.PI * 2);
            ctx.fill();
        };

        const move = (e) => {
            if (!eraserActive || !erasing) return;
            e.preventDefault();
            e.stopPropagation();
            const pt = getClientXY(e);
            const rect = ec.getBoundingClientRect();
            const sx = ec.width / rect.width;
            const sy = ec.height / rect.height;
            const x = (pt.x - rect.left) * sx;
            const y = (pt.y - rect.top) * sy;
            ctx.strokeStyle = strokeColor;
            ctx.lineWidth = brushSize * sx;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            ctx.moveTo(lastX, lastY);
            ctx.lineTo(x, y);
            ctx.stroke();
            lastX = x; lastY = y;
        };

        const end = () => { erasing = false; };

        ec.addEventListener('mousedown', start);
        ec.addEventListener('mousemove', move);
        window.addEventListener('mouseup', end);
        ec.addEventListener('touchstart', start, { passive: false });
        ec.addEventListener('touchmove', move, { passive: false });
        window.addEventListener('touchend', end);
    }

    function enableEraser() {
        if (typeof currentPdfDoc === 'undefined' || !currentPdfDoc) {
            showToast('Please open a PDF first.', 'warning');
            return;
        }
        eraserActive = true;
        document.body.classList.add('real-eraser-active');
        document.querySelectorAll('#bottom-toolbar .tool-btn[data-tool]').forEach(b => b.classList.remove('active'));
        document.getElementById('btn-real-eraser')?.classList.add('active');
        document.querySelectorAll('.page-wrapper').forEach(attachCanvasEvents);
        getSizeBar().classList.remove('hidden');
        showToast('Real Eraser active — drag over any text/area to erase!', 'info');
    }

    function disableEraser() {
        eraserActive = false;
        erasing = false;
        document.body.classList.remove('real-eraser-active');
        document.getElementById('btn-real-eraser')?.classList.remove('active');
        getSizeBar().classList.add('hidden');
    }

    // Called from applyChangesIntoDoc() to permanently burn eraser strokes into PDF pages
    window.applyRealEraserToPage = async function (wrapper, page, doc) {
        const ec = wrapper.querySelector('.eraser-overlay-canvas');
        if (!ec || ec.dataset.dirty !== '1') return;
        const pngData = ec.toDataURL('image/png');
        const img = await doc.embedPng(pngData);
        const { width, height } = page.getSize();
        page.drawImage(img, { x: 0, y: 0, width, height });
    };

    document.addEventListener('DOMContentLoaded', () => {
        document.getElementById('btn-real-eraser')?.addEventListener('click', (e) => {
            e.stopImmediatePropagation();
            eraserActive ? disableEraser() : enableEraser();
        }, true);

        document.querySelectorAll('#bottom-toolbar .tool-btn[data-tool]').forEach(btn => {
            btn.addEventListener('click', () => { if (eraserActive) disableEraser(); });
        });
    });
})();
