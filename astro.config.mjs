// @ts-check
import { defineConfig, envField, fontProviders } from "astro/config";
import node from "@astrojs/node";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";
import astroConsent from "astro-consent";
import { site, trackingEnabled } from "./src/config/site.ts";

const { hostname } = new URL(site.url);
const bareHostname = hostname.replace(/^www\./, "");

if (bareHostname === "example.de") {
  console.warn(
    "\n⚠️  src/config/site.ts still contains the example domain. Set your real URL before going live.\n",
  );
}

/** Pages that must not appear in the sitemap (they are also set to noindex) */
const hiddenPages = ["/danke/"];

// https://astro.build/config
export default defineConfig({
  site: site.url,
  trailingSlash: "always",

  adapter: node({ mode: "standalone" }),

  integrations: [
    react(),
    sitemap({
      filter: (page) => !hiddenPages.includes(new URL(page).pathname),
    }),
    // Without tracking there is nothing to consent to, so no banner is needed.
    ...(trackingEnabled
      ? [
          astroConsent({
            siteName: site.name,
            headline: "Cookie-Einstellungen",
            description:
              "Mit Ihrer Einwilligung verwenden wir Cookies, um unsere Website zu verbessern und den Erfolg unserer Werbung zu messen. Sie können Ihre Auswahl jederzeit ändern.",
            acceptLabel: "Alle akzeptieren",
            rejectLabel: "Alle ablehnen",
            manageLabel: "Einstellungen",
            cookiePolicyUrl: "/cookies/",
            privacyPolicyUrl: "/datenschutz/",
            displayUntilIdle: true,
            displayIdleDelayMs: 1000,
            // Consent is only valid if nothing is switched on in advance.
            categories: { essential: true, analytics: false, marketing: false },
            consent: { days: 180, storageKey: "astro-consent" },
          }),
        ]
      : []),
  ],

  // Behind a reverse proxy, form posts are only accepted for these hosts.
  security: {
    allowedDomains: [
      { hostname: bareHostname },
      { hostname: `www.${bareHostname}` },
      { hostname: "localhost" },
    ],
  },

  env: {
    schema: {
      SMTP_HOST: envField.string({ context: "server", access: "secret", optional: true }),
      SMTP_PORT: envField.number({ context: "server", access: "secret", default: 587 }),
      SMTP_USER: envField.string({ context: "server", access: "secret", optional: true }),
      SMTP_PASSWORD: envField.string({ context: "server", access: "secret", optional: true }),
      CONTACT_FROM: envField.string({ context: "server", access: "secret", optional: true }),
      CONTACT_TO: envField.string({ context: "server", access: "secret", optional: true }),
    },
  },

  // Served from your own domain, so no visitor data goes to a font provider.
  fonts: [
    {
      provider: fontProviders.local(),
      name: "Inter",
      cssVariable: "--font-inter",
      fallbacks: ["system-ui", "sans-serif"],
      options: {
        variants: [
          { weight: 400, style: "normal", src: ["@fontsource/inter/files/inter-latin-400-normal.woff2"] },
          { weight: 700, style: "normal", src: ["@fontsource/inter/files/inter-latin-700-normal.woff2"] },
        ],
      },
    },
  ],

  image: { layout: "constrained", responsiveStyles: true },
  build: { inlineStylesheets: "always" },
  vite: { plugins: [tailwindcss()] },
});
