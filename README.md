# Favicon Studio

A browser-based favicon generator that creates complete favicon asset packs from PNG or SVG sources.

Everything runs client-side: upload your files, generate assets in-browser, and download a ZIP with no server processing.

## Highlights

- Light + dark source support
- Drag-and-drop upload zones with live source previews
- Fixed light/dark preview surfaces for quick visual checks
- System-aware theme UI (light, dark, or system)
- Custom ZIP naming
- Two export modes:
	- Modern
	- Full compatibility (includes legacy Microsoft tile files)

## Generated Assets

Every export includes:

- favicon.ico (16/32/48)
- favicon-16x16.png
- favicon-32x32.png
- apple-touch-icon.png
- android-chrome-192x192.png
- android-chrome-512x512.png
- light/ and dark/ mode folders with per-mode assets
- favicon-usage.html
- README.txt

### Full compatibility mode adds

- site.webmanifest (root)
- browserconfig.xml
- mstile-150x150.png
- favicon-light-32x32.png
- favicon-dark-32x32.png
- favicon-light.svg and favicon-dark.svg (when SVG source is available)
- favicon-snippet.html

## How It Works

1. Upload a light-mode source (PNG or SVG).
2. Optionally upload a dark-mode source.
3. Choose ZIP filename.
4. Choose export mode (Modern or Full compatibility).
5. Download ZIP.

If no dark source is provided, the light source is used for dark-mode generation.

## Local Development

### Requirements

- Bun 1.3+

### Install

```bash
bun install
```

### Run web app only

```bash
bun run dev:web
```

### Run all workspaces

```bash
bun run dev
```

### Build

```bash
bun run build
```

### Type check

```bash
bun run check-types
```

### Lint + format

```bash
bun run check
```

## Workspace Layout

```text
favicon-generator/
├─ apps/
│  └─ web/              # React + TanStack Router app
├─ packages/
│  ├─ config/           # Shared TS config
│  └─ env/              # Environment helpers
└─ README.md
```

## Notes

- Icon processing uses Canvas APIs in the browser.
- ZIP creation uses JSZip.
- This project is intended for static favicon asset generation workflows.
