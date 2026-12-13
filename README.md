# Havoc votes — free phone webpage

A free Progressive Web App for vacation voting. Your PC can stay off.

## What it does
- Opens the 5 Havoc vote links on your phone
- Copies your Minecraft name / `/vote`
- Tracks cooldowns after you tap **I voted**
- Month votes, missed days, coins, rewards
- Optional vote-ready notifications
- Export / import JSON backup

It does **not** auto-sync Discord/Havoc from the phone (that stays on the desktop app when you’re home).

## Use it for free

### Option A — open locally on your phone (same Wi‑Fi)
On your PC, from this folder:

```bat
cd mobile
python -m http.server 8080
```

Then on your phone’s browser open:

`http://YOUR-PC-LAN-IP:8080`

Add to Home Screen from the browser menu.

### Option B — free hosting (best for travel)
1. Put the `mobile` folder on [GitHub Pages](https://pages.github.com/), Cloudflare Pages, Netlify, or similar (all have free tiers).
2. Open the HTTPS URL on your phone.
3. **Add to Home Screen** / **Install app**.

HTTPS is required for reliable install + notifications on phones.

## First-time on phone
1. Enter your Minecraft name
2. Tap **Enable vote reminders** (optional)
3. When a site is Available → **Open** → paste name → captcha → Vote → **I voted**

## Notes
- Data is stored in the phone browser (`localStorage`), not the cloud
- Use **Export JSON** before clearing site data
- Site 1 (Minecraft MP) uses a 1-hour cooldown; others are 24 hours, matching the desktop helper
