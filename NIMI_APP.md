# Yamtrack Companion

Yamtrack Companion is a native Nimi Desktop client connecting directly to your **self-hosted Yamtrack** server via Yamtrack's official **OpenAPI 3.0.3** REST API (`/api/v1/*`). Browse your live media library across Movies, TV Shows, Anime, Manga, Books, Games, Comics, and Board Games, log `+1` progress increments, ratings, statuses, and custom lists directly back to your Yamtrack server, inspect server statistics and release calendars, and use an on-demand **AI Taste Curator** powered by Nimi Runtime.

## First steps

1. **Generate a Yamtrack API key** — Sign in to your self-hosted Yamtrack server and create an API key (supported via either `X-API-Key` or `Authorization: Bearer`).
2. **Connect your server** — Launch Yamtrack Companion, enter your server URL (for example `http://127.0.0.1:8000` or `https://yamtrack.example.com`), choose your auth header, paste your API token, click **Test Connection**, and click **Connect to Yamtrack**.
3. **Track & update your library** — Filter by media type, status (`Planning`, `In Progress`, `Paused`, `Completed`, `Dropped`), or title search. Click **`+1 Progress`** or **Edit** on any entry to write updated progress, 0–10 score, status, custom lists, or notes straight to your Yamtrack server, or click **Track Media** to search your server's configured metadata providers (TMDB, MAL, AniList, IGDB, OpenLibrary, etc.) or add a manual title.
4. **Custom Lists, Stats & Calendar** — Switch to **Lists** or **Stats & Calendar** in the header to manage custom lists and review live server statistics and upcoming episodes/releases.

## Optional AI Taste Curator & Cross-App Integration

- Core Yamtrack browsing, provider search, progress/rating updates, and list management work as soon as your Yamtrack server is connected — Nimi sign-in is not required on startup.
- Open **AI Curator** to run on-demand Taste Profile & Next Picks or Spoiler-Free Progress Recaps via your configured `curator` slot in Nimi Center. Nothing is written to your Yamtrack server unless you explicitly click save.
- When connected to Nimi Runtime, Yamtrack Companion exposes the read-only local integration `io.github.nimiplatform.yamtrack.media.v1` (`media.list_library`), backed strictly by live `/api/v1/media/` responses from your connected Yamtrack server.

## Data handling and storage

- Your configured Yamtrack server URL, auth scheme, server metadata, and OS-encrypted API token are stored locally in Electron `userData` (`yamtrack-companion/connection.json`) inside your Nimi Host profile.
- The API token is encrypted with Electron `safeStorage` and never written in plaintext. If OS encryption is unavailable, the token remains in session-only memory and is cleared on exit.
- All API calls route exclusively through a scoped main-process proxy allowlisted to your configured Yamtrack server origin (`yamtrack-companion/proxy-allowlist.json`), so the renderer never sees your raw API token.

## Limitations

- Requires a reachable self-hosted Yamtrack server exposing `/api/v1/*` (OpenAPI 3.0.3).
- No bundled Django/Celery/Redis backend and no placeholder starter catalog are shipped; when disconnected, Yamtrack Companion waits cleanly for your server connection.

## Help & upstream project

- Report issues or get help: [Nimi Issues](https://github.com/nimiplatform/nimi/issues)
- Upstream open-source project (AGPL-3.0): https://github.com/FuzzyGrim/Yamtrack
