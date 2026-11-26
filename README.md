# Doodle Daisy 🌼

A daily flower to draw. One random flower photo a day, plus drawing exercises for when you're stuck.

## What's in this folder

| Path | What it does |
|---|---|
| `app/index.html` | The screen: photo, buttons, exercise card |
| `app/style.css` | The pink look |
| `app/app.js` | What the buttons do, and remembering today's flower and hidden flowers on your phone |
| `app/flowers.json` | The current batch of flower photos (refreshed weekly, automatically) |
| `app/manifest.webmanifest`, `app/sw.js`, `app/icons/` | Make it installable on your home screen with its own icon |
| `scripts/fetch-flowers.mjs` | Asks Unsplash for about 400 varied flower photos |
| `.github/workflows/flowers.yml` | Runs the fetch every Monday and publishes the app to GitHub Pages |

## One-time setup

1. **Unsplash key:** go to unsplash.com/developers, sign in, click **Your apps → New Application**, accept the guidelines, name it Doodle Daisy, and copy the **Access Key** (not the Secret key).
2. **Add the key to GitHub:** in this repository, go to **Settings → Secrets and variables → Actions → New repository secret**. Name it `UNSPLASH_ACCESS_KEY` and paste the key.
3. **Turn on GitHub Pages:** go to **Settings → Pages**. Under **Source**, choose **GitHub Actions**.
4. **Fetch the first flowers:** go to **Actions → Fetch flowers and publish → Run workflow**.
5. **Install on iPhone:** open the site in **Safari**, tap **Share**, then **Add to Home Screen**.

## Credits

Photos come from [Unsplash](https://unsplash.com). Each photo shows its photographer's name, with links to them and to Unsplash.
