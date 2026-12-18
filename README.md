# Astro Website-Vorlage

Template for fast, search-friendly websites that turn visitors into enquiries. Built with Astro, Tailwind CSS and Bun. The example content is in German.

## Start a new website

1. Run `bun install` and `bun dev`, then open `localhost:4321`.
2. Fill in [src/config/site.ts](src/config/site.ts): domain, name, contact details, company data and tracking IDs.
3. Replace the example texts in [src/pages/index.astro](src/pages/index.astro). Only use real testimonials, or leave the list empty to hide the section.
4. Replace `src/assets/hero.jpg` and describe the photo in `imageAlt`.
5. Change the brand colours in [src/styles/global.css](src/styles/global.css) and `brandColor` in the site config.
6. Replace `favicon.svg` and `favicon.ico` in `public/`.
7. Complete the legal pages (`impressum`, `datenschutz`, `cookies`), have them checked, then remove the draft note in [src/components/LegalPage.astro](src/components/LegalPage.astro).
8. Set `image` in [compose.yaml](compose.yaml) to the new repository.
9. Enter the SMTP details: locally in `.env` (copy `.env.example`), in production in Dokploy.

After going live, submit `https://your-domain/sitemap-index.xml` in Google Search Console and send a test enquiry.

## Commands

| Command           | Action                                      |
| :---------------- | :------------------------------------------ |
| `bun install`     | Installs dependencies                       |
| `bun dev`         | Starts local dev server at `localhost:4321` |
| `bun run build`   | Builds the production site to `./dist/`     |
| `bun run start`   | Runs the production build                   |
| `bun run check`   | Type-checks the project                     |
| `bun run test`    | Type-checks, builds and tests the site      |

## Tests

Run `bun run test` before every commit. It takes a few seconds and checks every page (structure, links, SEO, external requests) and the contact form, using a fake mail server. To save GitHub Actions minutes, GitHub runs the tests and Lighthouse only when you publish a release.

## Contact form

Enquiries are sent by email through SMTP. Without `SMTP_HOST`, the dev server prints the email to the terminal and the production server shows visitors an error with your phone number and email address.

Spam protection consists of a hidden field, a limit of 5 enquiries per visitor in 10 minutes, and a check that the form was sent from your own domain. That check uses `url` in the site config, so the form only works on that domain (with or without `www`) and on `localhost`.

## Tracking

Add a Google Analytics or Google Ads ID in the site config to turn on tracking and the cookie banner. Nothing from Google loads before the visitor agrees. These events are reported:

| Event           | When                                                     |
| :-------------- | :------------------------------------------------------- |
| `generate_lead` | An enquiry was sent                                      |
| `contact_click` | A phone number or email address was clicked              |
| `conversion`    | An enquiry was sent, if a Google Ads label is configured |

## Deployment with Dokploy

1. Set `image` in [compose.yaml](compose.yaml) to this repository: `ghcr.io/<github-owner>/<repository>:latest`, all lowercase.
2. Publish a GitHub release with a version tag such as `v1.0.0`. GitHub then runs all checks, builds the image and pushes it to the GitHub Container Registry. If a check fails, no image is published: fix the problem and publish a new release.
3. If the image is private, add `ghcr.io` as a registry in Dokploy, with your GitHub username and a token that has the `read:packages` permission.
4. Create a Compose service from this repository with `compose.yaml` as the compose path.
5. Enter the values from `.env.example` in the Environment tab.
6. Add the domain with service `web`, port `4321` and HTTPS. It must match `url` in the site config, otherwise the contact form rejects enquiries.
7. If you add the domain both with and without `www`, redirect one to the other.

To update the site, publish a new release, wait until the "Build and Push Docker Image" workflow has finished, then redeploy in Dokploy. Pushing to `main` alone does not change the live site, so turn off automatic deployment on push.

The container runs the Astro server with Bun. It does not compress responses or set security headers, so let Traefik do that. You only need to set this up once per server, and it then applies to every site on it.

Add this to `/etc/dokploy/traefik/dynamic/middlewares.yml`, under the existing `http.middlewares`:

```yaml
http:
  middlewares:
    site-compress:
      compress: {}
    site-headers:
      headers:
        stsSeconds: 31536000
        contentTypeNosniff: true
        customFrameOptionsValue: SAMEORIGIN
        referrerPolicy: strict-origin-when-cross-origin
```

Then add the middlewares to the existing `websecure` entry point in `/etc/dokploy/traefik/traefik.yml` and restart Traefik:

```yaml
entryPoints:
  websecure:
    http:
      middlewares:
        - site-compress@file
        - site-headers@file
```
