# Gym Log — GitHub Pages, local storage edition

A device-only version of Gerald's Gym Log. No Firebase, no database server,
no API key and no login. This package is ready to host on GitHub Pages:
the React UI and icons are already bundled into static files. No build,
npm install, or paid backend is needed to publish or use the app.

## Publish on GitHub using the web interface

1. Extract the ZIP to a folder on your computer.
2. Open https://github.com/new and create a **new** repository named
   `gym-log`. Choose **Public** if you are on GitHub Free. Do not use your
   Abigale Baby Log repository.
3. In the new repository, use **Add file → Upload files** (or the
   "uploading an existing file" link for an empty repository).
4. Upload the **contents** of the extracted folder, preserving the folders.
   Ensure `index.html` is at the repository root, not inside another folder.
   Include the hidden `.nojekyll` and `.gitignore` files if visible;
   the page can also work without them, but they are recommended.
   Commit the upload to `main`.
5. Open **Settings → Pages**. Under Build and deployment, select
   **Deploy from a branch**, set the branch to **main**, select
   **/(root)**, and click **Save**.
6. After GitHub finishes deployment, open the URL shown in Pages settings.
   The usual address is `https://YOUR-GITHUB-USERNAME.github.io/gym-log/`.

Official instructions: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site

## Training upgrade (v3)

- Select a gym location (optional, with a custom option).
- Select equipment and muscle group and manually type the exercise or attachment.
- Enter weight, reps, sets and optionally RPE (1–10).
- The previous-matching-session shortcut uses the same gym, equipment, muscle,
  exercise name and side. It fills weight and repetitions, not a previous RPE.
- After logging a set, **Repeat last set** adds one more matching set without
  retyping weight or reps. Choose a fresh effort rating first if desired.
- The rest timer starts automatically after Add set / Repeat last set and
  defaults to 120 seconds. Select a different duration, restart or reset it.
  A visible countdown is provided, not a background notification.
- In Progress, filter by gym. All locations can be combined explicitly.
- Data & backup is now on Dashboard as well as History.

Gym location and effort are optional in old records. The new app keeps the
same local storage key and accepts original JSON and CSV backups, while its
new backups include location and RPE. Save/download a JSON backup before
upgrading and do not clear the browser's website data.

## Use on iPhone

Open the GitHub Pages address in Safari. You can use Safari's Share menu
and Add to Home Screen for a convenient shortcut. Use the same browser
and URL consistently; a home-screen web app may use a different storage
context on iOS, so check the history before switching. The app works
without an account, but an internet connection may be needed to load the page.

## Existing records

The original ChatGPT-hosted app remains unchanged and has its own database.
GitHub does not automatically copy that data. To move your saved history:

1. In the original Gym Log, open History and choose Export CSV.
2. In the GitHub version, open History → Data & backup → Import JSON / CSV.
3. Choose the CSV file, confirm the import, and review the result.
4. Download a JSON backup of the transferred records.

CSV exports lack a unique workout ID, so distinct sessions with identical
date, workout name, duration and notes may not always be distinguishable.
Review imported sessions. JSON is the preferred lossless format for future
backups. Imports merge into current history, skipping duplicate IDs or
identical workout content; they do not replace existing workouts.

## Your data and privacy

- GitHub serves the application code. The website itself is publicly
  accessible, but saved workout records exist only in local storage in the
  browser where you entered them. They are not uploaded by this application.
- Keep your actual JSON or CSV backups outside your public repository.
  Do not upload personal logs or notes to GitHub.
- Phone and computer histories are separate. There is no automatic sync.
- Clearing Safari website data, private browsing, storage eviction, a lost
  device, a different URL or profile can result in missing data.
- Export a JSON backup from History → Data & backup after gym sessions.
  Store it in Files/iCloud Drive or another private location.
- JSON backup contains **saved** workouts only, not an unsaved entry/draft.

## Files

- `index.html`: static entry page.
- `style.css`: the original responsive layout plus the backup section.
- `main.js` and `assets/`: bundled UI, React, React DOM and icons.
- `local-storage.js`: validated device-only persistence and import/export.
- `backup-panel.js`: backup controls.
- `workout-tools.js`: gym, previous performance, RPE and rest timer controls.
- `source/App.tsx`: editable reference of the UI for future rebuilds.
  It is not loaded by the live page; changes to it alone do not change the
  deployed app. The currently hosted files are the prebuilt JS modules.
- `tests/`: automated storage tests using test records only.
- `licenses/`: third-party notices.

Optional local test: with Node.js installed, run `npm test` (no dependencies
needed). For a local preview, use `python3 -m http.server 8000` in the extracted
directory, then visit http://localhost:8000. Avoid opening index.html directly
from the filesystem because browsers may block ES modules or local storage.

## Data model

A workout has a date, title, duration, notes and exercises. Every exercise
has user-entered equipment and exercise name, a preset or custom muscle
group, training side, and an array of individual sets. Each set stores
weight (kg), reps, and working/warm-up type. No test records are preloaded.
