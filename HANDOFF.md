# Prompt for Claude Code

Unzip this project, open the folder in Claude Code, and paste the prompt below.

---

```
This folder is "Finora", my private personal-finance web app (installable PWA). It is already built and tested — do NOT change the app code.

Goal: publish it on GitHub Pages from my repository https://github.com/nasirgeu/finora so I can install it on my iPhone.

Steps:
1. Check that git and the GitHub CLI (gh) are available and that I'm logged in to GitHub as "nasirgeu" (gh auth status). If I'm not logged in, stop and tell me to run: gh auth login
2. In this folder: git init (if needed), set the default branch to main, add the remote origin https://github.com/nasirgeu/finora.git
3. Check whether the remote already has commits. If it does, pull first (git pull origin main --allow-unrelated-histories) and keep my files where they don't conflict; if there's a conflict, ask me before overwriting.
4. Commit everything in this folder EXCEPT the build/ folder (see .gitignore) with the message "Publish Finora PWA", and push to main. Make sure these files end up at the repository root: index.html, sw.js, manifest.webmanifest, xlsx.mini.min.js, icon-192.png, icon-512.png, apple-touch-icon.png, .nojekyll, README.md, src/, scripts/.
5. Enable GitHub Pages from branch main, folder / (root):
   gh api -X POST repos/nasirgeu/finora/pages -f "source[branch]=main" -f "source[path]=/"
   (If Pages already exists, use -X PUT with the same fields instead.)
6. Wait for the Pages build to finish (poll: gh api repos/nasirgeu/finora/pages/builds/latest --jq .status until it is "built" or "errored"), then check that https://nasirgeu.github.io/finora/ returns HTTP 200 and that https://nasirgeu.github.io/finora/manifest.webmanifest and /sw.js also load.
7. Report the live URL and remind me: open it in Safari on my iPhone → Share → Add to Home Screen.

Notes:
- The repository must be public for free GitHub Pages. It only contains app code; my financial data is stored on my phone and is never in the repo.
- Don't add any analytics, tracking or third-party services.
- To rebuild after editing src/, run: bash scripts/build.sh  (then commit index.html and sw.js).
```

---

## If Claude Code isn't available
Upload the files at the top of this folder through github.com → your repository → "Add file → Upload files", commit, then go to **Settings → Pages**, set Branch to **main** and the folder to **/ (root)**, and click **Save**.
