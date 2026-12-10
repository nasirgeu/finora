FINORA - install on your iPhone for free
=========================================

These files are a complete, offline-capable web app. You host them on a free
website once, then add Finora to your iPhone Home Screen. No Mac, no App Store,
no software to install.

STEP 1 - Put the files online (free, about 10 minutes)
------------------------------------------------------
Option A: GitHub Pages (recommended, stays online)
 1. Create a free account at https://github.com
 2. Tap "+" > "New repository". Name it: finora. Choose Public. Create.
 3. Tap "uploading an existing file" and upload ALL the files from this folder
    (index.html, sw.js, manifest.webmanifest, xlsx.mini.min.js and the 3 PNG icons).
    Then tap "Commit changes".
 4. Open Settings > Pages. Under "Branch" choose "main" and "/ (root)". Save.
 5. Wait 1-2 minutes. Your address will be:  https://YOUR-USERNAME.github.io/finora/

Option B: Netlify Drop
 1. Go to https://app.netlify.com/drop and sign up free.
 2. Drag this whole folder onto the page. You get an address like
    https://something.netlify.app  (rename it in Site settings if you like).

Only the app's code is online. Your financial data is NEVER uploaded - it stays
inside the app on your iPhone.

STEP 2 - Add to your iPhone
---------------------------
 1. Open the address in SAFARI on your iPhone (not Chrome).
 2. Tap Share (square with arrow) > "Add to Home Screen" > Add.
 3. Always open Finora from the Home Screen icon. It runs full-screen and works
    offline after the first launch.

STEP 3 - Start using it
-----------------------
 - It opens with demo data. To start with your own data:
   Profile > Settings > Delete all data.
 - Default PIN for the lock screen is 1234. Change it in Settings > Change PIN.
 - Back up regularly: Profile > Backup and restore > Export backup
   (use a password to encrypt it). Save the file to iCloud Drive or Files.
   If you ever delete the Home Screen icon, its data is deleted too - restore
   from your backup.

UPDATING LATER
--------------
Replace the files on GitHub/Netlify with a new version. The app picks up the
update the next time you open it with internet.

WHAT IS SIMULATED IN THE WEB VERSION
------------------------------------
Face ID (PIN works), notifications, mutual fund NAVs, stock prices, gold rate,
bank SMS reading, and PDF statement reading. These need the native iOS app.
Excel/CSV import and export, backups, all calculations and storage are real.
