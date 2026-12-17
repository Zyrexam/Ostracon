# Ostracon website

Product site for the Ostracon desktop app: what it does, a live browser demo, and the Windows and Linux installer downloads.

Live at [ostracon-two.vercel.app](https://ostracon-two.vercel.app/).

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
The installers served by the download buttons live in `public/downloads/`.
