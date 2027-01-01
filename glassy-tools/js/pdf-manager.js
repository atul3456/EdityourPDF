// PDF Manager Logic - Complete Suite
// Includes: Editor, Merge, Photo-to-PDF, PDF-to-PPT/Word/Writer

// --- DOM Elements ---
const homeDashboard = document.getElementById('home-dashboard');
const mergeSection = document.getElementById('merge-section');
const editorWorkspace = document.getElementById('editor-workspace');
const bottomToolbar = document.getElementById('bottom-toolbar');

// Editor Components
const pdfMainContainer = document.getElementById('pdf-main-container');
const textOptions = document.getElementById('text-options');
const zoomDisplay = document.getElementById('zoom-level-display');

// Inputs
const pdfUploadInput = document.getElementById('pdf-upload-input');
const pdfDropZone = document.getElementById('pdf-drop-zone');
const mergeUploadInput = document.getElementById('merge-upload-input');
const mergeDropZone = document.getElementById('merge-drop-zone');

// State
let currentPdfDoc = null;
let currentTool = 'cursor';
let currentZoom = 1.0;
let finalDownloadBlob = null;

document.addEventListener('DOMContentLoaded', () => {
    setupNavigation();
    setupTools();
    setupZoom();
    setupConverters();
    setupEditorSidebar();
});

// --- Navigation & View Management ---
function setupNavigation() {
    console.log('Setting up navigation...');

    // Top & Drawer Navigation Links
    document.getElementById('nav-pdf-tools')?.addEventListener('click', (e) => { e.preventDefault(); showView('home'); });
    document.getElementById('nav-img-editor')?.addEventListener('click', () => { window.location.href = 'pages/image-editor.html'; });
    document.getElementById('drawer-pdf-tools')?.addEventListener('click', (e) => { e.preventDefault(); closeMobileDrawer(); showView('home'); });
    document.getElementById('drawer-img-editor')?.addEventListener('click', () => { closeMobileDrawer(); window.location.href = 'pages/image-editor.html'; });

    // Hamburger / Mobile Drawer
    const hamburger = document.getElementById('nav-hamburger');
    const drawer = document.getElementById('nav-drawer');
    const drawerOverlay = document.getElementById('nav-drawer-overlay');
    const openMobileDrawer = () => {
        drawer?.classList.add('open');
        drawerOverlay?.classList.add('open');
        document.body.style.overflow = 'hidden';
    };
    hamburger?.addEventListener('click', () => {
        drawer?.classList.contains('open') ? closeMobileDrawer() : openMobileDrawer();
    });
    drawerOverlay?.addEventListener('click', closeMobileDrawer);
    document.getElementById('nav-drawer-close')?.addEventListener('click', closeMobileDrawer);

    // Support dropdown toggle
    const supportBtn = document.getElementById('nav-support-btn');
    const supportDropdown = document.getElementById('nav-support-dropdown');
    if (supportBtn && supportDropdown) {
        supportBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            supportDropdown.classList.toggle('open');
        });
        document.addEventListener('click', () => supportDropdown.classList.remove('open'));
    }

    document.getElementById('card-editor')?.addEventListener('click', () => showView('editor'));
    document.getElementById('card-merge')?.addEventListener('click', () => showView('merge'));
    document.getElementById('card-photo-pdf')?.addEventListener('click', () => showView('photo-pdf'));
    document.getElementById('card-pdf-ppt')?.addEventListener('click', () => showView('pdf-ppt'));
    document.getElementById('card-pdf-word')?.addEventListener('click', () => showView('pdf-word'));
    document.getElementById('card-pdf-writer')?.addEventListener('click', () => showView('pdf-writer'));

    // Back Buttons
    document.querySelectorAll('.btn-back-home').forEach(btn => {
        btn.addEventListener('click', () => showView('home'));
    });

    // Modals
    document.getElementById('btn-close-modal')?.addEventListener('click', () => {
        document.getElementById('success-modal')?.classList.add('hidden');
        resetAllToolStates();
    });
    document.getElementById('btn-download-final')?.addEventListener('click', () => {
        if (finalDownloadBlob) {
            const renamed = document.getElementById('success-rename-input')?.value?.trim();
            const finalName = renamed || finalDownloadBlob.name;
            const link = document.createElement('a');
            link.href = window.URL.createObjectURL(finalDownloadBlob.blob);
            link.download = finalName;
            link.click();
        }
    });

    // Editor Upload
    if (pdfDropZone && pdfUploadInput) {
        pdfDropZone.addEventListener('click', () => pdfUploadInput.click());
        pdfDropZone.addEventListener('dragover', (e) => e.preventDefault());
        pdfDropZone.addEventListener('drop', (e) => { e.preventDefault(); handleFiles(e.dataTransfer.files, false); });
        pdfUploadInput.addEventListener('change', (e) => handleFiles(e.target.files, false));
    }

    // Merge Upload
    if (mergeDropZone && mergeUploadInput) {
        mergeDropZone.addEventListener('click', () => mergeUploadInput.click());
        mergeDropZone.addEventListener('dragover', (e) => e.preventDefault());
        mergeDropZone.addEventListener('drop', (e) => { e.preventDefault(); handleFiles(e.dataTransfer.files, true); });
        mergeUploadInput.addEventListener('change', (e) => handleFiles(e.target.files, true));
    }

    // Deep-link support (e.g. index.html?tool=merge)
    const toolParam = new URLSearchParams(window.location.search).get('tool');
    if (toolParam) {
        showView(toolParam);
    }
}

function closeMobileDrawer() {
    const drawer = document.getElementById('nav-drawer');
    const overlay = document.getElementById('nav-drawer-overlay');
    if (drawer) drawer.classList.remove('open');
    if (overlay) overlay.classList.remove('open');
    document.body.style.overflow = '';
}

