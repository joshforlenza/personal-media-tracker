# Personal media tracker: notes for Claude Code

Single-page app, plain JavaScript, no framework. Read README.md for what it's for and docs/guide.md for how everything works. It was designed and built in a Claude chat; this file carries over the decisions.

## Commands
- `npm run build` joins `src/` into `dist/`
- `npm test` builds, then runs `tests/smoke.mjs`, `tests/paths.mjs`, `tests/letterboxd.mjs`, `tests/home.mjs`, `tests/views.mjs`, `tests/boards.mjs`, `tests/look.mjs`, `tests/tags.mjs`, `tests/genres.mjs`, `tests/month.mjs`, `tests/people.mjs`, `tests/saving.mjs`, `tests/keyboard.mjs`, `tests/frame.mjs`, `tests/map.mjs`, `tests/zones.mjs`, `tests/islands.mjs`, `tests/scenelinks.mjs`, `tests/groups.mjs`, `tests/diary.mjs`, `tests/next.mjs`, `tests/library.mjs`, `tests/likes.mjs`, `tests/activity.mjs`, `tests/projects.mjs`, `tests/notes.mjs`, `tests/mentions.mjs`, `tests/export.mjs`, `tests/together.mjs`, `tests/persons.mjs`, `tests/rules.mjs` and `tests/speed.mjs` (needs `npx playwright install chromium` once). `BROWSER=firefox npm test` and `BROWSER=webkit npm test` run them in Firefox and in Safari's engine, once those are installed the same way

## Layout
- `src/index.html`: markup with `<!-- build:x -->` slots
- `src/styles.css`: colour tokens on `:root`, with dark values in two places (media query and `[data-theme="dark"]`); keep them in step
- `src/js/NN-*.js`: joined in filename order into ONE classic script sharing one scope. They are not modules: no import/export, and order matters for top-level code. `99-start.js` calls `boot()` and stays last

