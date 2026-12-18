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
8. Copy `.env.example` to `.env` and enter the SMTP details.

After going live, submit `https://your-domain/sitemap-index.xml` in Google Search Console and send a test enquiry.

## Commands

| Command           | Action                                      |
| :---------------- | :------------------------------------------ |
| `bun install`     | Installs dependencies                       |
| `bun dev`         | Starts local dev server at `localhost:4321` |
| `bun run build`   | Builds the production site to `./dist/`     |
| `bun run start`   | Runs the production build                   |
| `bun run check`   | Type-checks the project                     |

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

## Deployment

Point both domains to the server, set `DOMAIN` and `REDIRECT_DOMAIN` in `.env`, then run:

```sh
docker compose up -d --build
```

Caddy then provides HTTPS, compression, security headers and the redirect to the main domain. If you use a different reverse proxy, it must enable compression and pass on the `Host`, `X-Forwarded-Proto` and `X-Forwarded-For` headers. Otherwise the form will not work. It should also overwrite any `X-Forwarded-For` value sent by the visitor.

Publishing a GitHub release also builds a Docker image and pushes it to the GitHub Container Registry.
