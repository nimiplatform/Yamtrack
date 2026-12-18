# Yamtrack — All-in-One Media Tracker

Yamtrack is a dark-sleek, local-first media tracker for **Movies, TV Shows, Anime, Manga, Books, and Games**. Log progress in one click, rate titles from 1 to 10, organize custom collections, explore your cross-media taste analytics, and consult an optional **AI Taste Curator** whenever you want personalized next picks or spoiler-free recaps.

## First Steps

1. **Explore your library right away** — Yamtrack opens locally with curated starter entries across Movies, TV Shows, Anime, Manga, Books, and Games. No sign-in is required to browse, edit, or track your collection.
2. **Track progress in one click** — Click **`+1`** on any TV show, anime, manga, book, or game card (or table row) to log the next episode, chapter, page, or hour. Reaching the total automatically marks the title as **Completed**.
3. **Filter, rate, and add your own titles** — Use the left sidebar to switch media types, filter by status (**In Progress**, **Completed**, **Planned**, **Paused**, **Dropped**), switch between **Poster Grid** and **Table View**, or click **Add Entry** to log any title with a 1–10 score, genres, dates, custom lists, and personal notes.
4. **Curate lists & inspect Taste Analytics** — Open **Custom Lists** to build themed collections or open **Taste Analytics** to review completion counts, average scores by media type, total hours/episodes/chapters/pages logged, and genre distribution.

## Optional AI Taste Curator (Nimi Runtime)

Open **AI Curator** from the top bar or sidebar whenever you want on-demand AI assistance via your connected Nimi PC (`curator` text generation slot):

- **Taste Profile & Tailored Picks** — Analyzes your highest-rated titles across media types to synthesize a Taste Profile and recommend tailored next Movies, TV Shows, Anime, Manga, Books, or Games with a **1-click Add to Planned** button.
- **Spoiler-Free Recaps** — Generates a concise "Previously On…" recap calibrated strictly to your exact logged episode, chapter, page, or hour progress so you can jump back into a paused series without spoilers.

If Nimi is not connected or the `curator` slot is not yet configured, triggering an AI action opens Nimi Center to guide setup while keeping your local media library untouched.

## Cross-App Library Integration

When connected to Nimi Runtime, Yamtrack passively exposes a read-only local integration (`io.github.nimiplatform.yamtrack.media.v1`, operation `media.list_library`) so other approved Nimi Apps can read your tracked titles, ratings, and progress filtered by media type or status.

## Data & Privacy

- All tracked titles, ratings, progress, notes, and custom lists are stored locally in your browser's `localStorage` on this device.
- Use **Export JSON** / **Import JSON** in the library toolbar at any time to back up or transfer your collection.
- Only the rated library summary or selected title and progress you explicitly submit inside **AI Curator** is sent to your configured Nimi Runtime model.

## Limitations

- This standalone local-first edition runs completely in the browser without requiring Python, Django, Docker, Redis, or external metadata API keys; titles are created manually or added in one click from AI Curator recommendations.
- Poster artwork is generated locally as crisp inline SVG posters with zero external image hotlinks.

## Help & Upstream Project

- Yamtrack Nimi adaptation & issue tracker: https://github.com/nimiplatform/Yamtrack/issues
- Upstream Yamtrack project (AGPL-3.0): https://github.com/FuzzyGrim/Yamtrack
- Upstream Yamtrack documentation: https://fuzzygrim.github.io/Yamtrack/