## Data
`S` holds eleven Maps, saved one document per key through `put(collection, id, data)` and `drop(collection, id)`:
- `entries`: title, creator, year, medium, status (want, progress, done), rating, url, notes, scenes[], genres[words], tags[words], files[{id,name,type}], log[{date,rating,note}], finished, planned, source, liked, fav, createdAt
- `scenes`: name, color (0-11, `COLORS`, each `--s…` in `styles.css`), notes, parent (scene id), clips[{id,kind (file, note, link),file{id,name,type},text,url,createdAt}], order[block keys: `e:`, `s:`, `p:` or `c:` and an id]
- `links`: a, b, note, and for a membership `group` (the id of the group's record, one of the two). Key is `pair(a, b)`. a and b are ids of entries or of records in `people`, or both are ids of scenes
- `lists`: name, notes, ranked, look, items[{id,note}]
- `views`: name, mediums[], filters{group: []}, q. Conditions match as in the Filters panel
- `people`: name, notes, scenes[], fav, added (made by you, so kept without entries), createdAt. Only for people with something of their own; everyone else comes from `creator`
- `tray`: chunks of imported items waiting to be placed, `{items: []}`
- `activity`: the history, one document a day, `{items: [lines]}`. A line about over 200 things has its own, `<day>.<id>`. `start` exists once the history was cleared
- `projects`: name, aim, state (active, paused, done), sections[{id,name,items[{ref,note}]}], todo[{id,text,done,note}], no[refs] (suggestions turned down), createdAt, touched
- `pins`: ref, note, at. Key is `pinId(ref)`
- `jots`: thoughts and quotes, called Notes in the app. A thought: text, about[refs], at. A quote: text, from (entry id), where, say, at. Only a quote has `from`

Rules that are easy to break:
- `finished` is derived: the latest valid date in `log`. Change dates through `withLog` or `addDate`, read them through `logOf` (older entries have only `finished`)
- Dates may be `2026`, `2026-12` or `2026-12-28`
- `scenesOf(e)` is direct scenes; `allScenes(e)` includes the larger scenes around them. Filters, stats and map regions use `allScenes`
- A finished date counts only if `pastDate` says so: one still to come is treated like one that can't be read. Read the ones that count through `dates`
- `planned` is one date in the same formats. Starting or finishing something clears it: change a status through `withStatus`. A first finished date makes something Finished (`dated1`). Read it through `planOf`, which ignores dates that can't be read
- Text fields edit `S` directly and call `later()`; everything else calls `put()` then `refresh()`
- New fields must survive backup and restore (`asData`, `restore`), and old backups must still load
- Imported and user text is inserted with `h()` or textContent, never innerHTML
- Genres and tags are plain words with no record of their own, and share their code (`WORDS`, `23-genres-and-tags.js`), which takes the entry's field: `genres` or `tags`. Read them through `genresOf` and `tagsOf`, add and remove with `withWords`, and compare by `tagKey` (ignores capitals and spacing). Filters (`genre`, `tag`) and views hold keys, and `changeWord` updates views when one is renamed
- Scenes saved before December 2026 may still have a `kind`. Nothing reads it
- `sifts` is the filters without the search, and `passes` both. On the overviews of Scenes and Lists (`onIndex`) the search looks through names, so entries are matched with `sifts`. These pages set the bar's count themselves with `sayCount`, and `sayHidden` tells when something just added is filtered out
- `liked` and `fav` (`34-likes.js`) are left off when not set. `fav`, on an entry or a person's record, is a number: their place among the favorites on Home. Change them with `setLove` and `setFavPerson`, read a person's through `favPerson`. The filter group `love` counts everything by a favorite person as a favorite (`loveKeys`), while the signs beside a title show only what the entry itself has
- Activity (`35-activity.js`) is noted by `put` and `drop` themselves: `track` compares what was there with what's saved, so a new action needs nothing more. Everything until the end of the current task is one batch. A message's Undo takes the batch back, if the message is made in the same task as the change. Undoing a change on the same day takes its line away rather than adding one. Use `hush()` before changes that aren't something the user did, such as a rename touching many entries, and `did()` for what `track` can't see. Where typing changes an entry's dates in `S` directly, call `typing1(id)` first. Never save lines that come from `allLines`: those before the first noted one are worked out from `createdAt`
- Up next (`33-up-next.js`) holds `isNext`: not started, or with a plan. It ignores the open view, as do Scenes and Lists (`ownSet`): there use `hereFn` and `shownNow` (`14-filters.js`) in place of `inView` and `hit`. Start clears the plan, as finishing does
- The Diary (`32-diary-page.js`) draws `diaryItems`, one line per dated time, a year at a time (`diAt`). Rows are made in blocks as they come near the screen. `openLog()` logs something, `openLog(id)` another time, `openLog(id, i)` edits the one at `i` in its log. `editTime` looks that time up again before saving, since another tab may have moved it
- `tby` is Timeline's choice: `release` or `finished`. Calendar (the view `cal`, in `24-month.js`) is a page of its own: `monthView` draws it from `monthItems`, which reads `dates` and `planOf`; a day its month doesn't have (31 February) counts for the month
- `creator` holds one name, or several with semicolons between. Read it through `peopleOf`, and compare people by `personKey` (ignores capitals, accents and spacing). Views store names, not keys, and are compared through `peopleWanted`. `changePerson` renames, merges and splits, and updates views and notes
- A person's panel and page also show the scenes and projects of their entries (`viaScenes`, `viaProjects`), lighter and with a count. They are worked out, never saved to the person: `scenes` on their record holds only the ones chosen by hand
- Projects and pins point at things with a ref (`37-pins-and-refs.js`): `e:`, `p:`, `s:`, `c:`, `j:` or `n:` and the id of an entry, a person's record, a scene, a connection, a project or a thought or quote. Here `p:` takes the id of the RECORD, not the key. Read one through `refThing`, which gives null when it's gone; those are skipped, never cleaned up, so undoing a deletion brings them back. `whoRef(k)` makes a person's record, `whoHas(k)` doesn't. A person with no entries still counts while something refers to their record (`usedRefs`), so a new thing that holds refs must be added there. Merging persons moves refs with `swapRefs`, restoring with `refNow`
- Thoughts and quotes are in `39-thoughts-and-quotes.js`. Read what's about something through `jotsOf(ref)` and what one is about through `jotAbout`, save with `saveJot`, and redraw with `pinsMoved`. Deleting an entry must call `dropQuotes`. A project's Notes are thoughts about it; `moveThoughts`, run by `refresh`, moves the ones first kept inside projects (also from old backups)
- Mentions (`40-mentions.js`): notes stay plain text, and what holds one (an entry, a line of its `log`, a person's record, a scene, a jot, a to-do) has `ment`: `[{f: field, t: the name as written, r: ref, i: place}]`, left off when empty. `i` is a hint: read them through `mentAt` or `mentText`, never by `i`. Change them with `withMent`. A text field gets them by being wrapped in `mentions(el, …)`, after its own `oninput` is set. Anything that rebuilds one of those records field by field must keep `ment` (`mentKept`), as `withLog`, `cleanJot` and `cleanProj` do
- What mentions something comes from `mentIndex()` and shows through `mentList`. `swapRefs` moves mentions too (`swapMents`), and undoing a merge puts them back before anything else
- Project export (`41-project-export.js`): `projDoc` gathers, `asPage` and `asMarkdown` write. The page is built from elements, never strings, and links only to http(s)
- Change a project (`38-projects.js`) through `setProj`, which also sets `touched`. A thing is in a project once (`toProject`). A project is also a view, with the lens `j.` and its id (`projLens`, `projSet`; a person brings their entries, a quote its entry), so code that checks `S.views.has(lens)` has to think of it too
- On the map, in paths and in Focus a person's id is `p:` and their key (`personKey`), while `links` hold the id of their record. Read connections through `ends()` or `endLinks(id)`, never `S.links` directly, and anything that may be a person through `thing`, `exists` and `openThing`. `recFor` makes the record when one is needed. A new name means a new id: `rekey` changes what refers to it
- Connections between scenes (`36-scene-connections.js`) are in `links` too, but `ends()` leaves them out. Read them through `sceneTies()` and `tiesFrom(scene)`, which skip one between a scene and a scene around it. On the map they're `#sties`, drawn from zone to zone, so both scenes need a person standing in them
- The map shows only persons. `nodes` are the persons with an entry in the open view or something of their own (added, in a scene, connected); `own` holds their entries in the view and `all` every one. Entries are never points: find an entry's makers with `makersOf`
- A group is a person with members, and nothing marks it otherwise. Read memberships through `bandsOf(id)` (`in` and `of`) and `groupEnd(x)`, make them with `join(member, group)`, and leave them out where ordinary connections are listed. Two persons have one connection, so joining turns an existing one into a membership. Merging and restoring must follow `group` as they do `a` and `b`
- A member without a scene of their own stands in their group's (`home` is borrowed in `graph`, not saved). `toGroups` puts members beside their group before a fresh arrangement settles
- `edges` are ties between two persons, from `tiesOf`: `works` they made together and `links` between them or their entries. They are worked out, never saved. A tie's id is `tieId(a, b)`, and `tieOf(id)` reads one from the whole index. More than 12 names on one entry are tied only to the first
- `hubs` are the scenes persons belong to. Each with persons of its own or inside it has a zone and a name on its edge, and no position of its own
- A person stands in `home`, their main scene: the first one given to them, otherwise the one most of their entries are in. `up` is that scene and those around it, and `also` the others, shown as dots (up to three)
- Zones are in `30-zones.js`. `drawZones` works them out from `up`, never from `in`, so they don't overlap; `toZone` keeps persons of different scenes far enough apart, and `rejoin` mends split ones after a fresh arrangement. An inner zone is always inside the outer one because `pad` grows outwards: keep that if you change the field
- Islands (`42-islands.js`) is the map's other layout: `isles` says it's open (localStorage `islands`), and its layouts are kept under the view's id and a `~`. Get the key from `layKey`, never use `lens` for it, and handle both when a view goes. There every scene is an island and `up` holds only the scene someone stands on, so on the map read `up`, not `lineage(home)`
- `toIsles` decides who stands between islands: `shores` are the scenes their bands lead to, and `home` is `''` for them, or a scene that would have nobody otherwise. `main` is always their main scene and gives the colour. Someone stands between only when put in both scenes by hand, or with at least half as many entries in the second. Letting in more made larger maps unreadable
- `spreadIsles` tries several arrangements of the islands and keeps the one with the fewest crossing lines. With over 300 persons in the water the islands go first and the persons after. The forces push less there, or an island of two falls apart
- When someone opens, other scenes move aside as a whole (`fan.moved`), so their zones keep their shape
- `radius` turns a person's entries and connected persons into the size of their circle
- Opening a person sets `fan`, their entries around them, and others make room. That changes only `px`, `py` (where things are drawn), never `x`, `y` (where they are). Save, drag and arrange with `x`, `y`; draw with `px`, `py`
- `lens` is the open view: `mine` (My map, the default: anything `known`, so started, or finished before and wanted again), `want`, `all`, or an id in `views`. Change it with `setLens`. `inView` is the view, `passes` is the filters on top, `hit` is both
- `nodes` holds only who the open view shows, plus whoever a path or Focus needs. Never treat it as everyone
- The map works only while it's open. `graph()` on another page just sets `behind`, and `openMap` catches up, so `nodes` is out of date elsewhere: call `setView('map')` before reading it
- `pos` is the open view's layout, from `layouts`, keyed by person. They are saved by `keepLayout`: next to the entries, as `layouts/<view>` documents, or in localStorage in the Claude-hosted copy. Everything is `all` there and the `layout` field in backups. The key `#` marks a layout with room for zones; one without it is ignored (`layoutOf`)
- New maps start from `spread`. Above `BIG` persons that is the whole arrangement and nothing moves by itself
- Long tables (over 400 rows, `bigTable`) and crowded timelines (over 1,500 points) draw only what's near the screen, so don't look for a row or point in the page: use the data
- Show stored files with `withFile`, which reads them when needed. `hasFile` says whether one exists
- Work done once per refresh and remembered (`textMemo`, `inScene`, `tagCache`, `peopleCache`) is emptied by `relink()`. Avoid loops over all entries inside a loop over entries or scenes
- Stored files belong to entries (`files`) or to scenes (`clips`). Anything that saves, restores or deletes files must handle both
- An entry's cover is its first image (`coverOf`); choosing a cover moves it to the front
- `route` (the open path) is worked out by `findPath` on each `refresh()` and never saved. It runs from person to person; an entry stands for whoever made it. Fewest looser (shared scene) steps first, then fewest steps, then smaller scenes, then more notes. Crossing to a connected scene counts as two looser steps more; such a step has `over` and `ties`
- A connection's note may read only one way and the app doesn't record which, so show it between the two titles without an arrow
- The map is drawn in `28-map-drawing.js`, and what opens on it in `29-opening-a-person.js`: `draw()` when points move, `mark()` when what stands out changes, `paint()` when the view of it moves. Setting `dirty` makes `paint` place the scene names again (`placeNames`); persons' names are placed on every paint (`placePersons`)
- With more than 1,200 persons on screen the map is an overview (`overview`): only the main ones are elements in the page, the rest are drawn together in `#dots`, and `dotAt` finds one under the pointer. Look things up in `nodes`, not in the page
- Points with `hx`, `hy` are held near that place, so a change doesn't move the rest. Only `tidy()` rearranges a view, and it can be undone
- A save that fails goes to `lost`, which is tried again and must be treated like `queue`: never overwrite those keys from storage
- Files are stored as Blobs, or as `{bytes, type}` where the browser refuses (Safari's private windows). Read them only through `getBlob` and `withFile`
- Every save comes back as a redraw a moment later (`echo` in `boot`). It waits while the mouse is down (`pressing`), or a click would be lost with the button it was on. Windows close on a click behind them through `closesOutside`, for the same reason
- Focus is kept by `26-focus.js`, which watches for the focused element going away. New pages need adding to `BOXES`, and to `pageOf` if they show different things
- `setView` also shows the Library row and remembers its last page (`LIB`, `libLast`, saved in localStorage as `library`)
- The full entry page is the panel with the class `full` and `wide` set, not a page of its own. `coverRest` puts what's behind it out of reach
- Empty parts of an entry wait as “+” buttons (`part`, `bits`) until opened. A new part needs a `data-bit`
- A keydown handler that redraws must call `preventDefault`, or Enter presses whatever gets focus next
- `node.ring`, `fill` and `out` are drawn only by `glyph()`

## Storage
`openLocal()` keeps documents and files in IndexedDB (`media-index`, version 1). It has the same shape as the store used by the Claude-hosted copy, chosen in `boot()` when `window.claude.use` exists. A future server version should be a third implementation of that same shape.

## Old name
The app was first called Media index. These still say `media-index` on purpose: the IndexedDB name, the BroadcastChannel, `app` in backups, and the file names inside a backup zip. Changing them would hide saved entries or make older backups unreadable.

## Product decisions
- Local-first, one person, no account. Hosting with sync is wanted later
- No AI features: they were built and removed on purpose so the app stands alone
- My map leaves out things not yet started. Anything added that the open view leaves out must say so (`sayLeftOut`, `leftOutText`)
- A scene says where something belongs (colour, board, place on the map); a genre says what sort of thing an entry is, and a tag says anything else. Neither has any of those. Genres were scenes until December 2026; they are a flat list on the entry, never on a person
- A view that filters by a deleted genre or tag turns empty, like one whose scene is gone
- What's ahead and what's behind are kept apart: Up next has what isn't started, the Diary what's finished, and Home only the coming week. Unstarted things look different everywhere: `art` draws them hollow, boards outline them, and an image gets a label (`wantTag`). Pass `art(e, true)` where a line stands for a finished time
- The Diary covers every medium. Separate review pages were left out: a time's note holds a review of any length. Its Calendar button opens Calendar
- An entry's rating follows the latest time that was rated (`rateAfter`), but one given by hand stays when a later time has none
- A like says you enjoyed an entry, whatever its rating; a favorite is one of a few, and can be an entry or a person. Persons aren't liked, and being a favorite doesn't put someone on a map by itself
- A project is built around a question: a list keeps things in order, a scene says where things belong, a project holds the thinking about them. Its line on why something matters stays in it, while its Notes are thoughts and show on every page they're about. “To-do” holds questions and tasks alike. Suggestions always say why and are never added by themselves
- Four kinds of note on purpose: an entry's Notes (your overall view), a Diary note (one time), a thought (dated, about anything) and a quote (someone else's words). Deleting an entry deletes its quotes and keeps thoughts about it
- A mention is a passing reference, not a connection: it stays off the map, paths and suggestions until **Connect** is pressed. The one-line fields (connections, pins, why something matters in a project) don't take mentions
- A project export leaves out entries' and scenes' own notes, since it may be shared
- A pin is something on your mind now, on top of Home until unpinned. Pins, thoughts and quotes aren't noted in Activity, and of projects only making and deleting them is
- The Diary is when you watched or read something; Activity is what you did in the app. Typing in notes, renaming, genres, tags, files and clippings aren't noted. Activity ignores the open view, and filters hide lines that aren't about an entry
- The month view shows plans on My map even though they aren't started (`planShown`). Only plans can be dragged, and only to today or later
- Names are never split on commas or “&”, which would break names such as Earth, Wind & Fire. The person page splits one on request
- Clippings on a scene board are not entries, so they stay off the map, paths, table and stats until turned into one. Boards show everything in the scene, whatever the view. Filters do apply to boards and lists: clippings, which have nothing to filter by, are hidden and counted, and nothing can be reordered while part of it is hidden
- Imports go to the tray, never straight into the index. “Add everything” adds them all at once
- The Table sorts by its headings (`COLS`, `tsort`, kept in localStorage as `table`)
- The medium filters are Art, Music, Film, Book and Other (`MFILTERS`). Series, games and articles are still mediums; Other finds them. Match with `inMedia`
- The app says Persons, not People
- The map shows only persons, decided in December 2026 after two versions that mixed them with entries felt clunky. The user thinks of things by who made them and how those persons relate. Don't put entries back on it as points
- The map has two layouts, Areas and Islands (December 2026, after Glissant's archipelago): Areas shows how scenes belong inside each other, Islands puts relations before fields. The scenes are the same in both
- Bands and groups are persons, not a separate kind. A group's entries are shown with its members (`bandWork`) but never count as theirs. The map draws a membership as a tapering shape (`bondPath`), wide at the group, so it isn't mistaken for a connection
- An entry with several persons ties them together. `whoChips` adds and removes them one at a time
- Entries without a person aren't on the map. It says how many (`#noneBtn`), and adding one says so
- Deleting a person takes their name off their entries, which stay
- Shapes show medium, fill level shows status, colour shows scene. On the map a circle's colour is the person's main scene. Zones never overlap to share someone: dots say where else they belong, and on Islands bands do. On the full page, an entry without an image shows its shape on a wash of its scenes' colours (`coverBox`)
- The app opens on Home, the one place to add, find and plan things. Its search covers entries and the tray and ignores filters
- Seven main pages: Home, Up next, Diary, Projects, Map, Library, Stats. Library holds Table, Scenes, Persons, Lists, Notes, Calendar and the tray. Stats holds an overview, Timeline and Activity (`STAT`). Import and Backup are under “…”, and Backup also on Home and the welcome screen
- An entry reads as a page and is edited in place, beside the map or filling the window
- Adding happens in a window opened from Add, and goes to the open board, scene, list or person
- The design is for the web. Phones are set aside for now: keep them working, but don't hold the web design back for them
- Destructive actions offer undo; replacing everything from a backup and Delete everything (`startOver`, which restores an empty backup) ask twice
- The look is soft: pages on `--ground`, cards on `--surface`, few outlines. Round with `--r`, `--r2`, `--r3` or `--pill`, raise with `--lift`, and fill fields and quiet buttons with `--well`, which flips on cards. The colours were kept on purpose
- The dark theme is near-black with brighter scene colours (December 2026), and light mode kept its look. What differs beyond colour is in tokens too: `--tab` and `--tabink` for the open page's tab, `--zone` and `--disc` for how strongly the map is coloured
- Home has two columns where it's wide enough (`.hduo`, a container query, so an open panel counts): what to do on the left, what you've done on the right. With nothing done yet it stays one column. `evenHome` measures the columns and moves the last sections of the right one below both (`.hwide`) when that leaves less empty space; `homeLow` is how many. Call it after changing a section's height without redrawing Home
- Interface text is plain and short, sentence case

## Known gaps
- Letterboxd was checked against a real export of about 4,500 films (December 2026). The other importers were tested only with made-up files in each service's format
- Letterboxd exports have no directors, so those films are on no one's page and not on the map until By is filled in
- Letterboxd lists and tags are skipped without saying so. Likes come along, also for films already here when an export is imported again; that was tested only with a made-up file
- Tested in Chromium, Firefox and WebKit (Safari's engine), but not in Safari itself, on a real phone, or with a screen reader
- Tried with 30,000 made-up entries, 13,000 persons and 300 scenes: every page stays quick (`tests/speed.mjs`). The map opens in under half a second and takes under 0.2 seconds per change; Islands takes about 1.2 seconds the first time
- Dragging a scene across another on the map can split the one underneath, in both layouts. Tidy map mends it
- On Islands, a few hundred persons in many shared scenes make a crowded middle
- A scene's **Persons in this scene** lists only those put there by hand, though a person shows the scenes of their entries: a large scene could list hundreds

## Next ideas
New features are set aside while the app is in use (since 29 December 2026). Ask before picking one up.

1. Wander, designed and agreed but not built: “Wander from here” on a person or entry, and from anywhere on the map. A panel offers up to five ways on, each with its reason (a connection's note, work made together, a group, a mention, a shared scene, project, list or genre). Recorded relations come before looser ones, one leads to another field when there is one, and nobody on the trail is offered again. The trail is drawn on the map. A loose step can be made a connection, and the trail kept as a project
2. Research, later: the project's map in its export, exporting a list or scene, text from photos of pages
3. Paths, later: saved paths, alternative routes, editing notes from the path panel
4. Connection types, relations among three or more, public pages for a scene or list
5. Once hosted, with sync: covers and details from TMDB, Open Library, MusicBrainz; quick capture from browser or phone

## The guide
`docs/guide.md` explains the app to the person using it. Update it in the same change whenever a button, page or rule it describes changes. Its pictures, in `docs/images`, show the built-in example in a 1440 by 860 window, never real entries.

## Privacy
Never commit backups, exports or anything from the user's index.
