# MOS — Mosed Operating System

One place for a Chabad House's mission, every piece of work, who owns it, and the meetings that keep it on track.

- **Data** lives in two Google Sheets: the main Sheet, and a separate Sheet for the community database. Only the app writes to them.
- **Code** lives in this repository. The front-end is React; the server is one small API that runs on Cloudflare Pages Functions.
- **One copy per Mosed.** Each Mosed gets its own deployment of this repository and its own two Sheets. See [SETUP.md](SETUP.md).

No data and no secrets are kept in this repository.

## What is built

| Part | Status |
| --- | --- |
| Foundation: data layer, sign-in, setup, settings | Built |
| Dashboard, item window, key dates and quarters, Year | Built |
| Board of Definitions, with wording each Mosed can change | Built |
| People, positions, departments and roles (list view) | Built |
| Weekly meeting, tasks, routines, issues, debriefs | Built |
| Quarterly meeting, annual summit, three plans, dream board | Built |
| Community advancement: the community database, touches, levels, charts | Built |
| Visual structures, alignment, hiring, Systems library | Built |
| Workshop in two phases, Vision and Structure, with the leader's notes, the values list, seven games and an editor | Built |
| Connections: CRM, campaign system, outside task list, Google Calendar sync | Later |

## Layout

```
server/     the API, free of any hosting framework
  schema.ts     every tab and column of the two Sheets
  terms.ts      every term and its definition, shared with the front-end
  sheets.ts     Google Sheets as the database
  store.ts      the same interface in memory, for tests and local work
  auth.ts       invite links, PINs, remembered phones
  calendar.ts   Hebrew dates and the four quarters
  api.ts        every route and rule
  seed.ts       writes the starter set (starter.ts) into an empty Mosed
  work.ts       tasks, routines, meetings, issues, dreams, ratings, the annual lock
  community.ts  community advancement; directors only, apart from names and touches
  workshop.ts   the workshop; workshop-steps.ts holds the steps, prompts and leader's notes MOS comes with, values-list.ts the values to choose from
  starter.ts    what a typical Chabad House does, by department and role
functions/  the Cloudflare Pages wrapper around the API
src/        the React front-end; src/pages/workshop holds the two phases
tests/      server tests
scripts/    local development server and Sheet initialiser
```

## Language

MOS uses its own words, kept in `server/terms.ts`. Terms that belong to EOS stay out of the app.

## Working on it

```
npm install
npm run dev      # app on http://localhost:5173, data kept in memory; setup link is printed
npm test         # server tests
npm run build    # type-check and build the front-end into dist/
```

## Rules the server enforces

- An item's owner is whoever holds its role. Handing over a role hands over its items.
- A position holds roles for one person. Giving the position to someone else hands over all its roles; giving away one role takes it out of the position.
- Giving a single item to someone else either moves the whole role or splits it into a new role.
- Annual, monthly and one-time items carry one number per quarter. Weekly and daily projects carry none.
- A key date is a civil date or a Hebrew date that returns each year. It sets the item's live quarter; an annual item is planned the quarter before.
- Quarter 1 opens after Gimmel Tammuz, Quarter 2 after Tishrei, Quarter 3 after Yud Shevat, Quarter 4 after Pesach.
- Only directors change the dashboard, roles, departments, people and settings.
- Sign-in is a one-time link that expires in 7 days, then a personal PIN on a remembered phone. Five wrong PINs lock the person for 15 minutes.
