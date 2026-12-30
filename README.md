# Gym Log V5.1 — Automatic Exercise Search
This is the **complete V5.1 project**, with the exact already-built, self-contained V5 HTML, matching JavaScript/CSS source, bundled runtime assets, tests and licenses.

## Upload to GitHub Pages
1. Before updating, open the existing Gym Log on your usual device/browser and export a JSON backup.
2. Extract this ZIP. Upload the contents of the extracted folder (not the folder around it) to the root of the existing `gym-log` repository. Commit the changes.
3. GitHub Pages should publish from branch `main`, folder `/ (root)` as before. Once the deployment completes, open https://gkyk1991.github.io/gym-log/?v=5.1.
4. Confirm the footer reads **GYMLOG V5.1**. Your saved V1–V4.1 records should remain available at the same origin, in the same browser/profile, because the browser storage keys remain unchanged.

**No installation, build command, Firebase or database is required for GitHub Pages.** The root `index.html` contains the full app, styles and runtime. The other files are matching source/maintenance files. Do not upload personal workout JSON/CSV exports to the public repository.

## New in V5.1
Type your exercise in Log workout and the YouTube and TikTok links immediately use the exercise name, muscle group and equipment as search terms. Click one to open matching results in a separate tab. No search is automatically submitted while typing, and no workout weight, reps or records are sent. The Library Training resources search also offers both services. TikTok may require login in some regions or browsers.

For an existing V5 deployment, replacing only the root index.html is enough to update the live app. The remaining project files are updated maintenance source.

## Project contents
- `index.html`: complete production-ready standalone V5 page, used directly by GitHub Pages.
- `main.js`: equivalent bundled application JavaScript for reference/maintenance; already embedded in index.html.
- `style.css`: V5 CSS source; already embedded in index.html.
- `source/App.tsx`, `source/v4-ui.tsx`, `source/v5-ui.tsx`: editable application and UI source.
- `local-storage.js`, `backup-panel.js`, `workout-tools.js`, `v4-tools.js`: V5-compatible storage, backup, workout and library/analysis logic. The v4-tools/UI names identify modules also used by V4; these copies contain the updated V5 implementation.
- `assets/`: bundled React runtime and shared icon/runtime inputs used by the build.
- `tests/`: automated tests, including V5 machine setup, routines, progress, backups and migration.
- `licenses/`: third-party notices.
- `build.cjs`, `package.json`: optional source maintenance/rebuild tools.

## Use
Dashboard shows weekly goals, muscle coverage, calendar and resources. Log workout accepts manual equipment, exercise, training side, setup, sets, weight and reps. Library contains personal exercises, reusable blank-set routines, exercise guides and preferences. History supports reviewing, editing, repeating and saving workouts as routines, as well as JSON backup/import and CSV export. Progress compares recorded working sets at the same gym and equipment setup. Old unspecified setup values stay unspecified.

## Optional developer maintenance
Node.js 20 or newer is recommended. To run tests:
```sh
npm test
```
No third-party packages are needed for the automated logic tests. To edit/rebuild the standalone page, edit the source modules or style.css, then use:
```sh
npm install
npm run build
npm test
```
The build uses the pinned Playwright compiler package, not browser automation; installing browsers is unnecessary. It regenerates the two root deployment files, index.html and main.js. The generated HTML is the production page. Do not separately reference main.js or style.css in index.html, because those contents are already embedded.

## Storage and privacy
Workout history, personal exercises, routines, favourites, resource links and preferences stay in the current browser. JSON backups include saved workouts and those personal settings. Unsaved draft data is automatically retained locally, but is not included in JSON backups. Keep copies of JSON backups outside the public GitHub repository. CSV is for workout records; JSON is the preferred complete backup format. Imports merge existing records and skip duplicate IDs. Old CSV backups without IDs may have ambiguous identical sessions. When switching devices/browsers, use JSON export and import; automatic cloud synchronisation is not included. Reliable offline reload/install is not guaranteed. External exercise guides open only when selected and need internet access. Pulley ratios and load bases are recorded, not converted to effective force.

## Release verification
The V5.1 update adds contextual video searches without changing the storage keys or backup schema. Automated tests cover search URL encoding, contextual query generation, storage, backup and existing workout logic. Actual GitHub deployment and external video site availability are not verified by these tests.
