# ICFC website

## Run it on your computer
1. Install Node.js (LTS) from nodejs.org.
2. In this folder run `npx netlify-cli dev`
3. Open http://localhost:8888

Don't double-click the HTML files: pages and prayer times need the local server.

## Folders
- `modules/`  HTML pages
- `css/`      `styles.css` imports `base/`, `layout/`, `components/`, `pages/`
- `js/`       `core/` (shared), `pages/`, `features/`, `three/` (3D models)
- `netlify/`  prayer times function
- `supabase/` database setup
