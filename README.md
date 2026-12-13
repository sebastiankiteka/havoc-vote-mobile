# Havoc votes — free phone webpage

Live: https://sebastiankiteka.github.io/havoc-vote-mobile/

A free Progressive Web App for vacation voting. Your PC can stay off.

## What it does
- Opens the 5 Havoc vote links on your phone
- Copies your Minecraft name / `/vote`
- Tracks cooldowns after you tap **I voted**
- Month votes, missed days, coins, rewards
- Optional vote-ready notifications
- Import desktop **Export for phone** JSON (or a phone backup)

It does **not** auto-sync Discord/Havoc from the phone (that stays on the desktop app when you’re home).

## Recommended flow (GitHub Pages only)
1. On PC: Sync Havoc in the desktop helper
2. Settings → **Export for phone** → save the JSON
3. Send the file to your phone (Drive, email, Messages, etc.)
4. Open https://sebastiankiteka.github.io/havoc-vote-mobile/
5. **Import JSON** → **Enable vote reminders**
6. Add to Home Screen / Install app

Cloudflare tunnels need your PC on — skip them for travel.

## First-time on phone
1. Import desktop sync (or enter your Minecraft name)
2. Tap **Enable vote reminders**
3. When a site is Available → **Open** → paste name → captcha → Vote → **I voted**

## Notes
- Data is stored in the phone browser (`localStorage`), not the cloud
- Use **Export JSON** before clearing site data
- Site 1 (Minecraft MP) uses a 1-hour cooldown; others are 24 hours, matching the desktop helper
