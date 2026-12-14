<p align="center">
  <img src="docs/hero.svg" alt="BackLogd" width="720" />
</p>

# BackLogd

Keep track of the shows and movies you watch, find the next one, and have the same library on your computer and your phone. No account, no server, no cost, and it works offline.

**[Open the app](https://yssfdevops.github.io/BackLogd/)**

![Home, with the next episode of the show being watched](docs/screenshots/desktop-home.jpg)

<p align="center">
  <img src="docs/screenshots/mobile-home.jpg" alt="Home on a phone, with the tab bar floating at the bottom" width="200" />
  &nbsp;
  <img src="docs/screenshots/mobile-title.jpg" alt="A show on a phone" width="200" />
  &nbsp;
  <img src="docs/screenshots/mobile-discover.jpg" alt="A suggestion in Discover, with where to watch it" width="200" />
  &nbsp;
  <img src="docs/screenshots/mobile-calendar.jpg" alt="The calendar on a phone" width="200" />
</p>

## What it does

- **Home** shows what you are watching, the next episode to tick off, and what comes out next.
- **Colours tell you what is new**: green for an episode that is out, orange for one on its way, pink for a premiere.
- **Shows and Movies** are sorted by status. The status follows from the episodes you mark: watching, up to date, finished.
- **Each title has its own page** with every season and episode, the order to watch an anime’s seasons and movies, your rating and your notes.
- **Calendar** with every scheduled episode and release, not only the next one.
- **Collections** groups your titles by streaming service and by movie saga, including the parts you are missing.
- **Discover** is behind the search button. It suggests movies and shows from what you like, the best rated of each kind, great sagas and titles from other countries, without sitcoms or reality shows. Each one opens with what it is about, its rating and where to watch it.
- **What you saw before the app** (a whole saga at once, or a single title) can be ticked off in Discover. It makes the suggestions better and stops them coming back, without filling your library or your statistics.
- **Sync** keeps the same library on your computer and your phone, for free, in a private repository of your own GitHub account. It saves a version every day that you can go back to.
- **Made for the phone too**: installed on the home screen it opens like an app, with a floating tab bar that steps aside while you scroll. Each image is downloaded at the size your screen needs and kept on the device, so it opens fast and works offline.
- **Statistics** count the real length of every episode you have seen.
- Anything you mark, change or remove can be undone.

![Seasons and episodes of a show](docs/screenshots/desktop-title.jpg)

## Use it

1. Open the [app](https://yssfdevops.github.io/BackLogd/). In Chrome or Edge, the install button in the address bar gives it its own window and icon, ready to pin to the taskbar. In Firefox on Windows, use the “Add tab to taskbar” button. On an iPhone, open it in Safari, tap Share and then “Add to Home Screen”. On Android, use “Install app” or “Add to home screen”.
2. Get a free key at [themoviedb.org](https://www.themoviedb.org/settings/api) and paste it in **Settings**. Without a key you can still add titles by hand.

### On your own computer

Install [Node.js 20+](https://nodejs.org/), clone the repository, then run `scripts/Start-BackLogd.bat` (Windows), `scripts/start-backlogd.sh` (Mac and Linux), or `npm ci` once and `npm start`. It opens http://localhost:4173.

The library belongs to the address you open: the one at localhost and the one on the website are separate. Use a copy to move between them.

## Your data

Everything is stored in IndexedDB in your browser. **Settings → Save a copy** downloads a JSON file with your titles, progress, ratings and notes; **Restore a copy** brings it back, adding what is missing or replacing everything. Keys are never part of a copy.

To have the same library on several devices, and a backup of every day, follow the three steps in **Settings → Sync between devices**:

1. Create a private GitHub repository called `backlogd-data`.
2. Create a fine-grained key that can only open that repository, with **Contents** set to read and write.
3. Paste the key in BackLogd, then paste the same key on your other devices.

After that it syncs by itself whenever something changes or the app opens. Each title is merged on its own: changes to different titles on two devices are both kept, and for the same title the latest one wins. **Earlier versions** brings back the library as it was on a given day. The key stays in the browser and never goes into a copy or the repository.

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