function showView(view) {
    const allSections = document.querySelectorAll('section, .workspace-container, .bottom-toolbar');
    allSections.forEach(el => {
        if (!el.classList.contains('hidden')) {
            el.classList.add('hidden');
        }
    });
    document.getElementById('home-dashboard').classList.add('hidden');
    document.querySelectorAll('.img-tool-section,#img-editor-dashboard').forEach(s => s.classList.add('hidden'));

    let target = null;
    if (view === 'home') target = document.getElementById('home-dashboard');
    else if (view === 'img-editor') target = document.getElementById('img-editor-dashboard');
    else if (view === 'merge') target = document.getElementById('merge-section');
    else if (view === 'editor') {
        target = document.getElementById('editor-workspace');
        target.classList.remove('hidden');
        if (currentPdfDoc) {
            document.getElementById('bottom-toolbar').classList.remove('hidden');
            document.getElementById('editor-body').classList.remove('hidden');
        }
        target.classList.add('view-enter');
        target.addEventListener('animationend', () => target.classList.remove('view-enter'), { once: true });
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
    }
    else if (view === 'photo-pdf') target = document.getElementById('photo-pdf-section');
    else if (view === 'ocr') target = document.getElementById('ocr-section');
    else if (view === 'security') target = document.getElementById('security-section');
    else if (view === 'compress') target = document.getElementById('compress-section');
    else if (view === 'convert') target = document.getElementById('convert-section');
    else if (view === 'summarize') target = document.getElementById('summarize-section');
    else if (view === 'pdf-ppt') target = document.getElementById('pdf-ppt-section');
    else if (view === 'pdf-word') target = document.getElementById('pdf-word-section');
    else if (view === 'pdf-writer') target = document.getElementById('pdf-writer-section');
    else if (view === 'split') target = document.getElementById('split-section');
    else if (view === 'rotate') target = document.getElementById('rotate-section');
    else if (view === 'watermark') target = document.getElementById('watermark-section');
    else if (view === 'pagenums') target = document.getElementById('pagenums-section');
    else if (view === 'pdf-excel') target = document.getElementById('pdf-excel-section');
    else if (view === 'reorder') target = document.getElementById('reorder-section');
    else if (view === 'pdf-text') target = document.getElementById('pdf-text-section');
    else if (view === 'metadata') target = document.getElementById('metadata-section');
    else if (view === 'redact') target = document.getElementById('redact-section');
    else if (view === 'compare') target = document.getElementById('compare-section');
    else if (view === 'pdf-markdown') target = document.getElementById('pdf-markdown-section');
    else if (view === 'form-filler') target = document.getElementById('form-filler-section');
    else if (view === 'delete-pages') target = document.getElementById('delete-pages-section');
    else if (view === 'page-resize') target = document.getElementById('page-resize-section');

    if (target) {
        target.classList.remove('hidden');
        target.classList.add('view-enter');
        target.addEventListener('animationend', () => target.classList.remove('view-enter'), { once: true });
        if (view === 'home') animateCardsEntrance();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// --- Editor Logic ---
async function handleFiles(fileList, isMergeFlow) {
    if (!fileList || fileList.length === 0) return;
    if (isMergeFlow) showView('editor');
    try {
        if (!currentPdfDoc) {
            const first = fileList[0];
            const bytes = await first.arrayBuffer();
            currentPdfDoc = await PDFLib.PDFDocument.load(bytes);
            for (let i = 1; i < fileList.length; i++) {
                const b = await fileList[i].arrayBuffer();
                const src = await PDFLib.PDFDocument.load(b);
                const pages = await currentPdfDoc.copyPages(src, src.getPageIndices());
                pages.forEach(p => currentPdfDoc.addPage(p));
            }
        } else {
            for (let i = 0; i < fileList.length; i++) {
                const b = await fileList[i].arrayBuffer();
                const src = await PDFLib.PDFDocument.load(b);
                const pages = await currentPdfDoc.copyPages(src, src.getPageIndices());
                pages.forEach(p => currentPdfDoc.addPage(p));
            }
        }
        pdfDropZone.classList.add('hidden');
        document.getElementById('btn-editor-home-initial').classList.add('hidden');
        document.getElementById('editor-body').classList.remove('hidden');
        pdfMainContainer.classList.remove('hidden');
        bottomToolbar.classList.remove('hidden');
        renderAllPages();
    } catch (e) {
        console.error(e);
        showToast('Error loading PDF. Make sure the file is valid.', 'error');
    }
}

async function renderAllPages() {
    pdfMainContainer.innerHTML = '';
    const bytes = await currentPdfDoc.save();
    const loadingTask = pdfjsLib.getDocument(bytes);
    const pdf = await loadingTask.promise;
    const viewportWidth = window.innerWidth;
    let targetWidth;
    if (viewportWidth <= 480) targetWidth = viewportWidth - 50;
    else if (viewportWidth <= 768) targetWidth = viewportWidth * 0.75;
    else targetWidth = Math.min(700, viewportWidth * 0.55);

    currentZoom = 1.0;
    const mc = document.getElementById('pdf-main-container');
    if (mc) { mc.style.zoom = '1'; mc.style.transform = 'none'; }
    document.getElementById('zoom-level-display').innerText = '100%';

    // Sharp HiDPI: render at 2x minimum (capped at 2.5x) for crisp text + smooth scroll
    const pixelRatio = Math.min(Math.max(window.devicePixelRatio || 1, 2), 2.5);

    for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const defaultViewport = page.getViewport({ scale: 1.0 });
        const displayScale = targetWidth / defaultViewport.width;
        const renderScale = displayScale * pixelRatio;
        const displayViewport = page.getViewport({ scale: displayScale });
        const renderViewport = page.getViewport({ scale: renderScale });
        const wrapper = document.createElement('div');
        wrapper.className = 'page-wrapper';
        wrapper.style.width = `${displayViewport.width}px`;
        wrapper.style.height = `${displayViewport.height}px`;
        wrapper.dataset.pageNumber = i;
        wrapper.dataset.originalWidth = displayViewport.width;
        wrapper.dataset.originalHeight = displayViewport.height;
        // Use click for page selection so scrolling works on mobile
        wrapper.addEventListener('click', () => {
            document.querySelectorAll('.page-wrapper').forEach(p => p.classList.remove('selected-page'));
            wrapper.classList.add('selected-page');
        });
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        // Canvas internal resolution = 2x for sharpness
        canvas.width = renderViewport.width;
        canvas.height = renderViewport.height;
        // CSS display size = normal display size
        canvas.style.width = `${displayViewport.width}px`;
        canvas.style.height = `${displayViewport.height}px`;
        await page.render({ canvasContext: context, viewport: renderViewport }).promise;
        const overlay = document.createElement('div');
        overlay.className = 'interaction-layer cursor-tool';
        overlay.addEventListener('mousedown', (e) => handleOverlayInteraction(e, overlay));
        overlay.addEventListener('touchstart', (e) => {
            // Only intercept touch for active tools, let cursor mode scroll natively at 60fps
            if (currentTool !== 'cursor') handleOverlayInteraction(e, overlay);
        }, { passive: true });
        wrapper.appendChild(canvas);
        wrapper.appendChild(overlay);
        pdfMainContainer.appendChild(wrapper);
    }
    refreshOverlays();
}

// --- Editor Tools ---
function setupTools() {
    document.querySelectorAll('.tool-btn').forEach(btn => {
        if (['tool-insert-above', 'tool-insert-below', 'tool-delete-page'].includes(btn.id)) return;
        btn.addEventListener('click', () => {
            if (btn.dataset.tool === 'signature') { openSignatureModal(); return; }
            document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentTool = btn.dataset.tool;
            textOptions.classList.toggle('hidden', currentTool !== 'text');
            updateCursor();
            refreshOverlays();
        });
    });
    document.getElementById('tool-insert-above').addEventListener('click', () => insertPage('above'));
    document.getElementById('tool-insert-below').addEventListener('click', () => insertPage('below'));
    document.getElementById('tool-delete-page').addEventListener('click', deleteSelectedPage);
    document.getElementById('btn-apply-changes').addEventListener('click', () => applyChanges(false));
    document.getElementById('btn-download-pdf').addEventListener('click', () => applyChanges(true));
    setupSignatureModal();
}

// --- Signature Logic ---
let sigCanvas, sigCtx, isDrawing = false;
function setupSignatureModal() {
    sigCanvas = document.getElementById('signature-canvas');
    sigCtx = sigCanvas.getContext('2d');
    let lastPt = null;

    const getPos = (e) => {
        const rect = sigCanvas.getBoundingClientRect();
        const pt = (e.touches && e.touches.length) ? e.touches[0] : (e.changedTouches && e.changedTouches.length ? e.changedTouches[0] : e);
        const scaleX = rect.width ? sigCanvas.width / rect.width : 1;
        const scaleY = rect.height ? sigCanvas.height / rect.height : 1;
        return {
            x: (pt.clientX - rect.left) * scaleX,
            y: (pt.clientY - rect.top) * scaleY,
            lineScale: (scaleX + scaleY) / 2
        };
    };

    const startDraw = (e) => {
        if (e.cancelable) e.preventDefault();
        isDrawing = true;
        const pt = getPos(e);
        lastPt = pt;
        sigCtx.strokeStyle = '#111111';
        sigCtx.fillStyle = '#111111';
        sigCtx.lineCap = 'round';
        sigCtx.lineJoin = 'round';
        sigCtx.lineWidth = Math.max(2, 2.5 * pt.lineScale);
        // Dot for quick taps
        sigCtx.beginPath();
        sigCtx.arc(pt.x, pt.y, sigCtx.lineWidth / 2, 0, Math.PI * 2);
        sigCtx.fill();
        sigCtx.beginPath();
        sigCtx.moveTo(pt.x, pt.y);
    };

    const moveDraw = (e) => {
        if (!isDrawing) return;
        if (e.cancelable) e.preventDefault();
        const pt = getPos(e);
        if (lastPt) {
            const midX = (lastPt.x + pt.x) / 2;
            const midY = (lastPt.y + pt.y) / 2;
            sigCtx.quadraticCurveTo(lastPt.x, lastPt.y, midX, midY);
            sigCtx.stroke();
            sigCtx.beginPath();
            sigCtx.moveTo(midX, midY);
        }
        lastPt = pt;
    };

    const endDraw = () => {
        if (!isDrawing) return;
        isDrawing = false;
        lastPt = null;
        sigCtx.closePath();
    };

    sigCanvas.style.touchAction = 'none';
    sigCanvas.addEventListener('mousedown', startDraw);
    sigCanvas.addEventListener('mousemove', moveDraw);
    window.addEventListener('mouseup', endDraw);
    sigCanvas.addEventListener('touchstart', startDraw, { passive: false });
    sigCanvas.addEventListener('touchmove', moveDraw, { passive: false });
    window.addEventListener('touchend', endDraw);
    document.getElementById('btn-clear-sig').addEventListener('click', () => sigCtx.clearRect(0, 0, sigCanvas.width, sigCanvas.height));
    document.getElementById('btn-close-sig').addEventListener('click', () => document.getElementById('signature-modal').classList.add('hidden'));
    document.getElementById('btn-save-sig').addEventListener('click', () => {
        const typeArea = document.getElementById('sig-type-area');
        if (!typeArea.classList.contains('hidden')) {
            const text = document.getElementById('sig-type-input').value.trim();
            if (!text) { showToast('Please type your name first.', 'warning'); return; }
            sigCtx.clearRect(0, 0, sigCanvas.width, sigCanvas.height);
            sigCtx.font = '48px "Dancing Script", cursive';
            sigCtx.fillStyle = '#1a1a2e';
            sigCtx.textAlign = 'center';
            sigCtx.textBaseline = 'middle';
            sigCtx.fillText(text, sigCanvas.width / 2, sigCanvas.height / 2);
        }
        const dataUrl = sigCanvas.toDataURL('image/png');
        placeSignatureOnPage(dataUrl);
        document.getElementById('signature-modal').classList.add('hidden');
    });
    document.getElementById('tab-draw').addEventListener('click', () => toggleSigTab('draw'));
    document.getElementById('tab-type').addEventListener('click', () => toggleSigTab('type'));
    document.getElementById('tab-upload').addEventListener('click', () => toggleSigTab('upload'));
    document.getElementById('sig-type-input').addEventListener('input', (e) => {
        document.getElementById('sig-type-preview').textContent = e.target.value || '';
    });
    let uploadedSigImg = null;

    function processUploadedSignature() {
        if (!uploadedSigImg) return;
        const removeBg = !!document.getElementById('sig-remove-bg')?.checked;
        const darkenInk = !!document.getElementById('sig-darken-ink')?.checked;
        const threshold = parseInt(document.getElementById('sig-bg-threshold')?.value || '200', 10);
        const valEl = document.getElementById('sig-bg-threshold-val');
        if (valEl) valEl.textContent = threshold;
        const threshRow = document.getElementById('sig-thresh-row');
        if (threshRow) threshRow.style.opacity = removeBg ? '1' : '0.4';

        const preview = document.getElementById('sig-upload-preview');
        const target = preview || sigCanvas;
        const W = target.width, H = target.height;
        const tCtx = target.getContext('2d');
        tCtx.clearRect(0, 0, W, H);

        // Preserve aspect ratio cleanly
        const fit = Math.min((W - 16) / uploadedSigImg.naturalWidth, (H - 16) / uploadedSigImg.naturalHeight);
        const dw = uploadedSigImg.naturalWidth * fit;
        const dh = uploadedSigImg.naturalHeight * fit;
        const dx = (W - dw) / 2;
        const dy = (H - dh) / 2;
        tCtx.drawImage(uploadedSigImg, dx, dy, dw, dh);

        if (removeBg || darkenInk) {
            const imgData = tCtx.getImageData(0, 0, W, H);
            const d = imgData.data;
            for (let i = 0; i < d.length; i += 4) {
                if (d[i + 3] === 0) continue;
                const r = d[i], g = d[i + 1], b = d[i + 2];
                const lum = 0.299 * r + 0.587 * g + 0.114 * b;
                if (removeBg) {
                    if (lum >= threshold) {
                        d[i + 3] = 0; // Fully transparent paper!
                        continue;
                    } else if (lum >= threshold - 35) {
                        // Soft feather near ink edges so strokes look smooth & natural
                        const ratio = (threshold - lum) / 35;
                        d[i + 3] = Math.round(d[i + 3] * ratio);
                    }
                }
                if (darkenInk && d[i + 3] > 0) {
                    d[i] = Math.max(0, Math.round(r * 0.65));
                    d[i + 1] = Math.max(0, Math.round(g * 0.65));
                    d[i + 2] = Math.max(0, Math.round(b * 0.72)); // Keeps real blue/black pen look crisp!
                }
            }
            tCtx.putImageData(imgData, 0, 0);
        }

        // Mirror processed transparent PNG onto main sigCanvas
        sigCtx.clearRect(0, 0, sigCanvas.width, sigCanvas.height);
        const mFit = Math.min((sigCanvas.width - 16) / W, (sigCanvas.height - 16) / H);
        const mw = W * mFit, mh = H * mFit;
        sigCtx.drawImage(target, (sigCanvas.width - mw) / 2, (sigCanvas.height - mh) / 2, mw, mh);
    }

    document.getElementById('sig-upload-input').addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (v) => {
            const img = new Image();
            img.onload = () => {
                uploadedSigImg = img;
                processUploadedSignature();
                showToast('Background auto-removed! Adjust slider if needed.', 'success');
            };
            img.src = v.target.result;
        };
        reader.readAsDataURL(file);
    });
    document.getElementById('sig-remove-bg')?.addEventListener('change', processUploadedSignature);
    document.getElementById('sig-darken-ink')?.addEventListener('change', processUploadedSignature);
    document.getElementById('sig-bg-threshold')?.addEventListener('input', processUploadedSignature);
}
function toggleSigTab(tab) {
    document.getElementById('sig-draw-area').classList.toggle('hidden', tab !== 'draw');
    document.getElementById('sig-upload-area').classList.toggle('hidden', tab !== 'upload');
    document.getElementById('sig-type-area').classList.toggle('hidden', tab !== 'type');
    document.getElementById('tab-draw').className = 'glass-btn ' + (tab === 'draw' ? 'primary' : 'secondary') + ' small';
    document.getElementById('tab-upload').className = 'glass-btn ' + (tab === 'upload' ? 'primary' : 'secondary') + ' small';
    document.getElementById('tab-type').className = 'glass-btn ' + (tab === 'type' ? 'primary' : 'secondary') + ' small';
}
function openSignatureModal() { document.getElementById('signature-modal').classList.remove('hidden'); sigCtx.clearRect(0, 0, sigCanvas.width, sigCanvas.height); }
function placeSignatureOnPage(imgData) {
    const wrappers = document.querySelectorAll('.page-wrapper');
    let target = document.querySelector('.page-wrapper.selected-page') || wrappers[0];
    if (!target) return;
    const overlay = target.querySelector('.interaction-layer');
    createImg(100, 100, imgData, overlay);
}

function setupZoom() {
    document.getElementById('btn-zoom-in').addEventListener('click', () => updateZoom(0.1));
    document.getElementById('btn-zoom-out').addEventListener('click', () => updateZoom(-0.1));
}
function updateZoom(c) {
    currentZoom = Math.max(0.25, Math.min(3.0, Math.round((currentZoom + c) * 100) / 100));
    const mc = document.getElementById('pdf-main-container');
    if (mc) {
        mc.style.transform = 'none';
        mc.style.zoom = String(currentZoom);
    }
    document.getElementById('zoom-level-display').innerText = `${Math.round(currentZoom * 100)}%`;
}

async function insertPage(pos) {
    if (!currentPdfDoc) return;
    const selected = document.querySelector('.page-wrapper.selected-page');
    if (!selected) return showToast('Select a page first.', 'warning');
    const idx = parseInt(selected.dataset.pageNumber) - (pos === 'above' ? 1 : 0);
    currentPdfDoc.insertPage(idx, [595, 842]);
    await renderAllPages();
}
async function deleteSelectedPage() {
    if (!currentPdfDoc) return;
    const selected = document.querySelector('.page-wrapper.selected-page');
    if (!selected) return showToast('Select a page first.', 'warning');
    currentPdfDoc.removePage(parseInt(selected.dataset.pageNumber) - 1);
    await renderAllPages();
}

