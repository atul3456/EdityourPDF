/* =====================================================================
   EXTRA PDF TOOLS — EdityourPDF (100% Client-Side)
   1. PDF to Grayscale (B&W)
   2. N-up PDF (2 or 4 pages per A4 sheet)
   3. Flatten PDF (lock forms, annotations & edits)
   4. Reverse Page Order
   5. Header & Footer Adder
   6. Edit PDF Metadata
   7. Crop PDF Margins
   ===================================================================== */

(function () {
    'use strict';

    function openExtraSection(sectionId) {
        document.querySelectorAll('section, .workspace-container, .bottom-toolbar').forEach(el => {
            el.classList.add('hidden');
        });
        const home = document.getElementById('home-dashboard');
        if (home) home.classList.add('hidden');
        const target = document.getElementById(sectionId);
        if (target) {
            target.classList.remove('hidden');
            target.classList.add('view-enter');
            target.addEventListener('animationend', () => target.classList.remove('view-enter'), { once: true });
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function wirePdfDrop(dropId, inputId, onFile) {
        const drop = document.getElementById(dropId);
        const inp = document.getElementById(inputId);
        if (!drop || !inp) return;
        drop.addEventListener('click', () => inp.click());
        drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('drag-over'); });
        drop.addEventListener('dragleave', () => drop.classList.remove('drag-over'));
        drop.addEventListener('drop', (e) => {
            e.preventDefault();
            drop.classList.remove('drag-over');
            const f = e.dataTransfer?.files?.[0];
            if (f) onFile(f);
        });
        inp.addEventListener('change', (e) => {
            const f = e.target.files?.[0];
            if (f) onFile(f);
            inp.value = '';
        });
    }

    function hexToRgb01(hex) {
        const h = (hex || '#333333').replace('#', '');
        const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
        return PDFLib.rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
    }

    function isPdf(file) {
        if (!file || (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf'))) {
            showToast('Please upload a valid PDF file.', 'warning');
            return false;
        }
        return true;
    }

    document.addEventListener('DOMContentLoaded', () => {
        // Card routing
        const cardMap = {
            'card-grayscale': 'grayscale-section',
            'card-nup': 'nup-section',
            'card-flatten': 'flatten-section',
            'card-reverse': 'reverse-section',
            'card-header-footer': 'header-footer-section',
            'card-edit-metadata': 'edit-metadata-section',
            'card-crop-margins': 'crop-margins-section'
        };
        Object.entries(cardMap).forEach(([cardId, secId]) => {
            document.getElementById(cardId)?.addEventListener('click', () => openExtraSection(secId));
        });

        // Support deep links (?tool=grayscale etc.)
        const toolParam = new URLSearchParams(window.location.search).get('tool');
        const paramMap = {
            'grayscale': 'grayscale-section',
            'nup': 'nup-section',
            'flatten': 'flatten-section',
            'reverse': 'reverse-section',
            'header-footer': 'header-footer-section',
            'edit-metadata': 'edit-metadata-section',
            'crop-margins': 'crop-margins-section'
        };
        if (toolParam && paramMap[toolParam]) openExtraSection(paramMap[toolParam]);

        // 1. PDF TO GRAYSCALE (B&W)
        wirePdfDrop('grayscale-drop-zone', 'grayscale-upload-input', async (file) => {
            if (!isPdf(file)) return;
            showProgress('Converting PDF to Grayscale...');
            try {
                const scale = parseFloat(document.getElementById('grayscale-scale')?.value || '1.5');
                const pdf = await pdfjsLib.getDocument(await file.arrayBuffer()).promise;
                const newPdf = await PDFLib.PDFDocument.create();
                for (let i = 1; i <= pdf.numPages; i++) {
                    showProgress(`Converting page ${i} of ${pdf.numPages} to B&W...`);
                    const page = await pdf.getPage(i);
                    const origVP = page.getViewport({ scale: 1.0 });
                    const vp = page.getViewport({ scale });
                    const cvs = document.createElement('canvas');
                    cvs.width = vp.width; cvs.height = vp.height;
                    const ctx = cvs.getContext('2d');
                    await page.render({ canvasContext: ctx, viewport: vp }).promise;
                    const imgData = ctx.getImageData(0, 0, cvs.width, cvs.height);
                    const d = imgData.data;
                    for (let p = 0; p < d.length; p += 4) {
                        const g = Math.round(0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2]);
                        d[p] = g; d[p + 1] = g; d[p + 2] = g;
                    }
                    ctx.putImageData(imgData, 0, 0);
                    const embedded = await newPdf.embedJpg(cvs.toDataURL('image/jpeg', 0.85));
                    const outPage = newPdf.addPage([origVP.width, origVP.height]);
                    outPage.drawImage(embedded, { x: 0, y: 0, width: origVP.width, height: origVP.height });
                }
                const bytes = await newPdf.save({ useObjectStreams: true });
                const info = document.createElement('div');
                info.className = 'compress-stats';
                [
                    ['Original:', formatFileSize(file.size), ''],
                    ['Grayscale B&W:', formatFileSize(bytes.length), 'stat-good']
                ].forEach(([lbl, val, cls]) => {
                    const row = document.createElement('div');
                    row.className = 'stat-row' + (cls ? ' ' + cls : '');
                    const sp = document.createElement('span'); sp.textContent = lbl;
                    const st = document.createElement('strong'); st.textContent = val;
                    row.appendChild(sp); row.appendChild(document.createTextNode(' ')); row.appendChild(st);
                    info.appendChild(row);
                });
                showSuccess(new Blob([bytes], { type: 'application/pdf' }), 'bw_' + file.name, info);
            } catch (e) {
                console.error(e); hideProgress();
                showToast('Grayscale failed: ' + e.message, 'error');
            }
        });

        // 2. N-UP PDF (2 or 4 Pages per A4 Sheet)
        wirePdfDrop('nup-drop-zone', 'nup-upload-input', async (file) => {
            if (!isPdf(file)) return;
            const perSheet = parseInt(document.getElementById('nup-count')?.value || '2', 10);
            const showBorder = !!document.getElementById('nup-border')?.checked;
            showProgress(`Creating ${perSheet}-up A4 layout...`);
            try {
                const pdf = await pdfjsLib.getDocument(await file.arrayBuffer()).promise;
                const outPdf = await PDFLib.PDFDocument.create();
                const sheetW = perSheet === 2 ? 841.89 : 595.28; // A4 landscape for 2-up, portrait for 4-up
                const sheetH = perSheet === 2 ? 595.28 : 841.89;
                const cols = 2;
                const rows = perSheet === 2 ? 1 : 2;
                const margin = 18;
                const gap = 12;
                const cellW = (sheetW - margin * 2 - gap * (cols - 1)) / cols;
                const cellH = (sheetH - margin * 2 - gap * (rows - 1)) / rows;

                let sheet = null;
                for (let i = 1; i <= pdf.numPages; i++) {
                    showProgress(`Placing page ${i} of ${pdf.numPages}...`);
                    const slot = (i - 1) % perSheet;
                    if (slot === 0) sheet = outPdf.addPage([sheetW, sheetH]);
                    const p = await pdf.getPage(i);
                    const vp = p.getViewport({ scale: 1.5 });
                    const cvs = document.createElement('canvas');
                    cvs.width = vp.width; cvs.height = vp.height;
                    await p.render({ canvasContext: cvs.getContext('2d'), viewport: vp }).promise;
                    const img = await outPdf.embedJpg(cvs.toDataURL('image/jpeg', 0.85));

                    const col = slot % cols;
                    const row = Math.floor(slot / cols);
                    const x0 = margin + col * (cellW + gap);
                    const y0 = sheetH - margin - (row + 1) * cellH - row * gap;

                    const fit = Math.min(cellW / vp.width, cellH / vp.height);
                    const dw = vp.width * fit;
                    const dh = vp.height * fit;
                    const dx = x0 + (cellW - dw) / 2;
                    const dy = y0 + (cellH - dh) / 2;
                    sheet.drawImage(img, { x: dx, y: dy, width: dw, height: dh });
                    if (showBorder) {
                        sheet.drawRectangle({ x: dx, y: dy, width: dw, height: dh, borderWidth: 0.75, borderColor: PDFLib.rgb(0.65, 0.65, 0.65) });
                    }
                }
                const bytes = await outPdf.save({ useObjectStreams: true });
                showSuccess(new Blob([bytes], { type: 'application/pdf' }), `${perSheet}up_` + file.name);
            } catch (e) {
                console.error(e); hideProgress();
                showToast('N-up failed: ' + e.message, 'error');
            }
        });

        // 3. FLATTEN PDF
        wirePdfDrop('flatten-drop-zone', 'flatten-upload-input', async (file) => {
            if (!isPdf(file)) return;
            const rasterize = !!document.getElementById('flatten-rasterize')?.checked;
            showProgress('Flattening PDF...');
            try {
                if (rasterize) {
                    const pdf = await pdfjsLib.getDocument(await file.arrayBuffer()).promise;
                    const newPdf = await PDFLib.PDFDocument.create();
                    for (let i = 1; i <= pdf.numPages; i++) {
                        showProgress(`Locking page ${i} of ${pdf.numPages}...`);
                        const p = await pdf.getPage(i);
                        const origVP = p.getViewport({ scale: 1.0 });
                        const vp = p.getViewport({ scale: 2.0 });
                        const cvs = document.createElement('canvas');
                        cvs.width = vp.width; cvs.height = vp.height;
                        await p.render({ canvasContext: cvs.getContext('2d'), viewport: vp }).promise;
                        const img = await newPdf.embedJpg(cvs.toDataURL('image/jpeg', 0.9));
                        const np = newPdf.addPage([origVP.width, origVP.height]);
                        np.drawImage(img, { x: 0, y: 0, width: origVP.width, height: origVP.height });
                    }
                    const bytes = await newPdf.save({ useObjectStreams: true });
                    showSuccess(new Blob([bytes], { type: 'application/pdf' }), 'flattened_' + file.name);
                } else {
                    const doc = await PDFLib.PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
                    try { doc.getForm().flatten(); } catch (_) {}
                    const bytes = await doc.save({ useObjectStreams: true });
                    showSuccess(new Blob([bytes], { type: 'application/pdf' }), 'flattened_' + file.name);
                }
            } catch (e) {
                console.error(e); hideProgress();
                showToast('Flatten failed: ' + e.message, 'error');
            }
        });

        // 4. REVERSE PAGE ORDER (100% lossless!)
        wirePdfDrop('reverse-drop-zone', 'reverse-upload-input', async (file) => {
            if (!isPdf(file)) return;
            showProgress('Reversing page order...');
            try {
                const src = await PDFLib.PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
                const out = await PDFLib.PDFDocument.create();
                const indices = src.getPageIndices().reverse();
                const pages = await out.copyPages(src, indices);
                pages.forEach(p => out.addPage(p));
                const bytes = await out.save({ useObjectStreams: true });
                showSuccess(new Blob([bytes], { type: 'application/pdf' }), 'reversed_' + file.name);
            } catch (e) {
                console.error(e); hideProgress();
                showToast('Reverse failed: ' + e.message, 'error');
            }
        });

        // 5. HEADER & FOOTER ADDER (100% lossless!)
        let hfFile = null;
        wirePdfDrop('hf-drop-zone', 'hf-upload-input', (file) => {
            if (!isPdf(file)) return;
            hfFile = file;
            document.getElementById('hf-drop-zone')?.classList.add('hidden');
            document.getElementById('hf-options')?.classList.remove('hidden');
            const info = document.getElementById('hf-file-info');
            if (info) { info.innerText = `Selected: ${file.name}`; info.style.display = 'block'; }
        });
        document.getElementById('btn-process-hf')?.addEventListener('click', async () => {
            if (!hfFile) return;
            showProgress('Adding Header & Footer...');
            try {
                const headerTxt = document.getElementById('hf-header-text')?.value || '';
                const footerTxt = document.getElementById('hf-footer-text')?.value || '';
                const addPageNum = !!document.getElementById('hf-page-num')?.checked;
                const fontSize = Math.max(6, Math.min(36, parseInt(document.getElementById('hf-font-size')?.value || '10', 10)));
                const color = hexToRgb01(document.getElementById('hf-color')?.value || '#333333');

                const doc = await PDFLib.PDFDocument.load(await hfFile.arrayBuffer(), { ignoreEncryption: true });
                const font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
                const pages = doc.getPages();
                const total = pages.length;

                pages.forEach((page, i) => {
                    const { width, height } = page.getSize();
                    if (headerTxt) {
                        const tw = font.widthOfTextAtSize(headerTxt, fontSize);
                        page.drawText(headerTxt, { x: Math.max(20, (width - tw) / 2), y: height - 24, size: fontSize, font, color });
                    }
                    const footParts = [];
                    if (footerTxt) footParts.push(footerTxt);
                    if (addPageNum) footParts.push(`Page ${i + 1} of ${total}`);
                    const finalFoot = footParts.join('   |   ');
                    if (finalFoot) {
                        const fw = font.widthOfTextAtSize(finalFoot, fontSize);
                        page.drawText(finalFoot, { x: Math.max(20, (width - fw) / 2), y: 16, size: fontSize, font, color });
                    }
                });
                const bytes = await doc.save({ useObjectStreams: true });
                showSuccess(new Blob([bytes], { type: 'application/pdf' }), 'hf_' + hfFile.name);
                hfFile = null;
                document.getElementById('hf-options')?.classList.add('hidden');
                document.getElementById('hf-drop-zone')?.classList.remove('hidden');
            } catch (e) {
                console.error(e); hideProgress();
                showToast('Header/Footer failed: ' + e.message, 'error');
            }
        });

        // 6. EDIT PDF METADATA (100% lossless!)
        let metaFile = null;
        wirePdfDrop('emeta-drop-zone', 'emeta-upload-input', async (file) => {
            if (!isPdf(file)) return;
            try {
                const doc = await PDFLib.PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
                metaFile = file;
                document.getElementById('emeta-title').value = doc.getTitle() || '';
                document.getElementById('emeta-author').value = doc.getAuthor() || '';
                document.getElementById('emeta-subject').value = doc.getSubject() || '';
                document.getElementById('emeta-keywords').value = (doc.getKeywords() || '');
                document.getElementById('emeta-drop-zone')?.classList.add('hidden');
                document.getElementById('emeta-options')?.classList.remove('hidden');
            } catch (e) {
                console.error(e);
                showToast('Could not read metadata: ' + e.message, 'error');
            }
        });
        document.getElementById('btn-clear-emeta')?.addEventListener('click', () => {
            ['emeta-title', 'emeta-author', 'emeta-subject', 'emeta-keywords'].forEach(id => {
                const el = document.getElementById(id); if (el) el.value = '';
            });
        });
        document.getElementById('btn-save-emeta')?.addEventListener('click', async () => {
            if (!metaFile) return;
            showProgress('Saving Metadata...');
            try {
                const doc = await PDFLib.PDFDocument.load(await metaFile.arrayBuffer(), { ignoreEncryption: true });
                doc.setTitle(document.getElementById('emeta-title').value.trim());
                doc.setAuthor(document.getElementById('emeta-author').value.trim());
                doc.setSubject(document.getElementById('emeta-subject').value.trim());
                const kw = document.getElementById('emeta-keywords').value.trim();
                doc.setKeywords(kw ? kw.split(',').map(s => s.trim()).filter(Boolean) : []);
                const bytes = await doc.save({ useObjectStreams: true });
                showSuccess(new Blob([bytes], { type: 'application/pdf' }), 'meta_' + metaFile.name);
                metaFile = null;
                document.getElementById('emeta-options')?.classList.add('hidden');
                document.getElementById('emeta-drop-zone')?.classList.remove('hidden');
            } catch (e) {
                console.error(e); hideProgress();
                showToast('Save metadata failed: ' + e.message, 'error');
            }
        });

        // 7. CROP PDF MARGINS (100% lossless!)
        let cropMarginFile = null;
        wirePdfDrop('cmargin-drop-zone', 'cmargin-upload-input', (file) => {
            if (!isPdf(file)) return;
            cropMarginFile = file;
            document.getElementById('cmargin-drop-zone')?.classList.add('hidden');
            document.getElementById('cmargin-options')?.classList.remove('hidden');
            const info = document.getElementById('cmargin-file-info');
            if (info) { info.innerText = `Selected: ${file.name}`; info.style.display = 'block'; }
        });
        document.getElementById('btn-process-cmargin')?.addEventListener('click', async () => {
            if (!cropMarginFile) return;
            showProgress('Cropping PDF margins...');
            try {
                const top = Math.max(0, parseFloat(document.getElementById('cmargin-top')?.value || '0'));
                const bottom = Math.max(0, parseFloat(document.getElementById('cmargin-bottom')?.value || '0'));
                const left = Math.max(0, parseFloat(document.getElementById('cmargin-left')?.value || '0'));
                const right = Math.max(0, parseFloat(document.getElementById('cmargin-right')?.value || '0'));

                const doc = await PDFLib.PDFDocument.load(await cropMarginFile.arrayBuffer(), { ignoreEncryption: true });
                doc.getPages().forEach(page => {
                    const box = page.getMediaBox();
                    const nw = Math.max(50, box.width - left - right);
                    const nh = Math.max(50, box.height - top - bottom);
                    page.setCropBox(box.x + left, box.y + bottom, nw, nh);
                    page.setMediaBox(box.x + left, box.y + bottom, nw, nh);
                });
                const bytes = await doc.save({ useObjectStreams: true });
                showSuccess(new Blob([bytes], { type: 'application/pdf' }), 'cropped_' + cropMarginFile.name);
                cropMarginFile = null;
                document.getElementById('cmargin-options')?.classList.add('hidden');
                document.getElementById('cmargin-drop-zone')?.classList.remove('hidden');
            } catch (e) {
                console.error(e); hideProgress();
                showToast('Crop margins failed: ' + e.message, 'error');
            }
        });
    });
})();
