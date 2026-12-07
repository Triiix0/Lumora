# LUMORA — Accessibility Intelligence Platform

**See clearly. Build access.**

LUMORA is a full-stack web accessibility and compliance scanner powered by the LUMORA Inspection Engine in headless Chromium. All capabilities are available to every account with zero subscription gates.

## Features

- **Real WCAG 2.1 Scanning** — Inspect live URLs, crawl up to 5 internal site pages, or test pasted HTML snippets inside headless Chrome/Edge.
- **Color Contrast Diagnostics** — Measures real foreground/background contrast ratios on visible DOM text and generates passing accessible hex values.
- **Keyboard & Focus Order Inspector** — Traces tab-order stops, skip links, positive `tabindex` traps, and missing focus outline indicators.
- **Performance & Security Audits** — Measures TTFB, DOM complexity, render-blocking head scripts, image dimensions, HTTPS transport, and security headers.
- **Element-Level Code Fixes** — Exact CSS selectors, captured DOM markup, W3C WCAG rule links, and copy-ready code patches.
- **Audit Comparison & Exports** — Compare any two saved scans side-by-side and download JSON, Markdown Fix Plans (`.md`), or standalone HTML reports.

## Development

```bash
npm install
npm run dev
```

- Frontend dev server: `http://localhost:5173`
- Backend API server: `http://localhost:3001`

## Production Build

```bash
npm run build
npm start
```
