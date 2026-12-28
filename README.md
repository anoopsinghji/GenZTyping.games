<div align="center">
  <img src="public/art/genz-keycap.webp" width="76" height="76" alt="GenZTyping.games keycap logo" />
  <h1>GenZTyping.games</h1>
  <p>Build numpad speed and accuracy through five browser arcade games.</p>
  <p>
    <a href="#game-library">Game library</a> ·
    <a href="#run-locally">Run locally</a> ·
    <a href="#deployment">Deployment</a>
  </p>
</div>

![GenZTyping.games homepage with a purple numeric keypad and the game library](docs/images/arcade-home.png)

GenZTyping.games turns 10-key practice into space combat, arcade racing, falling-block puzzles, penguin defense, and stunt flying. Each game gives you a reason to type the next code while tracking speed, accuracy, and personal bests.

## Game library

| Artwork | Game | How it plays |
| --- | --- | --- |
| <img src="public/art/library/digit-strike-384.webp" width="150" alt="Fighter jet approaching glowing space targets" /> | **Digit Strike** | Type incoming codes to fire at targets, build a combo, and protect your shields. |
| <img src="public/art/library/number-rush-384.webp" width="150" alt="Sports car racing through a neon city" /> | **Number Rush** | Type dashboard codes to accelerate, chain boosts, and beat two rivals over 1,200 metres. |
| <img src="public/art/library/digit-drop-384.webp" width="150" alt="Glowing falling blocks stacking in a grid" /> | **Digit Drop** | Clear numbered blocks and keep every stack below six. |
| <img src="public/art/library/save-the-penguin-384.webp" width="150" alt="Penguin throwing a snowball at a shark" /> | **Save the Penguin** | Type shark codes to throw snowballs and defend your ice floe. |
| <img src="public/art/library/altitude-rush-384.webp" width="150" alt="Propeller plane banking through floating blocks" /> | **Altitude Rush** | Type flight codes to climb, build a multiplier, and press Enter to bank your points before the storm. |

Most games use a physical numeric keypad with **Num Lock** enabled. Altitude Rush also accepts top-row numbers and has an on-screen keypad. Digit Strike, Number Rush, and Digit Drop offer Arcade, Adaptive Practice, and Daily Challenge modes.

<table>
  <tr>
    <td><img src="docs/images/digit-strike.png" width="450" alt="Digit Strike during a round with the live stats sidebar" /></td>
    <td><img src="docs/images/my-stats.png" width="450" alt="My Stats dashboard with sample typing progress and recent activity" /></td>
  </tr>
  <tr>
    <td><strong>Live gameplay</strong> · Score, accuracy, and controls alongside the arena.</td>
    <td><strong>My Stats</strong> · Personal bests, progress charts, and recent rounds.</td>
  </tr>
</table>

Your scores, settings, and typing history stay in browser storage for the current site origin. You can adjust sound, switch themes, and reduce motion. The app runs without an account or backend.

## Run locally

Use Node.js **24.x**. The project pins **24.24.0** in [`.node-version`](.node-version).

```sh
git clone https://github.com/anoopsinghji/GenZTyping.games.git
cd GenZTyping.games
npm ci
npm run dev
```

Open the URL printed by Astro. Select **How to Play** for the keypad layout and a guide to each session mode.

## Build and test

```sh
npm run typecheck
npm test
npm run build
npm run preview
```

The production build writes `dist/`. For browser tests, install Playwright Chromium and run the test suite against the build.

```sh
npx playwright install chromium
npm run e2e
```

Vitest covers round rules, scoring, and saved data. Playwright covers gameplay, navigation, responsive layouts, settings, and browser persistence.

## Deployment

| Setting | Value |
| --- | --- |
| Framework | Astro |
| Node version | 24.x |
| Install command | `npm ci` |
| Build command | `npm run build` |
| Publish directory | `dist` |

Vercel reads the included [`vercel.json`](vercel.json). The static output also includes `_redirects` and `_headers` for Cloudflare Pages. Set `SITE_URL` to the final HTTPS origin if it differs from `https://genztyping.games`. The build uses it in canonical URLs, `robots.txt`, and the sitemap.

The [production readiness report](PRODUCTION-READINESS.md) records download measurements, dependency checks, and the hosted preview checklist.

## Project structure

| Directory | Responsibility |
| --- | --- |
| [`src/pages/`](src/pages/) | Astro pages, catalog routes, and SEO files |
| [`src/categories/numpad/`](src/categories/numpad/) | Game controls, round logic, renderers, and audio |
| [`src/shared/`](src/shared/) | Typing input and shared scoring rules |
| [`src/stats/`](src/stats/) | Local progress dashboard and stats calculations |
| [`public/art/`](public/art/) | Optimized runtime artwork, fonts, and game sounds |
| [`tests/`](tests/) | Vitest and Playwright coverage |

The site uses Astro, TypeScript, and Tailwind CSS. Phaser loads when you start Digit Strike, Number Rush, or Digit Drop. Save the Penguin and Altitude Rush render with Canvas. [Third-party notices](public/third-party-notices.txt)
