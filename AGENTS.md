# AGENTS.md

This file provides guidance to AI coding agents when working with code in this repository.

## Commands

All commands use `bun` as the package manager:

```sh
bun dev          # Start dev server at localhost:4321
bun run build    # Build production site to ./dist/
bun run start    # Run the production build
bun run check    # Type-check the project
bun run test     # Type-check, build and test. Takes a few seconds.
bunx @lhci/cli@0.18.0 autorun  # Lighthouse against the build
```

Do not use `bun build`: it runs Bun's own bundler. Plain `bun test` tests the last build, which may be outdated.

## Before every commit

Run `bun run test` and commit only if everything passes. Nothing checks a push: GitHub runs the tests only when a release is published, and a failure there blocks the deployment. After changes to layout, images or scripts, also run Lighthouse.

If a test fails, fix the site, not the test. Change a test only if the user asked for the behaviour it checks to change, and tell them which test you changed and why. Never delete, skip or weaken a test to get a commit through. When you add a form or a page the site depends on, add it to the tests.

- [tests/site.test.ts](tests/site.test.ts): opens every page of the build and checks structure, links, SEO, labels, external requests and the image in `compose.yaml`.
- [tests/contact.test.ts](tests/contact.test.ts): sends the contact form to a fake mail server, with and without JavaScript. It never uses your `.env` or sends real email.

## Architecture

Template for German conversion websites: **Astro 7**, Tailwind CSS v4 and the Node adapter in standalone mode. Pages are prerendered, except `/kontakt/`, which is rendered per request so the form works without JavaScript.

- [src/config/site.ts](src/config/site.ts): all per-site settings. Never hardcode names, contact details or the domain elsewhere.
- [src/layouts/Layout.astro](src/layouts/Layout.astro): meta tags, canonical URL and JSON-LD for every page. Pass a unique `title` and `description`, and `noindex` for pages that should stay out of search. Also add those to `hiddenPages` in [astro.config.mjs](astro.config.mjs).
- [src/lib/schema.ts](src/lib/schema.ts): schema.org objects.
- [src/pages/og.png.ts](src/pages/og.png.ts): social preview image, generated at build time.
- [src/pages/index.astro](src/pages/index.astro): home page content, passed as props to the section components.

**Contact form:** [ContactForm.astro](src/components/ContactForm.astro) calls the Astro Action in [src/actions/index.ts](src/actions/index.ts), which validates, rate-limits and sends the email through [src/lib/mail.ts](src/lib/mail.ts). SMTP settings come from `astro:env` (see `.env.example`). Without JavaScript the form posts to `/kontakt/`, so keep both paths working. Form posts are only accepted from hosts in `security.allowedDomains`.

**Tracking and consent:** the `astro-consent` banner and [src/scripts/analytics.ts](src/scripts/analytics.ts) are only active when a tracking ID is set. Nothing from Google may load before consent. [src/scripts/consent.ts](src/scripts/consent.ts) translates the fixed English texts of `astro-consent`, so check it when updating that package.

**Interactivity:** prefer `.astro` components with a small `<script>`. React is installed for complex widgets: add a `.tsx` component with a `client:` directive. Pages without one load no React.

**Styling:** Tailwind is loaded as a Vite plugin, with no `tailwind.config.*` file. Brand colours and shared classes (`btn`, `section`) live in [src/styles/global.css](src/styles/global.css).

**URLs** always end with a slash (`trailingSlash: "always"`), so internal links must too.

**Deployment:** publishing a GitHub release runs the tests and Lighthouse, then builds the Docker image, checks that it starts and pushes it to the GitHub Container Registry. Dokploy runs that image through [compose.yaml](compose.yaml), with Bun on port 4321. Its Traefik handles domains, HTTPS, compression and security headers, so do not add a reverse proxy here.

**New site from this template:** `image` in [compose.yaml](compose.yaml) must point to the new repository: `ghcr.io/<github-owner>/<repository>:latest`, all lowercase. Compose cannot detect this, so check it against `git remote get-url origin`. If it still says `astro-site-template` in another repository, change it, otherwise Dokploy deploys the template instead of the site.

## Content rules

- Visible text is German and uses the formal "Sie".
- Do not invent testimonials, ratings, customer numbers or certificates.
- Every form field needs a label, and every page exactly one `h1`.