// --- Converters ---
function setupConverters() {
    const pU = document.getElementById('photo-upload-input');
    const pD = document.getElementById('photo-drop-zone');
    pD.addEventListener('click', () => pU.click());
    pD.addEventListener('drop', (e) => { e.preventDefault(); convertPhotoToPdf(e.dataTransfer.files) });
    pD.addEventListener('dragover', (e) => e.preventDefault());
    pU.addEventListener('change', (e) => convertPhotoToPdf(e.target.files));
    const pptU = document.getElementById('pdf-ppt-upload-input');
    const pptD = document.getElementById('pdf-ppt-drop-zone');
    pptD.addEventListener('click', () => pptU.click());
    pptD.addEventListener('drop', (e) => { e.preventDefault(); convertPdfToDoc(e.dataTransfer.files[0], 'ppt') });
    pptD.addEventListener('dragover', (e) => e.preventDefault());
    pptU.addEventListener('change', (e) => convertPdfToDoc(e.target.files[0], 'ppt'));
    const wU = document.getElementById('pdf-word-upload-input');
    const wD = document.getElementById('pdf-word-drop-zone');
    wD.addEventListener('click', () => wU.click());
    wD.addEventListener('drop', (e) => { e.preventDefault(); convertPdfToDoc(e.dataTransfer.files[0], 'word') });
    wD.addEventListener('dragover', (e) => e.preventDefault());
    wU.addEventListener('change', (e) => convertPdfToDoc(e.target.files[0], 'word'));
    const lU = document.getElementById('pdf-writer-upload-input');
    const lD = document.getElementById('pdf-writer-drop-zone');
    lD.addEventListener('click', () => lU.click());
    lD.addEventListener('drop', (e) => { e.preventDefault(); convertPdfToDoc(e.dataTransfer.files[0], 'writer') });
    lD.addEventListener('dragover', (e) => e.preventDefault());
    lU.addEventListener('change', (e) => convertPdfToDoc(e.target.files[0], 'writer'));
}
async function convertPhotoToPdf(files) {
    if (!files || !files.length) return;
    showProgress('Converting Photos...');
    try {
        const doc = await PDFLib.PDFDocument.create();
        for (let i = 0; i < files.length; i++) {
            const f = files[i]; if (!f.type.startsWith('image/')) continue;
            const buf = await f.arrayBuffer(); let img;
            if (f.type === 'image/jpeg') img = await doc.embedJpg(buf);
            else if (f.type === 'image/png') img = await doc.embedPng(buf);
            else continue;
            const p = doc.addPage([img.width, img.height]);
            p.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
        }
        showSuccess(new Blob([await doc.save()], { type: 'application/pdf' }), 'photos.pdf');
    } catch (e) { console.error(e); hideProgress(); showToast('Error converting photos: ' + e.message, 'error'); }
}
async function convertPdfToDoc(file, type) {
    if (!file || file.type !== 'application/pdf') return showToast('Please upload a PDF file.', 'warning');
    const modeName = type === 'ppt' ? 'ppt-convert-mode' : (type === 'word' ? 'word-convert-mode' : 'writer-convert-mode');
    const mode = document.querySelector(`input[name="${modeName}"]:checked`)?.value || 'text';
    showProgress(mode === 'text' ? 'Extracting editable text...' : 'Converting pages...');
    try {
        const pdf = await pdfjsLib.getDocument(await file.arrayBuffer()).promise;

        if (mode === 'text') {
            const pageLines = [];
            for (let i = 1; i <= pdf.numPages; i++) {
                const p = await pdf.getPage(i);
                const content = await p.getTextContent();
                const rows = [];
                for (const item of content.items) {
                    if (!item.str || !item.str.trim()) continue;
                    const y = Math.round(item.transform[5] / 4) * 4;
                    let row = rows.find(r => Math.abs(r.y - y) <= 4);
                    if (!row) { row = { y, items: [] }; rows.push(row); }
                    row.items.push({ x: item.transform[4], str: item.str });
                }
                rows.sort((a, b) => b.y - a.y);
                const lines = rows.map(r => r.items.sort((a, b) => a.x - b.x).map(it => it.str).join(' '));
                pageLines.push(lines);
            }

            const hasText = pageLines.some(ls => ls.length > 0);
            if (!hasText) {
                showToast('No selectable text found (scanned PDF) — using Exact Visual mode.', 'warning');
            } else if (type === 'ppt') {
                const pptx = new PptxGenJS();
                pageLines.forEach((lines, idx) => {
                    const s = pptx.addSlide();
                    const text = lines.join('\n') || `(Page ${idx + 1})`;
                    s.addText(text, { x: 0.5, y: 0.4, w: 9, h: 4.8, fontSize: 12, color: '222222', valign: 'top' });
                });
                showSuccess(await pptx.write('blob'), 'converted_editable.pptx');
                return;
            } else {
                const children = [];
                pageLines.forEach((lines, idx) => {
                    if (idx > 0) children.push(new docx.Paragraph({ children: [new docx.PageBreak()] }));
                    lines.forEach(line => {
                        children.push(new docx.Paragraph({ children: [new docx.TextRun({ text: line, size: 22 })] }));
                    });
                });
                const doc = new docx.Document({ sections: [{ children }] });
                showSuccess(await docx.Packer.toBlob(doc), type === 'word' ? 'converted_editable.docx' : 'converted_editable.odt');
                return;
            }
        }

        // Exact Visual (Image) mode
        const imgs = [];
        for (let i = 1; i <= pdf.numPages; i++) {
            const p = await pdf.getPage(i);
            const vp = p.getViewport({ scale: 2.0 });
            const cvs = document.createElement('canvas'); cvs.width = vp.width; cvs.height = vp.height;
            await p.render({ canvasContext: cvs.getContext('2d'), viewport: vp }).promise;
            imgs.push({ data: cvs.toDataURL('image/jpeg', 0.8), w: vp.width, h: vp.height });
        }
        if (type === 'ppt') {
            const pptx = new PptxGenJS();
            imgs.forEach(im => { const s = pptx.addSlide(); s.addImage({ data: im.data, x: 0, y: 0, w: '100%', h: '100%' }); });
            showSuccess(await pptx.write('blob'), 'converted.pptx');
        } else {
            const children = [];
            imgs.forEach(im => { children.push(new docx.Paragraph({ children: [new docx.ImageRun({ data: im.data, transformation: { width: im.w * 0.75, height: im.h * 0.75 } })] })); });
            const doc = new docx.Document({ sections: [{ children }] });
            showSuccess(await docx.Packer.toBlob(doc), type === 'word' ? 'converted.docx' : 'converted.odt');
        }
    } catch (e) { console.error(e); hideProgress(); showToast('Conversion failed: ' + e.message, 'error'); }
}

// --- Interaction Helpers (Mouse + Touch) ---
function getPointerXY(e) {
    if (e.touches && e.touches.length > 0) return { x: e.touches[0].clientX, y: e.touches[0].clientY };
    if (e.changedTouches && e.changedTouches.length > 0) return { x: e.changedTouches[0].clientX, y: e.changedTouches[0].clientY };
    return { x: e.clientX, y: e.clientY };
}

function handleOverlayInteraction(e, overlay) {
    if (e.target !== overlay) return;
    // Only prevent default scroll for active tools, NOT cursor
    if (currentTool === 'cursor') return;
    if (e.cancelable) e.preventDefault();
    const rect = overlay.getBoundingClientRect();
    const pt = getPointerXY(e);
    const x = pt.x - rect.left; const y = pt.y - rect.top;
    if (currentTool === 'text') createFloatingText(x, y, overlay);
    else if (currentTool === 'image') triggerImageUpload(x, y, overlay);
    else if (currentTool === 'whiteout') startDrawingBox(e, overlay, 'whiteout-element');
    else if (currentTool === 'redact') startDrawingBox(e, overlay, 'redact-element');
    else if (currentTool === 'crop') initCropBox(overlay);
}

function refreshOverlays() { document.querySelectorAll('.interaction-layer').forEach(o => { if (currentTool !== 'crop') { const c = o.querySelector('.crop-box'); if (c) c.remove(); } }); updateCursor(); }
function updateCursor() { document.querySelectorAll('.interaction-layer').forEach(e => e.className = `interaction-layer ${currentTool}-tool`); }

function startDrawingBox(e, parent, className) {
    const pt = getPointerXY(e);
    const startX = pt.x - parent.getBoundingClientRect().left;
    const startY = pt.y - parent.getBoundingClientRect().top;
    const box = document.createElement('div'); box.className = className;
    box.style.left = `${startX}px`; box.style.top = `${startY}px`; parent.appendChild(box);
    const onMove = (ev) => {
        if (ev.cancelable) ev.preventDefault();
        const mp = getPointerXY(ev);
        const cX = mp.x - parent.getBoundingClientRect().left;
        const cY = mp.y - parent.getBoundingClientRect().top;
        box.style.width = `${Math.abs(cX - startX)}px`; box.style.height = `${Math.abs(cY - startY)}px`;
        box.style.left = `${Math.min(cX, startX)}px`; box.style.top = `${Math.min(cY, startY)}px`;
    };
    const onUp = () => {
        window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp);
        window.removeEventListener('touchmove', onMove); window.removeEventListener('touchend', onUp);
        attachDrag(box, box);
    };
    window.addEventListener('mousemove', onMove); window.addEventListener('mouseup', onUp);
    window.addEventListener('touchmove', onMove, { passive: false }); window.addEventListener('touchend', onUp);
}

function createFloatingText(x, y, p) {
    const c = document.createElement('div');
    c.className = 'added-text-element';
    c.style.left = x + 'px';
    c.style.top = y + 'px';
    applyStyle(c);

    // Drag bar at top
    const bar = document.createElement('div');
    bar.className = 'element-drag-bar';
    bar.innerHTML = '<i class="fa-solid fa-grip-lines"></i>';
    bar.title = 'Drag to move';

    // Delete button
    const del = document.createElement('button');
    del.className = 'element-delete-btn';
    del.innerHTML = '&#10005;';
    del.title = 'Delete';
    del.addEventListener('mousedown', (e) => e.stopPropagation());
    del.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
    del.addEventListener('click', () => c.remove());

    // Editable text area
    const d = document.createElement('div');
    d.contentEditable = true;
    d.className = 'text-content';
    d.innerText = 'Type here...';
    d.style.outline = 'none';
    d.style.minHeight = '24px';
    d.style.padding = '2px 4px';
    d.style.whiteSpace = 'nowrap';
    d.style.overflow = 'visible';

    // Resize handle at bottom-right
    const rh = document.createElement('div');
    rh.className = 'element-resize-handle';
    rh.title = 'Drag to resize';

    c.appendChild(bar);
    c.appendChild(del);
    c.appendChild(d);
    c.appendChild(rh);
    p.appendChild(c);

    attachDrag(c, bar);
    attachResize(c, rh, true);
}

function triggerImageUpload(x, y, p) { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.onchange = (e) => { const r = new FileReader(); r.onload = (v) => createImg(x, y, v.target.result, p); r.readAsDataURL(e.target.files[0]) }; i.click(); }

function createImg(x, y, src, p) {
    const c = document.createElement('div');
    c.className = 'added-image-element';
    c.style.left = x + 'px';
    c.style.top = y + 'px';
    c.style.width = '200px';
    c.style.height = '150px';

    // Drag bar at top
    const bar = document.createElement('div');
    bar.className = 'element-drag-bar';
    bar.innerHTML = '<i class="fa-solid fa-grip-lines"></i>';
    bar.title = 'Drag to move';

    // Delete button
    const del = document.createElement('button');
    del.className = 'element-delete-btn';
    del.innerHTML = '&#10005;';
    del.title = 'Delete';
    del.addEventListener('mousedown', (e) => e.stopPropagation());
    del.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
    del.addEventListener('click', () => c.remove());

    // Image
    const img = document.createElement('img');
    img.src = src;
    img.style.width = '100%';
    img.style.height = '100%';
    img.style.objectFit = 'contain';
    img.style.display = 'block';
    img.style.pointerEvents = 'none';

    // Resize handle at bottom-right
    const rh = document.createElement('div');
    rh.className = 'element-resize-handle';
    rh.title = 'Drag to resize';

    c.appendChild(bar);
    c.appendChild(del);
    c.appendChild(img);
    c.appendChild(rh);
    p.appendChild(c);

    attachDrag(c, bar);
    attachResize(c, rh, false);
}

function initCropBox(overlay) {
    if (overlay.querySelector('.crop-box')) return;
    const b = document.createElement('div'); b.className = 'crop-box'; b.style.width = '80%'; b.style.height = '80%'; b.style.left = '10%'; b.style.top = '10%';
    ['nw', 'ne', 'sw', 'se', 'n', 's', 'e', 'w'].forEach(d => {
        const h = document.createElement('div'); h.className = 'resize-handle'; h.style.display = 'block'; h.style.background = '#00e5ff';
        // Make handles larger on touch devices
        const handleSize = ('ontouchstart' in window) ? '20px' : '10px';
        h.style.width = handleSize; h.style.height = handleSize;
        if (d.includes('n')) h.style.top = '-5px'; else if (d.includes('s')) h.style.bottom = '-5px'; else h.style.top = '50%';
        if (d.includes('w')) h.style.left = '-5px'; else if (d.includes('e')) h.style.right = '-5px'; else h.style.left = '50%';
        if (d === 'n' || d === 's') h.style.transform = 'translateX(-50%)';
        if (d === 'e' || d === 'w') h.style.transform = 'translateY(-50%)';
        if (d === 'n' || d === 's') h.style.cursor = 'ns-resize';
        else if (d === 'e' || d === 'w') h.style.cursor = 'ew-resize';
        else h.style.cursor = 'nwse-resize';
        if (d === 'ne' || d === 'sw') h.style.cursor = 'nesw-resize';
        b.appendChild(h);
        const startCropResize = (e) => {
            e.stopPropagation();
            if (e.cancelable) e.preventDefault();
            const pt = getPointerXY(e);
            const sX = pt.x, sY = pt.y;
            const r = { l: b.offsetLeft, t: b.offsetTop, w: b.offsetWidth, h: b.offsetHeight };
            const onMove = (ev) => {
                if (ev.cancelable) ev.preventDefault();
                const mp = getPointerXY(ev);
                const dx = mp.x - sX; const dy = mp.y - sY;
                let nl = r.l, nt = r.t, nw = r.w, nh = r.h;
                if (d.includes('n')) { nt += dy; nh -= dy; } if (d.includes('s')) { nh += dy; }
                if (d.includes('w')) { nl += dx; nw -= dx; } if (d.includes('e')) { nw += dx; }
                if (nw > 20) { b.style.width = `${nw}px`; b.style.left = `${nl}px`; }
                if (nh > 20) { b.style.height = `${nh}px`; b.style.top = `${nt}px`; }
            };
            const onUp = () => {
                window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp);
                window.removeEventListener('touchmove', onMove); window.removeEventListener('touchend', onUp);
            };
            window.addEventListener('mousemove', onMove); window.addEventListener('mouseup', onUp);
            window.addEventListener('touchmove', onMove, { passive: false }); window.addEventListener('touchend', onUp);
        };
        h.addEventListener('mousedown', startCropResize);
        h.addEventListener('touchstart', startCropResize, { passive: false });
    });
    overlay.appendChild(b);
    attachDrag(b, b);
}

