<p align="center">
  <img src="docs/hero.svg" alt="BackLogd" width="720" />
</p>

# BackLogd

Keep track of the shows and movies you watch. Your library lives in your browser: no account, no server, works offline.

**[Open the app](https://yssfdevops.github.io/BackLogd/)**

![Home, with the next episode of the show being watched](docs/screenshots/desktop-home.jpg)

<p align="center">
  <img src="docs/screenshots/mobile-home.jpg" alt="Home on a phone" width="280" />
  &nbsp;&nbsp;
  <img src="docs/screenshots/mobile-title.jpg" alt="A show on a phone" width="280" />
</p>

## What it does

- **Home** shows what you are watching, the next episode to tick off, and what comes out next.
- **Colours tell you what is new**: green for an episode that is out, orange for one on its way, pink for a premiere.
- **Shows and Movies** are sorted by status. The status follows from the episodes you mark: watching, up to date, finished.
- **Each title has its own page** with every season and episode, the order to watch an anime’s seasons and movies, your rating and your notes.
- **Calendar** with every scheduled episode and release, not only the next one.
- **Collections** groups your titles by streaming service and by movie saga, including the parts you are missing.
- **Discover** suggests movies and shows from what you like, with the best of each kind, great sagas and titles from other countries. Tick off what you saw years ago to make it better.
- **Sync** keeps the same library on your computer and your phone, for free, in a private repository of your own GitHub account.
- **Statistics** count the real length of every episode you have seen.
- Anything you mark, change or remove can be undone.

![Seasons and episodes of a show](docs/screenshots/desktop-title.jpg)

## Use it

1. Open the [app](https://yssfdevops.github.io/BackLogd/). In Chrome or Edge, the install button in the address bar gives it its own window and icon, ready to pin to the taskbar. In Firefox on Windows, use the “Add tab to taskbar” button. On a phone, use “Add to home screen”.
2. Get a free key at [themoviedb.org](https://www.themoviedb.org/settings/api) and paste it in **Settings**. Without a key you can still add titles by hand.

### On your own computer

Install [Node.js 20+](https://nodejs.org/), clone the repository, then run `scripts/Start-BackLogd.bat` (Windows), `scripts/start-backlogd.sh` (Mac and Linux), or `npm ci` once and `npm start`. It opens http://localhost:4173.

The library belongs to the address you open: the one at localhost and the one on the website are separate. Use a copy to move between them.

## Your data

Everything is stored in IndexedDB in your browser. **Settings → Save a copy** downloads a JSON file with your titles, progress, ratings and notes; **Restore a copy** brings it back, adding what is missing or replacing everything. Keys are never part of a copy.

To have the same library on several devices, and a backup of every day, follow the three steps in **Settings → Sync between devices**. It needs a private GitHub repository called `backlogd-data` and a key that can only open that repository.

## Development

```bash
npm run dev        # http://localhost:5173
npm run typecheck
npm run lint
npm run test       # Vitest
npm run test:e2e   # Playwright
npm run build
npm run icons      # redraws every icon from public/favicon.svg
```

TypeScript, React 19, React Router, Vite, Dexie and Workbox. Pushing to `main` deploys to GitHub Pages. See [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) and [docs/product-spec.md](./docs/product-spec.md).

## Attribution

This product uses the TMDB API but is not endorsed or certified by TMDB. Streaming availability by JustWatch.

## License

[MIT](./LICENSE)
