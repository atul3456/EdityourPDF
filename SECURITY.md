# Security Policy

## Supported Versions

EdityourPDF is hosted directly from the `main` branch via GitHub Pages.

| Branch | Supported |
| ------ | --------- |
| `main` | Yes       |

## Reporting a Vulnerability

If you discover a security vulnerability in **EdityourPDF**, please do **not** open a public issue with exploit details.

Instead, report it privately via **GitHub Security Advisories** (`Security` tab → `Report a vulnerability`) or contact the maintainer through GitHub.

## Privacy & Client-Side Architecture

- All PDF and image editing runs locally in the user's browser.
- Optional **AI Summarize PDF** uses a user-provided Gemini API key (BYOK) stored locally in the user's browser and never sent to any repository backend.
- Optional **AI Image Enhancer** routes images to a dedicated Hugging Face ZeroGPU Space (`Real-ESRGAN` + `GFPGAN`) with automatic fallback to local browser processing.
- No API keys or secrets are stored in this repository.
