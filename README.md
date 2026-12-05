# Personal Website

A minimalist black-and-white personal website built with plain HTML, CSS, and vanilla JavaScript — no build tools or external dependencies required.

## Structure

- `index.html` — Page layout, navigation (`About Me`, `Projects`, `Concepts`), and About Me content.
- `css/styles.css` — Monochrome typography and layout styles.
- `js/projects-data.js` — Array of projects rendered on the **Projects** tab.
- `js/concepts/framework.js` — Lightweight framework for interactive engineering and mathematics visualizations (Canvas/SVG stage, parameter controls, animation loop, and cleanup lifecycle).
- `js/concepts/registry.js` — Concept definitions and framework templates.
- `js/main.js` — Hash routing (`#about`, `#projects`, `#concepts`) and view rendering.
- `.nojekyll` — Ensures GitHub Pages serves static files directly.

## Customizing

1. **Name & Bio**: Edit `index.html` (`<title>`, `.site-brand`, `#view-about`, and `.site-footer`).
2. **Projects**: Edit `js/projects-data.js`.
3. **Engineering & Math Visualizations**: Add entries in `js/concepts/registry.js` (or separate files under `js/concepts/` loaded in `index.html`) and implement `mount(ctx)` to draw onto `ctx.createCanvas()` or `ctx.createSVG()`.

## Preview Locally

You can open `index.html` directly in a browser, or run a simple local static server:

```bash
python -m http.server 8000
```

## Publishing to GitHub Pages

1. Create a new repository on GitHub (for a user site, name it `<yourusername>.github.io`).
2. Connect and push this repository:

   ```bash
   git remote add origin https://github.com/<yourusername>/<repo-name>.git
   git push -u origin main
   ```

3. In GitHub, open **Settings > Pages**, set **Source** to **Deploy from a branch**, and select `main` / `/ (root)`.
