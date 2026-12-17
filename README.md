# Ostracon website

Product site for the Ostracon desktop app: what it does, the themes, and the Windows installer download.

## Development

```bash
bun install
bun run dev
```

## Build

```bash
bun run build
```

## Deploy

Hosted on Vercel with this folder as the project root (framework preset: Vite, output `dist`).
The installer served by the download button lives in `public/downloads/`.