// --- Global Drag & Resize Helpers ---
function attachDrag(el, barEl) {
    let isDragging = false, startX, startY, initCX, initCY;
    const trigger = barEl || el;

    const onStart = (e) => {
        if (e.target.classList.contains('element-resize-handle') ||
            e.target.classList.contains('element-delete-btn')) return;
        if (e.type !== 'touchstart' && e.cancelable) e.preventDefault();
        const pt = getPointerXY(e);
        initCX = pt.x; initCY = pt.y;
        startX = pt.x - el.offsetLeft;
        startY = pt.y - el.offsetTop;
        isDragging = true;
        el.style.zIndex = 30;
    };
    const onMove = (e) => {
        if (!isDragging) return;
        const pt = getPointerXY(e);
        if (e.type === 'touchmove' && Math.abs(pt.x - initCX) < 5 && Math.abs(pt.y - initCY) < 5) return;
        if (e.cancelable) e.preventDefault();
        const parent = el.parentElement;
        let nx = pt.x - startX;
        let ny = pt.y - startY;
        if (parent) {
            nx = Math.max(0, Math.min(nx, parent.offsetWidth - el.offsetWidth));
            ny = Math.max(0, Math.min(ny, parent.offsetHeight - el.offsetHeight));
        }
        el.style.left = nx + 'px';
        el.style.top = ny + 'px';
    };
    const onEnd = () => { isDragging = false; el.style.zIndex = 20; };

    trigger.addEventListener('mousedown', onStart);
    trigger.addEventListener('touchstart', onStart, { passive: false });
    document.addEventListener('mousemove', onMove);
    document.addEventListener('touchmove', onMove, { passive: false });
    document.addEventListener('mouseup', onEnd);
    document.addEventListener('touchend', onEnd);
}

function attachResize(el, handle, isText) {
    const onStart = (e) => {
        e.stopPropagation();
        if (e.cancelable) e.preventDefault();
        const pt = getPointerXY(e);
        const sX = pt.x, sY = pt.y;

        if (isText) {
            // For text: use transform scale to preserve layout perfectly
            const currentScale = parseFloat(el.dataset.scale || '1');
            const sW = el.getBoundingClientRect().width;
            const onMove = (ev) => {
                if (ev.cancelable) ev.preventDefault();
                const mp = getPointerXY(ev);
                const deltaW = mp.x - sX;
                const newScale = Math.max(0.3, Math.min(5, currentScale * (1 + deltaW / sW)));
                el.style.transform = `scale(${newScale})`;
                el.style.transformOrigin = 'top left';
                el.dataset.scale = newScale;
            };
            const onUp = () => {
                window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp);
                window.removeEventListener('touchmove', onMove); window.removeEventListener('touchend', onUp);
            };
            window.addEventListener('mousemove', onMove); window.addEventListener('mouseup', onUp);
            window.addEventListener('touchmove', onMove, { passive: false }); window.addEventListener('touchend', onUp);
        } else {
            // For images: resize width/height normally
            const sW = el.offsetWidth, sH = el.offsetHeight;
            const onMove = (ev) => {
                if (ev.cancelable) ev.preventDefault();
                const mp = getPointerXY(ev);
                const newW = Math.max(40, sW + mp.x - sX);
                const newH = Math.max(20, sH + mp.y - sY);
                el.style.width = newW + 'px';
                el.style.height = newH + 'px';
            };
            const onUp = () => {
                window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp);
                window.removeEventListener('touchmove', onMove); window.removeEventListener('touchend', onUp);
            };
            window.addEventListener('mousemove', onMove); window.addEventListener('mouseup', onUp);
            window.addEventListener('touchmove', onMove, { passive: false }); window.addEventListener('touchend', onUp);
        }
    };
    handle.addEventListener('mousedown', onStart);
    handle.addEventListener('touchstart', onStart, { passive: false });
}

function applyStyle(el) {
    el.style.color = document.getElementById('text-color').value;
    el.style.fontFamily = document.getElementById('font-family').value;
    el.style.fontSize = `${document.getElementById('font-size').value}px`;
    const boldBtn = document.getElementById('btn-text-bold');
    const italicBtn = document.getElementById('btn-text-italic');
    const underlineBtn = document.getElementById('btn-text-underline');
    if (boldBtn && boldBtn.classList.contains('active')) el.style.fontWeight = 'bold';
    if (italicBtn && italicBtn.classList.contains('active')) el.style.fontStyle = 'italic';
    if (underlineBtn && underlineBtn.classList.contains('active')) el.style.textDecoration = 'underline';
}

// Bold / Italic / Underline toggle buttons
['btn-text-bold', 'btn-text-italic', 'btn-text-underline'].forEach(id => {
    const btn = document.getElementById(id);
    if (btn) btn.addEventListener('click', () => {
        btn.classList.toggle('active');
        // Apply to currently focused text element
        const focused = document.querySelector('.added-text-element:focus-within');
        if (focused) {
            if (id === 'btn-text-bold') focused.style.fontWeight = btn.classList.contains('active') ? 'bold' : 'normal';
            if (id === 'btn-text-italic') focused.style.fontStyle = btn.classList.contains('active') ? 'italic' : 'normal';
            if (id === 'btn-text-underline') focused.style.textDecoration = btn.classList.contains('active') ? 'underline' : 'none';
        }
    });
});

// --- Color Helper ---
function domColorToPdfColor(colorStr) {
    if (!colorStr) return PDFLib.rgb(0, 0, 0);
    if (colorStr.startsWith('#')) {
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(colorStr);
        return result ? PDFLib.rgb(parseInt(result[1], 16) / 255, parseInt(result[2], 16) / 255, parseInt(result[3], 16) / 255) : PDFLib.rgb(0, 0, 0);
    }
    const match = colorStr.match(/\d+/g);
    if (match && match.length >= 3) return PDFLib.rgb(parseInt(match[0]) / 255, parseInt(match[1]) / 255, parseInt(match[2]) / 255);
    return PDFLib.rgb(0, 0, 0);
}

// --- Font Variant Helper ---
async function getPdfFontForElement(doc, el, cache) {
    const fam = (el.style.fontFamily || '').toLowerCase();
    const isBold = el.style.fontWeight === 'bold' || parseInt(el.style.fontWeight, 10) >= 600;
    const isItalic = el.style.fontStyle === 'italic';
    let fontKey = 'Helvetica';
    if (fam.includes('times') || fam.includes('georgia') || fam.includes('merriweather') || fam.includes('playfair')) {
        fontKey = isBold && isItalic ? 'TimesRomanBoldItalic' : isBold ? 'TimesRomanBold' : isItalic ? 'TimesRomanItalic' : 'TimesRoman';
    } else if (fam.includes('courier') || fam.includes('lucida')) {
        fontKey = isBold && isItalic ? 'CourierBoldOblique' : isBold ? 'CourierBold' : isItalic ? 'CourierOblique' : 'Courier';
    } else {
        fontKey = isBold && isItalic ? 'HelveticaBoldOblique' : isBold ? 'HelveticaBold' : isItalic ? 'HelveticaOblique' : 'Helvetica';
    }
    if (!cache[fontKey]) {
        cache[fontKey] = await doc.embedFont(PDFLib.StandardFonts[fontKey]);
    }
    return cache[fontKey];
}

// --- Convert any image data URL/element to PNG bytes (handles WebP/AVIF/BMP/GIF) ---
function imageElementToPngBytes(img) {
    const cvs = document.createElement('canvas');
    cvs.width = img.naturalWidth || img.width || 200;
    cvs.height = img.naturalHeight || img.height || 200;
    cvs.getContext('2d').drawImage(img, 0, 0, cvs.width, cvs.height);
    const b64 = cvs.toDataURL('image/png').split('base64,')[1];
    return Uint8Array.from(atob(b64), c => c.charCodeAt(0));
}

// --- Bake pending DOM overlays into currentPdfDoc before sidebar transforms ---
async function bakePendingEdits() {
    if (!currentPdfDoc) return;
    const hasPending = document.querySelector('.added-text-element, .added-image-element, .whiteout-element, .redact-element, .crop-box');
    if (!hasPending) return;
    await applyChangesIntoDoc();
}

async function applyChangesIntoDoc() {
    const pages = currentPdfDoc.getPages();
    const wrappers = document.querySelectorAll('.page-wrapper');
    const fontCache = {};
    for (let i = 0; i < wrappers.length && i < pages.length; i++) {
        const w = wrappers[i]; const p = pages[i];
        const { width, height } = p.getSize();
        const domW = parseFloat(w.dataset.originalWidth) || 1;
        const domH = parseFloat(w.dataset.originalHeight) || 1;
        const sx = width / domW; const sy = height / domH;

        if (typeof window.applyRealEraserToPage === 'function') {
            await window.applyRealEraserToPage(w, p, currentPdfDoc);
        }

        w.querySelectorAll('.whiteout-element').forEach(we => {
            const l = parseFloat(we.style.left) || 0, t = parseFloat(we.style.top) || 0;
            const wd = parseFloat(we.style.width) || 0, ht = parseFloat(we.style.height) || 0;
            if (wd === 0 || ht === 0) return;
            const bgColor = we.style.backgroundColor ? domColorToPdfColor(we.style.backgroundColor) : PDFLib.rgb(1, 1, 1);
            p.drawRectangle({ x: l * sx, y: height - (t * sy) - (ht * sy), width: wd * sx, height: ht * sy, color: bgColor });
        });

        w.querySelectorAll('.redact-element').forEach(re => {
            const l = parseFloat(re.style.left) || 0, t = parseFloat(re.style.top) || 0;
            const wd = parseFloat(re.style.width) || 0, ht = parseFloat(re.style.height) || 0;
            if (wd === 0 || ht === 0) return;
            p.drawRectangle({ x: l * sx, y: height - (t * sy) - (ht * sy), width: wd * sx, height: ht * sy, color: PDFLib.rgb(0, 0, 0) });
        });

        const textEls = w.querySelectorAll('.added-text-element');
        for (const t of textEls) {
            const inner = t.querySelector('.text-content');
            const rawText = (inner ? inner.innerText : t.innerText).trim();
            if (!rawText) continue;
            const l = parseFloat(t.style.left) || 0, tp = parseFloat(t.style.top) || 0;
            const fs = parseFloat(t.style.fontSize) || 16;
            const scale = parseFloat(t.dataset.scale || '1');
            const pdfSize = fs * scale * sy;
            const pdfColor = domColorToPdfColor(t.style.color || document.getElementById('text-color').value);
            const font = await getPdfFontForElement(currentPdfDoc, t, fontCache);
            const isUnderline = (t.style.textDecoration || '').includes('underline');
            const lines = rawText.split(/\r?\n/);
            const lineHeight = pdfSize * 1.2;
            lines.forEach((line, idx) => {
                if (!line) return;
                const drawX = l * sx;
                const drawY = height - (tp * sy) - (pdfSize * 0.85) - (idx * lineHeight);
                p.drawText(line, { x: drawX, y: drawY, size: pdfSize, font, color: pdfColor });
                if (isUnderline) {
                    const tw = font.widthOfTextAtSize(line, pdfSize);
                    p.drawLine({
                        start: { x: drawX, y: drawY - pdfSize * 0.12 },
                        end: { x: drawX + tw, y: drawY - pdfSize * 0.12 },
                        thickness: Math.max(0.75, pdfSize * 0.06),
                        color: pdfColor
                    });
                }
            });
        }

        const images = w.querySelectorAll('.added-image-element');
        for (const imgDiv of images) {
            const img = imgDiv.querySelector('img'); if (!img) continue;
            const src = img.src || ''; let embedded;
            try {
                if (src.includes('base64,')) {
                    const b64 = src.split('base64,')[1];
                    if (src.includes('image/jpeg') || src.includes('image/jpg')) embedded = await currentPdfDoc.embedJpg(b64);
                    else if (src.includes('image/png')) embedded = await currentPdfDoc.embedPng(b64);
                    else embedded = await currentPdfDoc.embedPng(imageElementToPngBytes(img));
                } else {
                    embedded = await currentPdfDoc.embedPng(imageElementToPngBytes(img));
                }
            } catch (err) { console.error('Image embed error', err); }
            if (embedded) {
                const l = parseFloat(imgDiv.style.left) || 0, tp = parseFloat(imgDiv.style.top) || 0;
                const wd = parseFloat(imgDiv.style.width) || 100, ht = parseFloat(imgDiv.style.height) || 100;
                p.drawImage(embedded, { x: l * sx, y: height - (tp * sy) - (ht * sy), width: wd * sx, height: ht * sy });
            }
        }

        const crop = w.querySelector('.crop-box');
        if (crop) {
            const parentW = parseFloat(w.dataset.originalWidth) || domW;
            const parentH = parseFloat(w.dataset.originalHeight) || domH;
            let l = crop.style.left, tp = crop.style.top, wd = crop.style.width, ht = crop.style.height;
            l = l.includes('%') ? (parseFloat(l) / 100) * parentW : (parseFloat(l) || 0);
            tp = tp.includes('%') ? (parseFloat(tp) / 100) * parentH : (parseFloat(tp) || 0);
            wd = wd.includes('%') ? (parseFloat(wd) / 100) * parentW : (parseFloat(wd) || parentW);
            ht = ht.includes('%') ? (parseFloat(ht) / 100) * parentH : (parseFloat(ht) || parentH);
            if (wd > 0 && ht > 0) {
                const box = { x: l * sx, y: height - (tp * sy) - (ht * sy), width: wd * sx, height: ht * sy };
                p.setCropBox(box.x, box.y, box.width, box.height);
                p.setMediaBox(box.x, box.y, box.width, box.height);
            }
        }
    }
}

