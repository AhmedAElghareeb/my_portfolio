# Astro portfolio

This static Astro site lives alongside the Flutter implementation on `master`. The project index is pre-rendered. Theme selection, category filtering, and motion use a small browser script. The page, anchor links, and project details are usable without JavaScript.

## Preview the release locally

From the repository root, use Node.js 22.12 or later.

```powershell
cd astro
npm ci
npm run build
npm test
npm run preview
```

Open [the local preview](http://localhost:4321/my_portfolio/). The static output is in `astro/dist/`. Run `npm run dev` for local editing.

## Content and assets

- `src/data/portfolio.json` contains the existing Flutter portfolio's project, experience, skills, and contact records.
- `src/data/portfolio.ts` contains the professional copy and typed access to those records.
- The build uses the original screenshots under `assets/projects/` to generate responsive WebP variants. The local font is the Latin subset of the existing Manrope font and its license is in `public/licenses/`.
- The build tests validate the static markup, project links, branding, base path, image metadata, and client JavaScript budget.

## Publishing and rollback

Pushes to `master` that change the site build and test it. Publishing is a manual workflow run from `master`. See the [release and rollback runbook](../ASTRO-PAGES-RELEASE.md).
