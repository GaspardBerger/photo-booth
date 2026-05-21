# Birthday Photo Booth

A polished, kiosk-style photo booth web app for iPad. Guests tap a button, smile through a countdown, then either delete, browse other photos, or scan a QR code to grab the photo on their own phone.

- **Hosting** — GitHub Pages (free, HTTPS, no server needed)
- **Photo storage** — Cloudinary unsigned upload (free, ~25GB)
- **Local persistence** — IndexedDB on the iPad
- **Sharing** — QR code → branded landing page → "Save to Photos"
- **Aesthetic** — dark charcoal + warm gold, festive but elegant

---

## Setup overview

You'll do three one-time setups (~15 minutes total), then plug in the iPad on party day.

1. **Cloudinary** — make an account, get your cloud name + upload preset
2. **GitHub Pages** — drop the files into a public repo, enable Pages
3. **iPad kiosk mode** — Add to Home Screen + Guided Access

---

## Part 1 — Cloudinary (one time, ~5 min)

1. Go to **https://cloudinary.com** and sign up for the free tier.
2. From the **Dashboard**, copy your **Cloud name** — it looks like `dxyz123abc`.
3. Top right → **Settings** (gear icon) → **Upload** tab → scroll to **Upload presets** → **Add upload preset**.
4. Set:
   - **Upload preset name:** `photo_booth`
   - **Signing Mode:** **Unsigned** ← important
   - Leave the rest as default.
   - Click **Save**.
5. Open `config.js` in any plain-text editor (TextEdit on Mac works — just don't let it convert to Rich Text: **Format → Make Plain Text**). Replace the placeholder:
   ```js
   window.CONFIG = {
     cloudinaryCloud: 'dxyz123abc',         // ← your cloud name
     cloudinaryPreset: 'photo_booth',
     appTitle: 'Birthday Photo Booth',      // ← rename if you like
     soundsEnabled: true
   };
   ```
6. Save the file.

---

## Part 2 — GitHub Pages (one time, ~5 min)

1. Go to **https://github.com** and sign up if you don't already have an account.
2. Click the **+** top right → **New repository**.
   - Name: `photo-booth` (or anything you like)
   - Visibility: **Public** (Pages requires public on the free tier)
   - Click **Create repository**.
3. On the new repo page, click **uploading an existing file**.
4. **Important:** open the `Photo Booth` folder in Finder, then select the *items inside it* — the five `.html` files, `styles.css`, `app.js`, `config.js`, `README.md`, and the `assets/` folder.
   - ✅ Do drag the **contents** (the files themselves).
   - ❌ Do **not** drag the `Photo Booth` folder. If you drag the folder, GitHub will create a `Photo Booth/` subfolder in your repo and your Pages URL will return 404.
   - Quick verification after upload: at the top of your repo on github.com you should see `index.html` listed directly — not a folder you have to click into.
5. Scroll down → **Commit changes**.
6. Click **Settings** (top of repo) → **Pages** (left sidebar).
7. Under **Build and deployment** → **Source**, select **Deploy from a branch**.
8. Branch: **`main`** / Folder: **`/ (root)`** → **Save**.
9. Wait ~1 minute. Refresh — at the top of the Pages settings you'll see something like:
   > Your site is live at `https://YOUR-USERNAME.github.io/photo-booth/`
10. Copy that URL.

### Test it before the party

1. Open that URL on your iPad in Safari.
2. Tap **Take a Picture** → Safari should ask for camera permission → **Allow**.
3. Take a test photo. Tap **Share**. A QR code appears. Scan it with another phone — it should land on the photo with a **Save to Photos** button.

If the camera doesn't appear:
- Make sure you opened the **`https://`** URL, not a `file://` path.
- Settings → Safari → **Camera** → **Allow**.

---

## Part 3 — iPad setup on party day

These steps turn the iPad into a single-purpose kiosk that guests can't accidentally exit.

### A. Pin to the Home Screen

1. Open the Pages URL in Safari.
2. Tap the **Share** icon (square with up-arrow) → **Add to Home Screen**.
3. Name it "Photo Booth" → **Add**.
4. Quit Safari. You now have a tappable app icon that opens the booth full-screen (no Safari address bar).

### B. Prevent screen sleep

- **Settings → Display & Brightness → Auto-Lock → Never**.

### C. Lock the iPad to the app (Guided Access)

1. **Settings → Accessibility → Guided Access → On**. Set a passcode you'll remember.
2. Open the Photo Booth from your Home Screen.
3. **Triple-click the side button** (or home button on older iPads) → **Guided Access** → **Start**.
4. Guests now cannot leave the app or change settings. To end the night: triple-click → enter your passcode → **End**.

### D. Physical setup tips

- Plug the iPad into a wall charger (it'll be on all night).
- Use a landscape stand at roughly face height.
- Add a ring light or two soft lamps angled at the guest position — the on-screen flash helps but isn't enough alone in a dim room.
- Optional sign next to the iPad:
  > 1. Tap **Take a Picture**
  > 2. Smile for the countdown
  > 3. Scan the QR with your phone to keep your photo

---

## What guests see

1. **Home** — Two buttons: *Take a Picture* / *View Photos*.
2. **Camera** — Live preview, toggles for *Single* vs *Strip of 3* and *Frame on/off*. Big circular shutter.
3. **Countdown** — 5 → 0 with a screen flash on capture.
4. **Review** — Photo + Save / Retake. Auto-saves after 8 seconds if no one taps anything.
5. **Photo view** — Arrows to browse, Share opens a QR code, Delete removes it.
6. **Gallery** — Grid of all photos taken at the party.

A guest scanning the QR lands on a branded page on *their* phone with a single **Save to Photos** button.

---

## After the party

- Photos are stored in two places: the iPad (IndexedDB) and your Cloudinary account.
- To wipe the iPad's local copies: open the Photo Booth app, open Safari Settings → Advanced → Website Data → search "github" → delete. Or just clear all Safari website data.
- To purge Cloudinary: log into the Cloudinary dashboard → Media Library → select all → delete.
- **Note on deletes:** when a guest taps Delete during the party, the photo is soft-deleted locally (hidden from the gallery), but the Cloudinary copy remains. This is because deleting from Cloudinary requires signed API calls that can't be done from the browser. Do a bulk Cloudinary cleanup after the party if needed.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| GitHub Pages URL shows **"404 File not found"** | The files got uploaded inside a subfolder. Open your repo on github.com — if you see a `Photo Booth/` folder at the top, that's the bug. Delete it and re-upload the *contents* of the folder (not the folder itself) so `index.html` sits at the repo root. |
| Camera black / no preview | Reload page, then tap Allow when iPad asks for camera permission. |
| "Rotate to landscape" message | Rotate the iPad sideways — the app is landscape-only by design. |
| QR code spinner never finishes | The Cloudinary upload failed. Check WiFi on the iPad; tap Retry in the share panel. |
| Photo not on guest's phone after scan | They need to tap **Save to Photos** on the landing page, or long-press the photo. |
| Screen sleeps between guests | Settings → Display & Brightness → Auto-Lock → **Never**. |
| Guests are tapping out of the app | Use Guided Access (Part 3C above). |

---

## File map

```
index.html         Home screen (two big buttons)
camera.html        Live camera + countdown + capture
gallery.html       Grid of all photos
view.html          Single photo with Share/Delete/arrows
photo.html         Guest landing page (loaded by QR scan)
styles.css         Design system
app.js             IndexedDB + Cloudinary + QR helpers
config.js          ← Only file you edit (Cloudinary cloud name)
assets/
  qrcode.min.js    Vendored QR library
```

Enjoy the party! 🎉
