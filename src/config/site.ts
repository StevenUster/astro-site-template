/**
 * Central settings for this website. Change everything here first when you
 * start a new site from the template.
 */
export const site = {
  /** Final public address, without a trailing slash. Used for canonical URLs, sitemap and form security. */
  url: "https://www.example.de",
  name: "Mein Unternehmen",
  tagline: "Ihr Partner vor Ort",
  description:
    "Persönliche Beratung, faire Preise und saubere Arbeit. Jetzt unverbindlich anfragen und schnell eine Antwort erhalten.",
  lang: "de",
  locale: "de_DE",
  /** Used in the social preview image and browser UI. Page colours live in src/styles/global.css. */
  brandColor: "#1d4ed8",

  contact: {
    email: "kontakt@example.de",
    /** Shown to visitors */
    phone: "030 23125 000",
    /** Used in tel: links and structured data */
    phoneIntl: "+493023125000",
    responseTime: "innerhalb eines Werktags",
  },

  business: {
    /** schema.org type, e.g. LocalBusiness, Dentist, Electrician, LegalService */
    schemaType: "LocalBusiness",
    legalName: "Mein Unternehmen GmbH",
    owner: "Erika Mustermann",
    street: "Musterstraße 1",
    postalCode: "10115",
    city: "Berlin",
    country: "DE",
    areaServed: "Berlin und Umgebung",
    /** Leave empty if not applicable */
    vatId: "DE000000000",
    registerCourt: "Amtsgericht Berlin (Charlottenburg)",
    registerNumber: "HRB 000000",
    openingHours: [
      {
        days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
        opens: "08:00",
        closes: "17:00",
      },
    ],
    /** Full profile URLs, e.g. Google Business Profile, Instagram, LinkedIn */
    profiles: [] as string[],
  },

  /**
   * Leave empty to run without tracking. The cookie banner only appears when
   * at least one ID is set, because the site sets no cookies otherwise.
   */
  tracking: {
    /** Google Analytics 4, e.g. "G-XXXXXXXXXX" */
    gaId: "",
    /** Google Ads, e.g. "AW-123456789" */
    adsId: "",
    /** Conversion label for contact requests */
    adsLeadLabel: "",
  },
};

export const trackingEnabled = Boolean(
  site.tracking.gaId || site.tracking.adsId,
);
