# Personal media tracker

A personal index of films, books, music and other media, drawn as a map of the persons who made them. Entries belong to scenes, genres or movements, which can sit inside each other, and connect to one another with notes.

Home shows what's in progress, what you've planned, what you finished lately and when you last backed up. In a wide window it has two columns. The app follows your computer's light or dark mode.

Tags are short words for anything a scene doesn't say, such as a mood or a reason. Filter by them, or save them as a view.

The Diary lists everything you've finished, day by day, with your rating and note for each time. Log something from there, or change any line.

Like an entry to say you enjoyed it, whatever its rating, and make a favorite of the few entries and persons that matter most. Favorites have a row on Home, in the order you choose. Both work as filters, so they can also be a view with its own map.

Activity, under Stats, is a history of what you did in the app and when: adding, planning, starting, finishing, rating, liking, connecting, sorting into scenes and lists, and deleting. It starts with the version that added it; for anything earlier it shows only when entries were added.

Up next holds what you haven't started yet, with anything planned first. Plan, start or finish things from there, or let it pick one for you.

Calendar shows a month of what you finished and what you've planned. Drag a plan to move it.

Everyone named in By has a page with their work, related people and your notes. Put a semicolon between several names.

On the map every person is a circle, larger with more entries and connections. Scenes are soft zones around their persons, and a scene within a scene is a zone within a zone. Someone in several scenes stands in the main one, with a dot for each other. Drag a scene by its name to move all of it. Click one to see everything by them. A thick line joins persons who made something together, a thin one any other connection, and clicking a line says what it is. A person with members is a group or band: it has a second ring, and its members are joined to it by a shape that narrows towards them. Add members or groups on anyone's panel or page. Entries that name no person aren't on the map, which says how many there are.

Every scene has a board: a grid of its entries with loose images, notes and links.

Pages: Home, Up next, Diary, Map, Library and Stats. Library holds Table, Scenes, Persons, Lists, Calendar and the tray. Stats holds an overview, Timeline and Activity. The filters work on every page but Home and Persons, including inside a scene or a list. Click a heading in the Table to sort by it. Add opens a window for new entries, and an entry opens beside the page or as a full page. Views are named sets of filters, each with its own map; My map, the default, leaves out what you haven't started. Paths show how any two persons lead to each other, through what they made together, connections and shared scenes. Also a diary with repeat viewings, filters, bulk editing, imports (Letterboxd, Goodreads, Rate Your Music, Spotify, Apple Music, pasted notes) and backup to zip, JSON, text or CSV.

## Use it

    npm install
    npm run build

Open `dist/personal-media-tracker-local.html` in a browser. It works offline.

Your entries are stored in that browser (IndexedDB), not in this folder or on GitHub. Keep using the same browser, and save a full backup from the app regularly.

## Develop

Edit files in `src/`, then run `npm run build`. Never edit `dist/`.

`npm test` builds and runs an end-to-end check. The first time, run `npx playwright install chromium`.

## Third-party parts

d3 (ISC), JSZip (MIT or GPLv3), Familjen Grotesk (SIL Open Font License).