// --- Apply Changes ---
async function applyChanges(download) {
    if (!currentPdfDoc) return;
    showProgress('Applying Changes...');
    try {
        await applyChangesIntoDoc();
        const bytes = await currentPdfDoc.save();
        hideProgress();
        if (download) { exportPdfBlob(bytes, 'edited.pdf', 'application/pdf'); }
        else { currentPdfDoc = await PDFLib.PDFDocument.load(bytes); await renderAllPages(); }
    } catch (e) { console.error(e); hideProgress(); showToast('Error applying changes: ' + e.message, 'error'); }
}
function exportPdfBlob(d, n, t) { const b = new Blob([d], { type: t }); const l = document.createElement('a'); l.href = window.URL.createObjectURL(b); l.download = n; l.click(); }
function showProgress(t) { document.getElementById('progress-modal').classList.remove('hidden'); document.getElementById('progress-text').innerText = t; }
function hideProgress() { document.getElementById('progress-modal').classList.add('hidden'); }
function showSuccess(b, n, extraInfo) {
    hideProgress(); finalDownloadBlob = { blob: b, name: n };
    document.getElementById('success-filename').innerText = n;
    const renameInp = document.getElementById('success-rename-input');
    if (renameInp) renameInp.value = n;
    const sizeInfo = document.getElementById('success-size-info');
    if (sizeInfo && extraInfo) {
        sizeInfo.textContent = '';
        if (extraInfo instanceof Node) sizeInfo.appendChild(extraInfo);
        else sizeInfo.textContent = String(extraInfo);
        sizeInfo.style.display = 'block';
    }
    else if (sizeInfo) { sizeInfo.style.display = 'none'; }
    const nextRow = document.getElementById('next-action-row');
    if (nextRow) {
        const isPdf = b && (b.type === 'application/pdf' || (n && n.toLowerCase().endsWith('.pdf')));
        nextRow.classList.toggle('hidden', !isPdf);
    }
    const copyBtn = document.getElementById('btn-copy-final');
    if (copyBtn) {
        const isText = /\.(txt|md|csv|json)$/i.test(n || '') || (b && b.type && b.type.startsWith('text/'));
        copyBtn.classList.toggle('hidden', !isText);
    }
    document.getElementById('success-modal').classList.remove('hidden');
}
function showToast(message, type = 'info') {
    let container = document.getElementById('toast-container');
    if (!container) { container = document.createElement('div'); container.id = 'toast-container'; document.body.appendChild(container); }
    const toast = document.createElement('div'); toast.className = `toast toast-${type}`;
    const icons = { info: 'fa-circle-info', success: 'fa-circle-check', warning: 'fa-triangle-exclamation', error: 'fa-circle-xmark' };
    const icon = document.createElement('i'); icon.className = `fa-solid ${icons[type] || icons.info}`;
    const span = document.createElement('span'); span.textContent = String(message ?? '');
    toast.appendChild(icon); toast.appendChild(span);
    container.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add('show'));
    setTimeout(() => { toast.classList.remove('show'); setTimeout(() => toast.remove(), 400); }, 4000);
}
function resetAllToolStates() {
    document.querySelectorAll('.upload-zone').forEach(z => z.classList.remove('hidden'));
    document.querySelectorAll('#sec-options, #compress-options, #convert-options, #ocr-processing').forEach(o => o.classList.add('hidden'));
    const compBtn = document.getElementById('btn-process-compress'); if (compBtn) { compBtn.disabled = false; compBtn.innerText = 'Compress Now'; }
    const compSpinner = document.getElementById('compress-spinner'); if (compSpinner) compSpinner.classList.add('hidden');
    const secPwd = document.getElementById('sec-password'); if (secPwd) secPwd.value = '';
}

