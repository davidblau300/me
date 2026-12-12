# me

A private daily task list (Hebrew, RTL) installable as a phone app. All data stays on the device.

- Develop: `npm install && npm run dev`
- Deploy: `npm run deploy` — runs tests, builds, and publishes `dist/` to the `gh-pages` branch.
- Live: https://davidblau300.github.io/me/ — never rename the repo; saved tasks are tied to this address.

## Usage counter

When `COUNTER_ENDPOINT` in `src/stats/counter.ts` is set, the published app sends GoatCounter (cookie-free) a
`new-phone` event once per phone and an `open-installed` / `open-browser` event at most once a day. Only those
event names are sent — never tasks, names, timetables, photos or anything else typed into the app. The number of
`new-phone` events over "all time" in the GoatCounter dashboard is the number of phones that have opened `me`.
