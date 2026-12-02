# 🏐 Volleyball Lineup Lab

A free, no-login website for volleyball coaches that helps you:

1. **Track player stats.** Enter season totals, import a CSV (from MaxPreps, Hudl or a spreadsheet), or tap stats live during a match.
2. **Rate every player.** Each player gets a 0–100 score for serving, passing, attacking, setting, blocking and defense. The scores mix real stats with your 1–10 coach ratings.
3. **Build the best lineup.** Pick a 5-1, 6-2 or 4-2 system and the optimizer finds the best assignment of players to positions. You can lock players to positions or override any spot.
4. **Plan rotations.** See all 6 rotations on a court diagram:
   - **We Serve:** where everyone starts and where they switch to after the serve
   - **Serve Receive:** a legal, overlap-checked formation with 3 passers and the setter hidden
   - **Defense:** where to go when their outside, middle or right side attacks, in a perimeter or rotational defense
   - Drag players to fine-tune. The overlap checker flags illegal positions, and you can print all 6 rotations on one page.

Everything runs in the browser. Data is saved in the browser's localStorage, and the **Backup** button exports a file you can share with other coaches.

---

## Put it on GitHub Pages

### Option A: upload in the browser
1. Create a new repository on GitHub (for example `volleyball-lineup-lab`).
2. Click **Add file → Upload files** and drag in **everything in this folder**: `index.html`, `.nojekyll`, `README.md`, and the `css/` and `js/` folders. Keep the folder structure.
3. Click **Commit changes**.
4. Go to **Settings → Pages**. Under *Build and deployment*, set **Source** to *Deploy from a branch*, choose the `main` branch and the `/ (root)` folder, then click **Save**.
5. After a minute your site is live at `https://<your-username>.github.io/volleyball-lineup-lab/`.

### Option B: git command line
```bash
cd volleyball-lineup-lab
git init
git add .
git commit -m "Volleyball Lineup Lab"
git branch -M main
git remote add origin https://github.com/<your-username>/volleyball-lineup-lab.git
git push -u origin main
```
Then turn on Pages as in step 4 above.

> You can also just double-click `index.html` to use it on your computer. No server is needed.

---

## CSV import format

Click **CSV template** on the Roster tab to download a template. The importer also recognizes common column names from stat exports:

| Column | Also accepts |
|---|---|
| `name` | player, athlete |
| `number` | no, jersey, # |
| `height` | ht (`5'10`, `70`, or `178cm`) |
| `positions` | position, pos (`OH/OPP`; `RS` → OPP, `MH` → MB) |
| `sets_played` | sp, sets |
| `kills`, `attack_errors`, `attack_attempts` | k, e, ta |
| `assists` | a, ast |
| `aces`, `serve_errors`, `serve_attempts` | sa, se, sva |
| `reception_attempts`, `pass_avg`, `reception_errors` | ra, pass_rating, re |
| `digs`, `block_solos`, `block_assists` | d, bs, ba |
| `rate_serve` … `rate_dig` | your 1–10 coach ratings |

If a player with the same name already exists, the import updates them instead of adding a duplicate.

---

## How the scoring works

- **Skill score:** `stats share × stat score + (1 − stats share) × coach rating × 10`. The stats share is `attempts ÷ (attempts + k)`, so stats count for more as a player gets more attempts.
- **Stat ranges:** each stat is compared with a typical range for your level (youth, high school/club, or college). You can change the ranges on the Lineup tab under *Scoring settings*.
- **Position fit:** a weighted mix of skills. For example, a middle blocker is 35% blocking, 27% attacking, 25% height, 8% serving and 5% defense. The full table is in the Coaching Guide tab.
- **Optimizer:** the Hungarian algorithm finds the player-to-position assignment with the highest total fit.
- **Rotation order:** the optimizer checks every outside, middle and setter swap and picks the order whose weakest rotation is strongest.

## Files
```
index.html        page layout + coaching guide
css/styles.css    styles (including print layout)
js/data.js        data model, stat ranges, position weights, demo team
js/scoring.js     skill ratings & position fit
js/optimizer.js   systems (5-1 / 6-2 / 4-2) + Hungarian lineup optimizer
js/rotations.js   rotations, overlap rules, serve receive, base & defense positions
js/court.js       SVG court drawing
js/app.js         user interface
```
