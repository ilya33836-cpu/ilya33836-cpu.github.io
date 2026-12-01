# Interactive studio

This local redesign adapts the browser-delivered scene at https://innertalk.space/portfolio/#studio, retrieved 2026-12-01 at the site owner's explicit request to reproduce that reference.

The reference's room geometry, camera route, device hardware, materials, lighting, gallery hinges and contact assembly are preserved in `public/studio-exact`. They originate from the reference; this repository does not claim their original authorship. Original code comments and vendor notices are retained.

Local adaptations: Ilya's branding and contact links; all eight project screens and detail dialogs; six service stands; screenshots and showcase clips from the existing portfolio; `portfolio.css` and `portfolio-bridge.js`. Original project videos and contact destinations are not used. No service worker is registered by this version.

`src/App.tsx` embeds the isolated scene so its CSS and virtual camera journey do not conflict with the React site's previous scroll system. Hash links are synchronized in both directions. The scene also works directly at `/studio-exact/index.html`.

Run `npm run dev` for development or `npm run build` then `npm run preview -- --host 127.0.0.1 --port 4173` for the local production build. Rendering and case dialogs do not require the reference server at runtime.