// --- Feedback, Tool Cards & UI Polish ---
document.addEventListener('DOMContentLoaded', () => {
    const newCards = { 'card-reorder': 'reorder', 'card-pdf-text': 'pdf-text', 'card-metadata': 'metadata' };
    Object.entries(newCards).forEach(([id, view]) => { const el = document.getElementById(id); if (el) el.addEventListener('click', () => showView(view)); });
    animateCardsEntrance();
    document.querySelectorAll('.tool-card.large').forEach(card => {
        card.addEventListener('click', function (e) {
            const ripple = document.createElement('span'); ripple.classList.add('ripple');
            const rect = this.getBoundingClientRect(); const size = Math.max(rect.width, rect.height);
            ripple.style.width = ripple.style.height = size + 'px';
            ripple.style.left = (e.clientX - rect.left - size / 2) + 'px';
            ripple.style.top = (e.clientY - rect.top - size / 2) + 'px';
            this.appendChild(ripple); ripple.addEventListener('animationend', () => ripple.remove());
        });
    });
    document.querySelectorAll('.upload-zone').forEach(zone => {
        zone.addEventListener('dragover', (e) => { e.preventDefault(); zone.classList.add('drag-over'); });
        zone.addEventListener('dragleave', () => { zone.classList.remove('drag-over'); });
        zone.addEventListener('drop', () => { zone.classList.remove('drag-over'); });
    });

    // Feedback form (index.html modal)
    document.getElementById('btn-send-feedback')?.addEventListener('click', async () => {
        const btn = document.getElementById('btn-send-feedback');
        const msg = document.getElementById('feedback-message')?.value?.trim();
        const name = document.getElementById('feedback-name')?.value?.trim() || 'Anonymous';
        const rating = document.querySelectorAll('.star-rating .star.active').length || 0;
        if (!msg) { showToast('Please fill your feedback.', 'error'); return; }
        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Sending...';
        try {
            const payload = { name, rating: rating + ' Stars', message: msg };
            const scriptUrl = (typeof CONFIG !== 'undefined' && CONFIG.FEEDBACK_SCRIPT_URL) ? CONFIG.FEEDBACK_SCRIPT_URL : '';
            const useSheet = scriptUrl && scriptUrl.startsWith('https://script.google.com/');
            if (useSheet) {
                await fetch(scriptUrl, {
                    method: 'POST',
                    mode: 'no-cors',
                    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                    body: JSON.stringify(payload)
                });
                showToast('Thank you for your feedback! 🙏', 'success');
                document.getElementById('feedback-message').value = '';
                document.getElementById('feedback-name').value = '';
                document.querySelectorAll('.star-rating .star').forEach(s => s.classList.remove('active'));
            } else {
                const res = await fetch('https://formspree.io/f/mbdzjdyw', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                    body: JSON.stringify(payload)
                });
                if (res.ok) {
                    showToast('Thank you for your feedback! 🙏', 'success');
                    document.getElementById('feedback-message').value = '';
                    document.getElementById('feedback-name').value = '';
                    document.querySelectorAll('.star-rating .star').forEach(s => s.classList.remove('active'));
                } else {
                    showToast('Error sending feedback. Please try again.', 'error');
                }
            }
        } catch (err) {
            showToast('Network error while sending feedback.', 'error');
        } finally {
            btn.disabled = false;
            btn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Send Feedback';
        }
    });

    document.querySelectorAll('.star-rating .star').forEach((star, idx, arr) => {
        star.addEventListener('click', () => {
            arr.forEach((s, i) => s.classList.toggle('active', i <= idx));
        });
    });

    // --- Home Dashboard Search & Category Filter ---
    const searchInput = document.getElementById('tool-search-input');
    const searchClear = document.getElementById('tool-search-clear');
    const catTabs = document.querySelectorAll('#category-tabs .cat-tab');
    const toolCards = document.querySelectorAll('#home-dashboard .tool-card.large');
    const noToolsMsg = document.getElementById('no-tools-found');
    let activeCat = 'all';

    function filterTools() {
        const q = (searchInput?.value || '').trim().toLowerCase();
        if (searchClear) searchClear.classList.toggle('hidden', !q);
        let visible = 0;
        toolCards.forEach(card => {
            const cat = card.dataset.category || 'all';
            const text = card.innerText.toLowerCase();
            const matchCat = activeCat === 'all' || cat === activeCat;
            const matchQ = !q || text.includes(q);
            const show = matchCat && matchQ;
            card.style.display = show ? '' : 'none';
            if (show) visible++;
        });
        if (noToolsMsg) noToolsMsg.classList.toggle('hidden', visible > 0);
    }
    searchInput?.addEventListener('input', filterTools);
    searchClear?.addEventListener('click', () => { if (searchInput) searchInput.value = ''; filterTools(); searchInput?.focus(); });
    catTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            catTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            activeCat = tab.dataset.cat || 'all';
            filterTools();
        });
    });

    document.getElementById('btn-copy-final')?.addEventListener('click', async () => {
        if (!finalDownloadBlob) return;
        try {
            const text = await finalDownloadBlob.blob.text();
            await navigator.clipboard.writeText(text);
            showToast('Text copied to clipboard!', 'success');
        } catch (err) {
            showToast('Could not copy text automatically.', 'warning');
        }
    });

    // --- PWA Install Prompt ---
    let deferredInstallPrompt = null;
    const installBtn = document.getElementById('btn-install-pwa');
    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredInstallPrompt = e;
        installBtn?.classList.remove('hidden');
    });
    installBtn?.addEventListener('click', async () => {
        if (!deferredInstallPrompt) return;
        deferredInstallPrompt.prompt();
        await deferredInstallPrompt.userChoice;
        deferredInstallPrompt = null;
        installBtn.classList.add('hidden');
    });

    // --- Pin / Favorite Tools (★ saved in localStorage) ---
    const PIN_KEY = 'edityourpdf-pinned-tools';
    let pinnedTools = [];
    try { pinnedTools = JSON.parse(localStorage.getItem(PIN_KEY) || '[]'); } catch (e) {}

    function applyPinOrder() {
        toolCards.forEach(card => {
            const isPinned = pinnedTools.includes(card.id);
            card.style.order = isPinned ? '-1' : '0';
            const star = card.querySelector('.pin-star-btn');
            if (star) {
                star.classList.toggle('pinned', isPinned);
                star.title = isPinned ? 'Unpin tool' : 'Pin to top';
            }
        });
    }

    toolCards.forEach(card => {
        if (!card.id || card.querySelector('.pin-star-btn')) return;
        card.style.position = card.style.position || 'relative';
        const star = document.createElement('button');
        star.type = 'button';
        star.className = 'pin-star-btn';
        star.setAttribute('aria-label', 'Pin tool');
        star.innerHTML = '<i class="fa-solid fa-star"></i>';
        star.addEventListener('click', (e) => {
            e.stopPropagation();
            if (pinnedTools.includes(card.id)) pinnedTools = pinnedTools.filter(id => id !== card.id);
            else pinnedTools.push(card.id);
            try { localStorage.setItem(PIN_KEY, JSON.stringify(pinnedTools)); } catch (err) {}
            applyPinOrder();
        });
        card.appendChild(star);
    });
    applyPinOrder();

    // --- PDF Compress Quick Size Presets ---
    document.querySelectorAll('[data-pdf-comp-val]').forEach(btn => {
        btn.addEventListener('click', () => {
            document.getElementById('comp-target-val').value = btn.dataset.pdfCompVal;
            document.getElementById('comp-target-unit').value = btn.dataset.pdfCompUnit;
        });
    });

    // --- Success Modal: Share & Chained Next Actions ---
    document.getElementById('btn-share-final')?.addEventListener('click', async () => {
        if (!finalDownloadBlob) return;
        const file = new File([finalDownloadBlob.blob], finalDownloadBlob.name, { type: finalDownloadBlob.blob.type || 'application/octet-stream' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
            try {
                await navigator.share({ files: [file], title: finalDownloadBlob.name });
            } catch (err) { /* user cancelled */ }
        } else {
            showToast('Share is supported on mobile browsers — downloading instead.', 'info');
            document.getElementById('btn-download-final')?.click();
        }
    });

    document.getElementById('btn-next-edit')?.addEventListener('click', async () => {
        if (!finalDownloadBlob) return;
        const file = new File([finalDownloadBlob.blob], finalDownloadBlob.name, { type: 'application/pdf' });
        document.getElementById('success-modal')?.classList.add('hidden');
        showView('editor');
        await handleFiles([file], false);
    });

    document.getElementById('btn-next-compress')?.addEventListener('click', () => {
        if (!finalDownloadBlob) return;
        const file = new File([finalDownloadBlob.blob], finalDownloadBlob.name, { type: 'application/pdf' });
        document.getElementById('success-modal')?.classList.add('hidden');
        showView('compress');
        if (typeof handleCompressFile === 'function') handleCompressFile(file);
    });

    // --- PDF Editor Undo / Redo (Mutation stack on #pdf-main-container) ---
    let undoStack = [];
    let redoStack = [];
    let isRestoringHistory = false;

    function snapshotEditor() {
        if (isRestoringHistory || !pdfMainContainer) return;
        const snap = Array.from(pdfMainContainer.querySelectorAll('.interaction-layer')).map(l => l.innerHTML);
        const key = JSON.stringify(snap);
        if (undoStack.length && undoStack[undoStack.length - 1] === key) return;
        undoStack.push(key);
        if (undoStack.length > 25) undoStack.shift();
        redoStack = [];
    }

    function restoreSnapshot(key) {
        if (!pdfMainContainer || !key) return;
        isRestoringHistory = true;
        const layers = pdfMainContainer.querySelectorAll('.interaction-layer');
        const snap = JSON.parse(key);
        layers.forEach((l, i) => {
            if (snap[i] !== undefined) {
                l.innerHTML = snap[i];
                // Re-attach drag, resize, and delete handlers on restored overlay elements
                l.querySelectorAll('.added-text-element, .added-image-element').forEach(el => {
                    const bar = el.querySelector('.element-drag-bar') || el;
                    const rh = el.querySelector('.resize-handle');
                    const del = el.querySelector('.delete-btn');
                    if (typeof attachDrag === 'function') attachDrag(el, bar);
                    if (rh && typeof attachResize === 'function') attachResize(el, rh, el.classList.contains('added-text-element'));
                    if (del) del.addEventListener('click', (e) => { e.stopPropagation(); el.remove(); });
                });
            }
        });
        isRestoringHistory = false;
    }

    function performUndo() {
        if (undoStack.length < 2) { showToast('Nothing to undo.', 'info'); return; }
        redoStack.push(undoStack.pop());
        restoreSnapshot(undoStack[undoStack.length - 1]);
    }

    function performRedo() {
        if (redoStack.length === 0) { showToast('Nothing to redo.', 'info'); return; }
        const next = redoStack.pop();
        undoStack.push(next);
        restoreSnapshot(next);
    }

    document.getElementById('btn-undo-edit')?.addEventListener('click', performUndo);
    document.getElementById('btn-redo-edit')?.addEventListener('click', performRedo);
    document.addEventListener('keydown', (e) => {
        if (!editorWorkspace || editorWorkspace.classList.contains('hidden')) return;
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
            if (document.activeElement?.isContentEditable) return;
            e.preventDefault(); performUndo();
        } else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) {
            if (document.activeElement?.isContentEditable) return;
            e.preventDefault(); performRedo();
        }
    });
    if (pdfMainContainer) {
        let snapTimer = null;
        const obs = new MutationObserver(() => {
            if (isRestoringHistory) return;
            clearTimeout(snapTimer);
            snapTimer = setTimeout(snapshotEditor, 300);
        });
        obs.observe(pdfMainContainer, { childList: true, subtree: true });
    }

    // --- Recently Used Tools (persisted in localStorage) ---
    const RECENT_KEY = 'edityourpdf-recent-tools';
    const recentBar = document.getElementById('recent-tools-bar');
    function renderRecentTools() {
        if (!recentBar) return;
        let items = [];
        try { items = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]'); } catch (e) {}
        if (!items.length) { recentBar.classList.add('hidden'); return; }
        recentBar.classList.remove('hidden');
        recentBar.innerHTML = '';
        const lbl = document.createElement('span');
        lbl.textContent = 'Recent:';
        recentBar.appendChild(lbl);
        items.forEach(it => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'chip-action-btn';
            btn.dataset.recentCard = it.id;
            btn.textContent = it.label;
            btn.addEventListener('click', () => document.getElementById(it.id)?.click());
            recentBar.appendChild(btn);
        });
    }
    toolCards.forEach(card => {
        card.addEventListener('click', () => {
            const label = card.querySelector('h2')?.innerText?.trim();
            if (!label || !card.id) return;
            let items = [];
            try { items = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]'); } catch (e) {}
            items = [{ id: card.id, label }, ...items.filter(x => x.id !== card.id)].slice(0, 4);
            localStorage.setItem(RECENT_KEY, JSON.stringify(items));
            renderRecentTools();
        });
    });
    renderRecentTools();

    // --- Keyboard Shortcuts Modal (?, /, Esc) ---
    const shortcutsModal = document.getElementById('shortcuts-modal');
    document.getElementById('btn-show-shortcuts')?.addEventListener('click', () => shortcutsModal?.classList.remove('hidden'));
    document.getElementById('btn-close-shortcuts')?.addEventListener('click', () => shortcutsModal?.classList.add('hidden'));
    document.addEventListener('keydown', (e) => {
        const tag = document.activeElement?.tagName;
        const typing = tag === 'INPUT' || tag === 'TEXTAREA' || document.activeElement?.isContentEditable;
        if (e.key === 'Escape') {
            document.querySelectorAll('.modal-overlay').forEach(m => m.classList.add('hidden'));
            return;
        }
        if (typing) return;
        if (e.key === '?') {
            e.preventDefault();
            shortcutsModal?.classList.toggle('hidden');
        } else if (e.key === '/') {
            const dash = document.getElementById('home-dashboard');
            if (dash && !dash.classList.contains('hidden')) {
                e.preventDefault();
                searchInput?.focus();
            }
        }
    });

    // --- Global Drag & Drop Quick-Open PDF Modal (on Home Dashboard) ---
    let droppedPdfFile = null;
    const dropModal = document.getElementById('global-drop-modal');
    const dropName = document.getElementById('global-drop-filename');
    document.getElementById('btn-close-global-drop')?.addEventListener('click', () => {
        droppedPdfFile = null; dropModal?.classList.add('hidden');
    });
    document.addEventListener('dragover', (e) => {
        const dash = document.getElementById('home-dashboard');
        if (dash && !dash.classList.contains('hidden')) e.preventDefault();
    });
    document.addEventListener('drop', (e) => {
        const dash = document.getElementById('home-dashboard');
        if (!dash || dash.classList.contains('hidden')) return;
        const f = e.dataTransfer?.files?.[0];
        if (!f || f.type !== 'application/pdf') return;
        e.preventDefault();
        droppedPdfFile = f;
        if (dropName) dropName.innerText = f.name;
        dropModal?.classList.remove('hidden');
    });
    dropModal?.querySelectorAll('[data-drop-action]').forEach(btn => {
        btn.addEventListener('click', async () => {
            if (!droppedPdfFile) return;
            const file = droppedPdfFile;
            const action = btn.dataset.dropAction;
            droppedPdfFile = null;
            dropModal.classList.add('hidden');
            if (action === 'editor') { showView('editor'); await handleFiles([file], false); }
            else if (action === 'merge') { showView('merge'); await handleFiles([file], true); }
            else if (action === 'compress') { showView('compress'); if (typeof handleCompressFile === 'function') handleCompressFile(file); }
            else if (action === 'word') { showView('pdf-word'); convertPdfToDoc(file, 'word'); }
        });
    });
});

function animateCardsEntrance() {
    const cards = document.querySelectorAll('.tool-card.large');
    cards.forEach((card, i) => { card.classList.remove('card-animate'); void card.offsetWidth; card.style.animationDelay = (i * 0.06) + 's'; card.classList.add('card-animate'); });
}

// ==============================
// EDITOR SIDEBAR - ALL-IN-ONE TOOLS
// ==============================
let activeEditorTool = null;

function setupEditorSidebar() {
    const sidebar = document.getElementById('editor-tools-sidebar');
    const toggleBtn = document.getElementById('btn-toggle-sidebar');
    const openBtn = document.getElementById('btn-open-sidebar');
    if (toggleBtn) { toggleBtn.addEventListener('click', () => { sidebar.classList.add('collapsed'); if (openBtn) openBtn.classList.remove('hidden'); }); }
    if (openBtn) { openBtn.addEventListener('click', () => { sidebar.classList.remove('collapsed'); openBtn.classList.add('hidden'); }); }
    document.querySelectorAll('.sidebar-tool-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const tool = btn.dataset.editorTool;
            if (!currentPdfDoc) return showToast('Load a PDF first.', 'warning');
            document.querySelectorAll('.sidebar-tool-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            activeEditorTool = tool;
            openEditorToolPanel(tool);
        });
    });
    const closeBtn = document.getElementById('btn-close-tool-panel');
    if (closeBtn) closeBtn.addEventListener('click', closeEditorToolPanel);
    const applyBtn = document.getElementById('btn-apply-tool-action');
    if (applyBtn) applyBtn.addEventListener('click', () => { if (activeEditorTool) executeEditorTool(activeEditorTool); });
}

