# Personal media tracker

A private index of the films, books, music, art and other things you've finished, are in the middle of, or want to get to. It keeps a diary of what you finished and when, a list of what's next, and a map of the people who made it all and how they connect.

![Home, with what's in progress on the left and what's finished on the right](docs/images/home.png)

It's one web page that runs in your browser. There's no account and no server, and it works offline.

**New here? Read the [guide](docs/guide.md)**, which covers every page and how to do the common things.

## What it's for

- **Keep a diary.** Log what you finish with a date, a rating and a note, as many times as you finish it.
- **Decide what's next.** Collect what you want to get to and plan it for a day, a month or a year.
- **Follow who made what.** Everyone you name gets a page, and the map shows who worked together, who belongs to which group and how any two of them lead to each other. See scenes inside larger ones, or each as an island placed by what connects it.
- **Explore a scene.** Gather a movement, a place or a theme on a board with its entries, images, notes and links, and connect it to other scenes.
- **Hold on to thoughts and quotes.** Write down what's on your mind or a passage you liked, and say what it's about now or later. Type @ in a note to link to something.
- **Work on a question.** Gather entries, persons and connections in a project with notes and a to-do list, export it as a document, and pin what's on your mind to Home.
- **Bring your history along.** Import from Letterboxd, Goodreads, Rate Your Music, Spotify, Apple Music or pasted notes.
- **Look back.** See your year in Stats, or make ranked lists of favorites.

## Get started

You need [Node.js](https://nodejs.org) 20 or newer to build the page once. In this folder, run:

    npm install
    npm run build

Then open `dist/personal-media-tracker-local.html` in your browser and bookmark it. To look around first, choose **Look at an example map** on the welcome screen. Nothing you change in the example is saved.

To update later, get the new version of this folder and run both commands again. Your entries stay where they are.

## Keep your entries safe

Your entries are stored **only in the browser you use**, not in this folder or on GitHub. Clearing that browser's data erases them, and another browser or computer won't have them.

- Save a full backup regularly: open **Backup** from the “…” menu, then **Save full backup**. Home reminds you when it's been more than 30 days.
- Keep opening the same file in the same browser. Save a backup before you move or rename it, since a browser may treat it as a different page.
- To move to another browser or computer, restore the backup there.

## Good to know

- It's designed for a computer. It works on a phone, but isn't laid out for one yet.
- It's tested in Chromium, Firefox and WebKit, the engines behind Chrome, Firefox and Safari, but not in Safari itself.
- There's no sync between devices.

## Develop

Plain JavaScript with no framework. Edit files in `src/`, then run `npm run build`, which joins them into `dist/`. Never edit `dist/`, since each build replaces it.

`npm test` builds the app and runs every test. The first time, run `npx playwright install chromium`. To test in another browser, install `firefox` or `webkit` the same way and run `BROWSER=firefox npm test` or `BROWSER=webkit npm test`.

[CLAUDE.md](CLAUDE.md) explains how the code and data are organized and why things work as they do.

Never commit backups or exports. The usual file names, and the `exports/` folder, are ignored by git.

## Third-party parts

d3 (ISC), JSZip (MIT or GPLv3), Familjen Grotesk (SIL Open Font License).
