# Yamtrack (Nimi App)

Local-first adaptation of [Yamtrack](https://github.com/FuzzyGrim/Yamtrack) (All-in-One Media Tracker for Movies, TV Shows, Anime, Manga, Books & Games) built for **Nimi** (`managed-web` + `web` carriers, `guest-preview` access mode).

## Upstream Provenance

- **Upstream repository**: https://github.com/FuzzyGrim/Yamtrack
- **Upstream baseline**: `v0.26.3` (`133c7c2956aad02b5d91de88c4420dcdcc1c1613`)
- **License**: GNU AGPL-3.0 (see `LICENSE`)

This Nimi adaptation replaces the upstream Django/PostgreSQL/Redis server stack with a self-contained React + TypeScript + Vite 6 + Tailwind v4 client-side app persisted in browser `localStorage`, preserving Yamtrack's dark-sleek multi-media tracking UX while adding an on-demand **AI Taste Curator** (`curator` slot) and passive `integration.provide` support (`io.github.nimiplatform.yamtrack.media.v1`).

## Features

- **Multi-Media Library**: Track Movies, TV Shows, Anime, Manga, Books, and Games with Poster Grid and Table views, search, status filters, sorting, 1–10 ratings, `+1` quick progress buttons, notes, and JSON import/export.
- **Custom Lists**: Organize titles into themed collections with automatic 2x2 poster collages and list detail management.
- **Taste Analytics**: Completion KPIs, consumption totals (hours, episodes, chapters, pages, movies), average score by media type, media/status distributions, genre breakdown, and Top Rated shelf.
- **On-Demand AI Taste Curator (`curator` slot)**: Synthesizes a cross-media Taste Profile, suggests tailored next picks with 1-click **Add to Planned**, and produces spoiler-free recaps bounded by your exact logged progress.
- **Cross-App Provider (`io.github.nimiplatform.yamtrack.media.v1`)**: Passively serves `media.list_library` (`effect: 'read'`) to connected Nimi apps without intrusive chrome or startup prompts.

## Development

```bash
pnpm install
pnpm run dev:web      # http://127.0.0.1:4446
pnpm run test:app     # Vitest suite
pnpm run typecheck    # TypeScript check
pnpm run build        # Desktop managed-web bundle (dist/renderer)
pnpm run build:web    # Hosted web bundle (dist-web)
pnpm run check        # nimi-app check
pnpm run pack         # nimi-app pack
```
