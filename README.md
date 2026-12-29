# MOS — Mosad Operating System

One place for a Chabad house's mission, every piece of work, who owns it, and the meetings that keep it on track.

- **Data** lives in two Google Sheets: the main Sheet, and a separate Sheet for the community database. Only the app writes to them.
- **Code** lives in this repository. The front-end is React; the server is one small API that runs on Cloudflare Pages Functions.
- **One copy per mosad.** Each mosad gets its own deployment of this repository and its own two Sheets. See [SETUP.md](SETUP.md).

No data and no secrets are kept in this repository.

## What is built

| Part | Status |
| --- | --- |
| Foundation: data layer, sign-in, setup, settings | Built |
| Dashboard, item window, key dates and quarters, Year | Built |
| People, departments and roles (list view) | Built |
| Weekly meeting, tasks, issues | Next |
| Quarterly meeting, annual summit, plans, dream board | Later |
| Community advancement: the community database, touches, levels, charts | Later |
| Visual structures (the flow chart of seats), performance metrics, hiring, Systems library | Later |

## Layout

```
server/     the API, free of any hosting framework
  schema.ts     every tab and column of the two Sheets
  sheets.ts     Google Sheets as the database
  store.ts      the same interface in memory, for tests and local work
  auth.ts       invite links, PINs, remembered phones
  calendar.ts   Hebrew dates and the four quarters
  api.ts        every route and rule
  seed.ts       the starter set loaded at setup
functions/  the Cloudflare Pages wrapper around the API
src/        the React front-end
tests/      server tests
scripts/    local development server and Sheet initialiser
```

## Working on it

```
npm install
npm run dev      # app on http://localhost:5173, data kept in memory; setup link is printed
npm test         # server tests
npm run build    # type-check and build the front-end into dist/
```

## Rules the server enforces

- An item's owner is whoever holds its role. Handing over a role hands over its items.
- Giving a single item to someone else either moves the whole role or splits it into a new role.
- Annual, monthly and one-time items carry one number per quarter. Weekly and daily projects carry none.
- A key date is a civil date or a Hebrew date that returns each year. It sets the item's live quarter; an annual item is planned the quarter before.
- Quarter 1 opens after Gimmel Tammuz, Quarter 2 after Tishrei, Quarter 3 after Yud Shevat, Quarter 4 after Pesach.
- Only directors change the dashboard, roles, departments, people and settings.
- Sign-in is a one-time link that expires in 7 days, then a personal PIN on a remembered phone. Five wrong PINs lock the person for 15 minutes.
