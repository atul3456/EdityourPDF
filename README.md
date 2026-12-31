# ✏️ EdityourPDF

A fast, **100% browser-based** PDF & Image editing suite with a Glassogradiant UI. Your files never leave your device — zero server uploads.

🌐 **Live Site:** https://atul3456.github.io/EdityourPDF/glassy-tools/

---

## ✨ Highlights

- **Instant Search & Category Filter** — Quickly find any of the 25+ PDF tools (`/` to focus search) and Image tools.
- **Recently Used Tools** — Saved locally in `localStorage` for fast access.
- **Theme Switcher** — Ocean, Sunset, and Midnight gradient themes (persisted locally).
- **Keyboard Shortcuts Guide** — Press `?` anytime (`Ctrl+Z` / `Ctrl+Y` Undo/Redo, `Esc` to close popups).
- **Drag & Drop Anywhere** — Drop a PDF anywhere on the home dashboard to quickly open it in Edit, Compress, Merge, or PDF to Word.
- **Chained Workflows & Share** — After finishing a task, jump straight to **Edit** / **Compress** or **Share** directly on mobile.
- **PWA (Installable & Offline Ready)** — Install to home screen / desktop via `manifest.json` and `service-worker.js`.

## 📄 PDF Tools (`index.html`)

- **Core:** PDF Editor (text, images, signatures, crop, Undo/Redo), Merge, Split, Compress (**Lossless Sharp Text** + **Target Size KB/MB**)
- **Convert:** PDF ↔ Images, Photo to PDF, PDF to Word/PPT/Writer (**Editable Text** + **Exact Visual** modes), PDF to Excel/CSV, PDF to Text, PDF to Markdown
- **Organize & Edit:** Rotate, Reorder, Delete Pages, Resize Pages (A4/Letter/Legal/Custom), Watermark, Page Numbers, Fill PDF Form
- **Security & AI:** Protect/Unlock, Redact, Compare PDFs, Metadata Viewer, OCR (Tesseract.js), Summarize PDF (requires `GEMINI_API_KEY` in `glassy-tools/js/config.js`)

## 🖼️ Image Editor (`pages/image-editor.html`)

- Compress (target KB/MB), Enhance (brightness/contrast/sharpness/filters), Edit (crop, draw, text), Resize, Convert (PNG/JPG/WebP), Watermark, Rotate, Add Text.

## 🚀 Running Locally

Open `glassy-tools/index.html` with any static server (e.g. XAMPP Apache, VS Code Live Server, or GitHub Pages). No Node.js backend required!