function openEditorToolPanel(tool) {
    const panel = document.getElementById('editor-tool-panel');
    const title = document.getElementById('tool-panel-title');
    const body = document.getElementById('tool-panel-body');
    const applyBtn = document.getElementById('btn-apply-tool-action');
    applyBtn.classList.remove('hidden');
    const configs = {
        'rotate': { title: 'Rotate Pages', html: '<div style="display:flex;flex-direction:column;gap:12px;"><label style="color:#a5b4fc;font-size:0.85rem;">Rotation Angle</label><div style="display:flex;gap:8px;flex-wrap:wrap;"><button class="glass-btn secondary small rot-opt active" data-deg="90">90° CW</button><button class="glass-btn secondary small rot-opt" data-deg="180">180°</button><button class="glass-btn secondary small rot-opt" data-deg="270">90° CCW</button></div><label style="color:#a5b4fc;font-size:0.85rem;">Apply to</label><select class="glass-select" id="et-rotate-scope"><option value="all">All pages</option><option value="selected">Selected page only</option></select></div>' },
        'watermark': { title: 'Add Watermark', html: '<div style="display:flex;flex-direction:column;gap:10px;"><div style="background:rgba(0,0,0,0.25);border-radius:8px;border:1px solid rgba(255,255,255,0.08);padding:6px;display:flex;align-items:center;justify-content:center;min-height:120px;margin-bottom:4px;"><canvas id="et-wm-preview" style="max-width:100%;max-height:180px;border-radius:6px;display:block;"></canvas></div><input type="text" class="glass-input" id="et-wm-text" placeholder="Watermark text..." value="CONFIDENTIAL"><div style="display:flex;gap:10px;align-items:center;"><label style="color:#a5b4fc;font-size:0.85rem;">Position</label><select class="glass-select" id="et-wm-position" style="flex:1;"><option value="center">Center</option><option value="top-left">Top Left</option><option value="top-right">Top Right</option><option value="bottom-left">Bottom Left</option><option value="bottom-right">Bottom Right</option><option value="tiled">Tiled</option></select></div><div style="display:flex;gap:10px;align-items:center;"><label style="color:#a5b4fc;font-size:0.85rem;">Size</label><input type="range" id="et-wm-size" min="12" max="120" value="50" style="flex:1;"><span id="et-wm-size-val" style="color:#e2e8f0;font-size:0.85rem;">50</span></div><div style="display:flex;gap:10px;align-items:center;"><label style="color:#a5b4fc;font-size:0.85rem;">Opacity</label><input type="range" id="et-wm-opacity" min="5" max="80" value="15" style="flex:1;"><span id="et-wm-opacity-val" style="color:#e2e8f0;font-size:0.85rem;">15%</span></div><div style="display:flex;gap:10px;align-items:center;"><label style="color:#a5b4fc;font-size:0.85rem;">Rotation</label><input type="range" id="et-wm-rotation" min="-90" max="90" value="-45" style="flex:1;"><span id="et-wm-rotation-val" style="color:#e2e8f0;font-size:0.85rem;">-45°</span></div><div style="display:flex;gap:10px;align-items:center;"><label style="color:#a5b4fc;font-size:0.85rem;">Color</label><input type="color" id="et-wm-color" value="#888888"></div></div>' },
        'compress': { title: 'Compress PDF', html: '<div style="display:flex;flex-direction:column;gap:10px;"><label style="color:#a5b4fc;font-size:0.85rem;">Target File Size</label><p style="color:rgba(255,255,255,0.4);font-size:0.78rem;margin:0;">Leave empty for smart auto-compression.</p><div style="display:flex;gap:8px;align-items:center;"><input type="number" id="et-comp-target-val" class="glass-input" placeholder="e.g. 2" style="flex:1;"><select id="et-comp-target-unit" class="glass-select" style="width:70px;"><option value="KB">KB</option><option value="MB" selected>MB</option></select></div></div>' },
        'pagenums': { title: 'Add Page Numbers', html: '<div style="display:flex;flex-direction:column;gap:10px;"><label style="color:#a5b4fc;font-size:0.85rem;">Position</label><select class="glass-select" id="et-pn-position"><option value="bottom-center">Bottom Center</option><option value="bottom-right">Bottom Right</option><option value="bottom-left">Bottom Left</option><option value="top-center">Top Center</option><option value="top-right">Top Right</option></select><div style="display:flex;gap:10px;align-items:center;"><label style="color:#a5b4fc;font-size:0.85rem;">Size</label><input type="range" id="et-pn-size" min="8" max="24" value="12" style="flex:1;"><span id="et-pn-size-val" style="color:#e2e8f0;font-size:0.85rem;">12</span></div><label style="color:#a5b4fc;font-size:0.85rem;">Starting number</label><input type="number" class="glass-input" id="et-pn-start" value="1" min="1" style="width:80px;"></div>' },
        'resize': { title: 'Resize Pages', html: '<div style="display:flex;flex-direction:column;gap:10px;"><label style="color:#a5b4fc;font-size:0.85rem;">Target Size</label><div style="display:flex;gap:8px;flex-wrap:wrap;"><button class="glass-btn secondary small rs-opt active" data-rs="a4">A4</button><button class="glass-btn secondary small rs-opt" data-rs="letter">Letter</button><button class="glass-btn secondary small rs-opt" data-rs="legal">Legal</button><button class="glass-btn secondary small rs-opt" data-rs="a3">A3</button><button class="glass-btn secondary small rs-opt" data-rs="a5">A5</button></div><label style="display:flex;align-items:center;gap:8px;color:#e2e8f0;font-size:0.85rem;margin-top:6px;"><input type="checkbox" id="et-rs-aspect" checked> Keep aspect ratio</label></div>' },
        'redact-inline': { title: 'Redact Content', html: '<div style="display:flex;flex-direction:column;gap:10px;"><p style="color:#e2e8f0;font-size:0.85rem;"><i class="fa-solid fa-info-circle" style="color:#a5b4fc;"></i> Draw black rectangles on the page preview using your cursor.</p></div>' },
        'delete-inline': { title: 'Delete Pages', html: '<div id="et-delete-pages-list" style="display:flex;flex-direction:column;gap:8px;max-height:300px;overflow-y:auto;"></div>' },
        'extract-text': { title: 'Extract Text', html: '<div id="et-extracted-text" style="color:#e2e8f0;font-size:0.85rem;"><p style="color:rgba(255,255,255,0.5);">Click Apply to extract text.</p></div>' },
        'metadata-inline': { title: 'PDF Metadata', html: '<div id="et-metadata-display" style="color:#e2e8f0;font-size:0.85rem;"><p style="color:rgba(255,255,255,0.5);">Click Apply to view metadata.</p></div>' }
    };
    const cfg = configs[tool]; if (!cfg) return;
    title.textContent = cfg.title; body.innerHTML = cfg.html;
    if (tool === 'redact-inline') { applyBtn.innerHTML = '<i class="fa-solid fa-check"></i> Done'; document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active')); currentTool = 'redact'; updateCursor(); refreshOverlays(); }
    setupOptionButtons('.rot-opt', 'deg'); setupOptionButtons('.rs-opt', 'rs');
    const wmSize = document.getElementById('et-wm-size'); if (wmSize) wmSize.oninput = () => { document.getElementById('et-wm-size-val').textContent = wmSize.value; updateEditorWmPreview(); };
    const wmOp = document.getElementById('et-wm-opacity'); if (wmOp) wmOp.oninput = () => { document.getElementById('et-wm-opacity-val').textContent = wmOp.value + '%'; updateEditorWmPreview(); };
    const wmRot = document.getElementById('et-wm-rotation'); if (wmRot) wmRot.oninput = () => { document.getElementById('et-wm-rotation-val').textContent = wmRot.value + '°'; updateEditorWmPreview(); };
    const wmText = document.getElementById('et-wm-text'); if (wmText) wmText.oninput = () => updateEditorWmPreview();
    const wmPos = document.getElementById('et-wm-position'); if (wmPos) wmPos.onchange = () => updateEditorWmPreview();
    const wmCol = document.getElementById('et-wm-color'); if (wmCol) wmCol.oninput = () => updateEditorWmPreview();
    if (tool === 'watermark') initEditorWmPreview();
    const pnSize = document.getElementById('et-pn-size'); if (pnSize) pnSize.oninput = () => document.getElementById('et-pn-size-val').textContent = pnSize.value;
    if (tool === 'delete-inline') buildDeletePagesList();
    panel.classList.remove('hidden');
}

function setupOptionButtons(selector, dataKey) {
    document.querySelectorAll(selector).forEach(btn => {
        btn.addEventListener('click', () => { document.querySelectorAll(selector).forEach(b => { b.classList.remove('active', 'primary'); b.classList.add('secondary'); }); btn.classList.add('active'); btn.classList.remove('secondary'); btn.classList.add('primary'); });
    });
}
function closeEditorToolPanel() {
    document.getElementById('editor-tool-panel').classList.add('hidden');
    document.querySelectorAll('.sidebar-tool-btn').forEach(b => b.classList.remove('active'));
    activeEditorTool = null; currentTool = 'cursor';
    document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
    const cursorBtn = document.querySelector('.tool-btn[data-tool="cursor"]'); if (cursorBtn) cursorBtn.classList.add('active');
    updateCursor(); refreshOverlays();
}
function buildDeletePagesList() {
    if (!currentPdfDoc) return;
    const list = document.getElementById('et-delete-pages-list'); if (!list) return;
    const count = currentPdfDoc.getPageCount(); list.innerHTML = '';
    for (let i = 0; i < count; i++) {
        const item = document.createElement('label');
        item.style.cssText = 'display:flex;align-items:center;gap:8px;padding:8px 10px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.08);border-radius:8px;cursor:pointer;color:#e2e8f0;font-size:0.85rem;';
        item.innerHTML = `<input type="checkbox" class="et-del-cb" value="${i}"> Page ${i + 1}`;
        list.appendChild(item);
    }
}

async function executeEditorTool(tool) {
    if (!currentPdfDoc) return showToast('No PDF loaded.', 'warning');
    try {
        switch (tool) {
            case 'rotate': await execRotate(); break;
            case 'watermark': await execWatermark(); break;
            case 'compress': await execCompress(); break;
            case 'pagenums': await execPageNumbers(); break;
            case 'resize': await execResize(); break;
            case 'redact-inline': closeEditorToolPanel(); break;
            case 'delete-inline': await execDeletePages(); break;
            case 'extract-text': await execExtractText(); break;
            case 'metadata-inline': await execMetadata(); break;
        }
    } catch (e) { hideProgress(); console.error(e); showToast('Operation failed: ' + e.message, 'error'); }
}

async function execRotate() {
    const activeBtn = document.querySelector('.rot-opt.active');
    const degrees = parseInt(activeBtn?.dataset?.deg || '90');
    const scope = document.getElementById('et-rotate-scope')?.value || 'all';
    showProgress('Rotating...');
    await bakePendingEdits();
    const pages = currentPdfDoc.getPages();
    if (scope === 'selected') {
        const sel = document.querySelector('.page-wrapper.selected-page');
        if (!sel) { hideProgress(); return showToast('Select a page first.', 'warning'); }
        const idx = parseInt(sel.dataset.pageNumber) - 1;
        pages[idx].setRotation(PDFLib.degrees(pages[idx].getRotation().angle + degrees));
    } else { pages.forEach(p => p.setRotation(PDFLib.degrees(p.getRotation().angle + degrees))); }
    await renderAllPages(); hideProgress(); closeEditorToolPanel();
    showToast(`Rotated ${scope === 'all' ? 'all pages' : 'selected page'} by ${degrees}°`, 'success');
}
// Editor watermark preview
async function initEditorWmPreview() {
    if (!currentPdfDoc) return;
    try {
        const bytes = await currentPdfDoc.save();
        const pdf = await pdfjsLib.getDocument(bytes).promise;
        const page = await pdf.getPage(1);
        const vp = page.getViewport({ scale: 0.5 });
        const off = document.createElement('canvas'); off.width = vp.width; off.height = vp.height;
        await page.render({ canvasContext: off.getContext('2d'), viewport: vp }).promise;
        window._editorWmImg = new Image();
        window._editorWmImg.onload = () => updateEditorWmPreview();
        window._editorWmImg.src = off.toDataURL();
    } catch (e) { console.error('Editor WM preview error:', e); }
}
function updateEditorWmPreview() {
    const img = window._editorWmImg; if (!img) return;
    const canvas = document.getElementById('et-wm-preview'); if (!canvas) return;
    const ctx = canvas.getContext('2d');
    canvas.width = img.width; canvas.height = img.height;
    ctx.drawImage(img, 0, 0);
    const text = document.getElementById('et-wm-text')?.value || 'WATERMARK';
    const fontSize = parseInt(document.getElementById('et-wm-size')?.value || '50') * (img.width / 595);
    const opPct = parseInt(document.getElementById('et-wm-opacity')?.value || '15');
    const rotation = parseInt(document.getElementById('et-wm-rotation')?.value || '-45');
    const position = document.getElementById('et-wm-position')?.value || 'center';
    const color = document.getElementById('et-wm-color')?.value || '#888888';
    ctx.save(); ctx.globalAlpha = opPct / 100; ctx.font = `bold ${fontSize}px sans-serif`; ctx.fillStyle = color;
    const rad = (rotation * Math.PI) / 180;
    if (position === 'tiled') {
        const tw = ctx.measureText(text).width; const stepX = tw + fontSize * 1.5; const stepY = fontSize * 3;
        for (let y = -canvas.height; y < canvas.height * 2; y += stepY) {
            for (let x = -canvas.width; x < canvas.width * 2; x += stepX) {
                ctx.save(); ctx.translate(x, y); ctx.rotate(rad); ctx.fillText(text, 0, 0); ctx.restore();
            }
        }
    } else {
        const tw = ctx.measureText(text).width; let x, y;
        switch (position) {
            case 'top-left': x = fontSize * 0.5; y = fontSize * 1.5; break;
            case 'top-right': x = canvas.width - tw - fontSize * 0.5; y = fontSize * 1.5; break;
            case 'bottom-left': x = fontSize * 0.5; y = canvas.height - fontSize * 0.5; break;
            case 'bottom-right': x = canvas.width - tw - fontSize * 0.5; y = canvas.height - fontSize * 0.5; break;
            default: x = canvas.width / 2 - tw / 2; y = canvas.height / 2 + fontSize / 3; break;
        }
        ctx.translate(x + tw / 2, y - fontSize / 3); ctx.rotate(rad); ctx.fillText(text, -tw / 2, fontSize / 3);
    }
    ctx.restore();
}

async function execWatermark() {
    const text = document.getElementById('et-wm-text')?.value?.trim(); if (!text) return showToast('Enter watermark text.', 'warning');
    const size = parseInt(document.getElementById('et-wm-size')?.value || '50');
    const opacity = parseInt(document.getElementById('et-wm-opacity')?.value || '15') / 100;
    const rotation = parseInt(document.getElementById('et-wm-rotation')?.value || '-45');
    const position = document.getElementById('et-wm-position')?.value || 'center';
    const hex = document.getElementById('et-wm-color')?.value || '#888888';
    const r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
    showProgress('Adding watermark...');
    await bakePendingEdits();
    for (const page of currentPdfDoc.getPages()) {
        const { width, height } = page.getSize();
        if (position === 'tiled') {
            const textW = text.length * size * 0.3; const stepX = textW + size * 1.5; const stepY = size * 3;
            for (let ty = 0; ty < height; ty += stepY) {
                for (let tx = 0; tx < width; tx += stepX) {
                    page.drawText(text, { x: tx, y: ty, size, color: PDFLib.rgb(r, g, b), opacity, rotate: PDFLib.degrees(rotation) });
                }
            }
        } else {
            const textW = text.length * size * 0.3; const margin = size * 0.5; let x, y;
            switch (position) {
                case 'top-left': x = margin; y = height - size - margin; break;
                case 'top-right': x = width - textW - margin; y = height - size - margin; break;
                case 'bottom-left': x = margin; y = margin + size * 0.5; break;
                case 'bottom-right': x = width - textW - margin; y = margin + size * 0.5; break;
                default: x = width / 2 - textW / 2; y = height / 2; break;
            }
            page.drawText(text, { x, y, size, color: PDFLib.rgb(r, g, b), opacity, rotate: PDFLib.degrees(rotation) });
        }
    }
    await renderAllPages(); hideProgress(); closeEditorToolPanel(); showToast('Watermark added.', 'success');
}
async function execCompress() {
    showProgress('Compressing...');
    await bakePendingEdits();
    const origBytes = await currentPdfDoc.save();
    const originalSize = origBytes.length;
    const pdf = await pdfjsLib.getDocument(origBytes).promise;
    const totalPages = pdf.numPages;

    // Get target size if specified
    const targetValEl = document.getElementById('et-comp-target-val');
    const targetUnitEl = document.getElementById('et-comp-target-unit');
    const targetVal = parseFloat(targetValEl?.value || '0');
    const targetUnit = targetUnitEl?.value || 'MB';
    let targetBytes = 0;
    if (targetVal > 0) {
        targetBytes = targetUnit === 'KB' ? targetVal * 1024 : targetVal * 1024 * 1024;
    }

    // Helper to compress at given quality & scale
    async function compressAt(q, s) {
        const newDoc = await PDFLib.PDFDocument.create();
        for (let i = 1; i <= totalPages; i++) {
            const page = await pdf.getPage(i);
            const origVP = page.getViewport({ scale: 1.0 });
            const renderVP = page.getViewport({ scale: s });
            const canvas = document.createElement('canvas');
            canvas.width = renderVP.width; canvas.height = renderVP.height;
            await page.render({ canvasContext: canvas.getContext('2d'), viewport: renderVP }).promise;
            const img = await newDoc.embedJpg(canvas.toDataURL('image/jpeg', q));
            const newPage = newDoc.addPage([origVP.width, origVP.height]);
            newPage.drawImage(img, { x: 0, y: 0, width: origVP.width, height: origVP.height });
        }
        return await newDoc.save();
    }

    let resultBytes;

    if (targetBytes <= 0) {
        // Smart auto-compress
        resultBytes = await compressAt(0.6, 1.0);
    } else {
        // Phase 1: Quality search at scale=1.0
        let bestPdf = null, bestDiff = Infinity;
        let lo = 0.01, hi = 0.95;
        for (let i = 0; i < 10; i++) {
            const qMid = (lo + hi) / 2;
            const c = await compressAt(qMid, 1.0);
            const diff = Math.abs(c.length - targetBytes);
            if (diff < bestDiff) { bestPdf = c; bestDiff = diff; }
            if (c.length <= targetBytes) lo = qMid; else hi = qMid;
            if (diff < targetBytes * 0.02 || Math.abs(hi - lo) < 0.01) break;
        }

        if (bestPdf && bestPdf.length <= targetBytes * 1.03) {
            resultBytes = bestPdf;
        } else {
            // Phase 2: Scale search
            let sLo = 0.1, sHi = 1.0, foundScale = 0.5;
            for (let i = 0; i < 8; i++) {
                const sMid = (sLo + sHi) / 2;
                const c = await compressAt(0.4, sMid);
                const diff = Math.abs(c.length - targetBytes);
                if (diff < bestDiff) { bestPdf = c; bestDiff = diff; }
                if (c.length <= targetBytes) { foundScale = sMid; sLo = sMid; } else { sHi = sMid; }
                if (diff < targetBytes * 0.03 || Math.abs(sHi - sLo) < 0.02) break;
            }
            // Phase 3: Refine quality at found scale
            lo = 0.01; hi = 0.95;
            for (let i = 0; i < 7; i++) {
                const qMid = (lo + hi) / 2;
                const c = await compressAt(qMid, foundScale);
                const diff = Math.abs(c.length - targetBytes);
                if (diff < bestDiff) { bestPdf = c; bestDiff = diff; }
                if (c.length <= targetBytes) lo = qMid; else hi = qMid;
                if (diff < targetBytes * 0.01 || Math.abs(hi - lo) < 0.01) break;
            }
            resultBytes = bestPdf;
        }
    }

    currentPdfDoc = await PDFLib.PDFDocument.load(resultBytes);
    await renderAllPages(); hideProgress(); closeEditorToolPanel();
    const saved = Math.round((1 - resultBytes.length / originalSize) * 100);
    const fromStr = originalSize > 1024 * 1024 ? (originalSize / 1024 / 1024).toFixed(2) + 'MB' : (originalSize / 1024).toFixed(0) + 'KB';
    const toStr = resultBytes.length > 1024 * 1024 ? (resultBytes.length / 1024 / 1024).toFixed(2) + 'MB' : (resultBytes.length / 1024).toFixed(0) + 'KB';
    showToast(`Compressed: ${fromStr} → ${toStr} (${saved}% smaller)`, 'success');
}
async function execPageNumbers() {
    const position = document.getElementById('et-pn-position')?.value || 'bottom-center';
    const size = parseInt(document.getElementById('et-pn-size')?.value || '12');
    const startNum = parseInt(document.getElementById('et-pn-start')?.value || '1');
    showProgress('Adding page numbers...');
    await bakePendingEdits();
    const pages = currentPdfDoc.getPages();
    for (let i = 0; i < pages.length; i++) {
        const page = pages[i]; const { width, height } = page.getSize(); const num = String(startNum + i);
        let x, y;
        if (position.startsWith('bottom')) y = 25; else y = height - 25;
        if (position.endsWith('center')) x = width / 2 - (num.length * size * 0.3); else if (position.endsWith('right')) x = width - 40; else x = 25;
        page.drawText(num, { x, y, size, color: PDFLib.rgb(0.3, 0.3, 0.3) });
    }
    await renderAllPages(); hideProgress(); closeEditorToolPanel(); showToast(`Page numbers added (${position}).`, 'success');
}
async function execResize() {
    const SIZES = { a4: [595.28, 841.89], letter: [612, 792], legal: [612, 1008], a3: [841.89, 1190.55], a5: [419.53, 595.28] };
    const activeBtn = document.querySelector('.rs-opt.active');
    const sizeKey = activeBtn?.dataset?.rs || 'a4';
    const [targetW, targetH] = SIZES[sizeKey] || SIZES.a4;
    const keepAspect = document.getElementById('et-rs-aspect')?.checked ?? true;
    showProgress('Resizing...');
    await bakePendingEdits();
    const bytes = await currentPdfDoc.save();
    const pdf = await pdfjsLib.getDocument(bytes).promise;
    const newDoc = await PDFLib.PDFDocument.create();
    for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i); const origVp = page.getViewport({ scale: 1.0 }); const renderVp = page.getViewport({ scale: 2.0 });
        const canvas = document.createElement('canvas'); canvas.width = renderVp.width; canvas.height = renderVp.height;
        await page.render({ canvasContext: canvas.getContext('2d'), viewport: renderVp }).promise;
        const img = await newDoc.embedJpg(canvas.toDataURL('image/jpeg', 0.92));
        const newPage = newDoc.addPage([targetW, targetH]);
        if (keepAspect) { const or = origVp.width / origVp.height; const tr = targetW / targetH; let dw, dh; if (or > tr) { dw = targetW; dh = targetW / or; } else { dh = targetH; dw = targetH * or; } newPage.drawImage(img, { x: (targetW - dw) / 2, y: (targetH - dh) / 2, width: dw, height: dh }); }
        else { newPage.drawImage(img, { x: 0, y: 0, width: targetW, height: targetH }); }
    }
    const newBytes = await newDoc.save();
    currentPdfDoc = await PDFLib.PDFDocument.load(newBytes);
    await renderAllPages(); hideProgress(); closeEditorToolPanel(); showToast(`Pages resized to ${sizeKey.toUpperCase()}.`, 'success');
}
async function execDeletePages() {
    const checkboxes = document.querySelectorAll('.et-del-cb:checked');
    if (checkboxes.length === 0) return showToast('Select at least one page.', 'warning');
    if (checkboxes.length >= currentPdfDoc.getPageCount()) return showToast('Cannot delete all pages.', 'warning');
    showProgress('Deleting pages...');
    await bakePendingEdits();
    const indices = Array.from(checkboxes).map(cb => parseInt(cb.value)).sort((a, b) => b - a);
    for (const idx of indices) currentPdfDoc.removePage(idx);
    await renderAllPages(); hideProgress(); closeEditorToolPanel();
    showToast(`Deleted ${indices.length} page(s). ${currentPdfDoc.getPageCount()} remaining.`, 'success');
}
async function execExtractText() {
    showProgress('Extracting text...'); const bytes = await currentPdfDoc.save();
    const pdf = await pdfjsLib.getDocument(bytes).promise; let allText = '';
    for (let i = 1; i <= pdf.numPages; i++) { const page = await pdf.getPage(i); const content = await page.getTextContent(); const pageText = content.items.map(item => item.str).join(' '); if (pageText.trim()) allText += `--- Page ${i} ---\n${pageText.trim()}\n\n`; }
    hideProgress(); const display = document.getElementById('et-extracted-text');
    if (!allText.trim()) { display.innerHTML = '<p style="color:#f87171;">No text found.</p>'; }
    else { display.innerHTML = `<pre style="white-space:pre-wrap;word-break:break-word;max-height:300px;overflow-y:auto;padding:12px;background:rgba(0,0,0,0.3);border-radius:8px;font-size:0.8rem;color:#e2e8f0;">${allText.replace(/</g, '&lt;')}</pre><div style="display:flex;gap:8px;margin-top:10px;"><button class="glass-btn secondary small" onclick="navigator.clipboard.writeText(document.querySelector('#et-extracted-text pre').textContent).then(()=>showToast('Copied!','success'))"><i class="fa-solid fa-copy"></i> Copy</button><button class="glass-btn secondary small" onclick="(()=>{const b=new Blob([document.querySelector('#et-extracted-text pre').textContent],{type:'text/plain'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='extracted.txt';a.click();})()"><i class="fa-solid fa-download"></i> Download .txt</button></div>`; }
    document.getElementById('btn-apply-tool-action').classList.add('hidden');
}
async function execMetadata() {
    showProgress('Reading metadata...');
    const title = currentPdfDoc.getTitle() || 'N/A', author = currentPdfDoc.getAuthor() || 'N/A', subject = currentPdfDoc.getSubject() || 'N/A';
    const creator = currentPdfDoc.getCreator() || 'N/A', producer = currentPdfDoc.getProducer() || 'N/A';
    const pageCount = currentPdfDoc.getPageCount();
    const creationDate = currentPdfDoc.getCreationDate(), modDate = currentPdfDoc.getModificationDate();
    const fmt = (d) => { if (!d) return 'N/A'; try { return d.toLocaleDateString() + ' ' + d.toLocaleTimeString(); } catch { return 'N/A'; } };
    const bytes = await currentPdfDoc.save(); const sizeKB = (bytes.length / 1024).toFixed(1); const sizeMB = (bytes.length / (1024 * 1024)).toFixed(2);
    const sizeStr = bytes.length > 1024 * 1024 ? `${sizeMB} MB` : `${sizeKB} KB`;
    hideProgress(); const display = document.getElementById('et-metadata-display');
    display.innerHTML = `<div style="display:grid;grid-template-columns:auto 1fr;gap:6px 14px;font-size:0.85rem;"><span style="color:rgba(255,255,255,0.5);text-align:right;">Pages</span><span style="color:#a5b4fc;">${pageCount}</span><span style="color:rgba(255,255,255,0.5);text-align:right;">Size</span><span style="color:#a5b4fc;">${sizeStr}</span><span style="color:rgba(255,255,255,0.5);text-align:right;">Title</span><span style="color:#a5b4fc;">${title}</span><span style="color:rgba(255,255,255,0.5);text-align:right;">Author</span><span style="color:#a5b4fc;">${author}</span><span style="color:rgba(255,255,255,0.5);text-align:right;">Subject</span><span style="color:#a5b4fc;">${subject}</span><span style="color:rgba(255,255,255,0.5);text-align:right;">Creator</span><span style="color:#a5b4fc;">${creator}</span><span style="color:rgba(255,255,255,0.5);text-align:right;">Producer</span><span style="color:#a5b4fc;">${producer}</span><span style="color:rgba(255,255,255,0.5);text-align:right;">Created</span><span style="color:#a5b4fc;">${fmt(creationDate)}</span><span style="color:rgba(255,255,255,0.5);text-align:right;">Modified</span><span style="color:#a5b4fc;">${fmt(modDate)}</span></div>`;
    document.getElementById('btn-apply-tool-action').classList.add('hidden');
}

