# Security

## Reporting a vulnerability
If you find a security issue, please **do not open a public issue**.
Use GitHub's private reporting instead: **Security** tab → **Report a vulnerability**.
I will reply as soon as possible and fix it as a priority.

## What the app protects
- **No server**: Ciné‑Envie is a static site. No data goes through a server of mine.
- **Local TMDB key**: it is stored only in the browser (`localStorage`) and sent only to `api.themoviedb.org`, over HTTPS.
- **Local lists and ratings**: "to watch", "seen", your ratings and your taste profile stay on your device; the JSON export is a file you keep.
- **No tracking**: no analytics, no ads, no cookies. The only third parties are TMDB (data and images), YouTube (trailers, privacy-enhanced mode, only when you press "Trailer") and, only when you use the phone-to-TV transfer, the ntfy.sh relay, which receives end-to-end encrypted data it cannot read (it does see your IP address and when you use it).
- **Voice search**: the 🎤 button uses the browser's own speech recognition, which sends the audio to the browser maker's service (Google for Chrome, Apple for Safari). Nothing is recorded unless you press the button.
- **No dependencies in the app**: the page loads no npm package or external script, so there is no supply-chain risk. Development packages (tests and screenshots) are never served to users; they are locked in `package-lock.json` and the GitHub Actions workflow runs with a read-only token and actions pinned to a commit.
- **Strict Content Security Policy**: the page can only run its own scripts, can only contact the TMDB API, its image server and the ntfy.sh relay, and can only embed the YouTube privacy-enhanced player.
- **Systematic escaping** of displayed data (titles, overviews, imported files) against HTML injection; imported backups and QR transfers are also validated field by field before being saved.
- **No framing**: the app refuses to run inside another website's frame, so a malicious page cannot trick you into clicking its buttons (GitHub Pages cannot send the usual anti-framing headers, so this is done in the app).
- **Transfer links are single-use and secret**: the QR code holds a random channel and a random AES key, generated on the receiving screen; the phone removes the link from its history after sending.

## Good to know
- On a shared computer, clear your key in ⚙︎ Settings after use: anyone using the same browser could read it.
- Your TMDB key is free and can be revoked at any time from your themoviedb.org account.
- Only send your data from the "Send to the other device" page right after scanning the QR code on **your own** screen. A transfer link that someone sends you would deliver your key and lists to them; the page reminds you of this.
- Anyone who can see the QR code on your TV could send it settings while it is displayed. Close the QR code (or leave the page) when you are not using it.
- All GitHub Pages sites of the same account share one address (`<account>.github.io`) and therefore one browser storage. Only publish sites you trust under the same account as Ciné‑Envie, or use a custom domain.
