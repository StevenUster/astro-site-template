/** Loads Google tags only after consent and reports contact conversions. */

interface Categories {
  essential: boolean;
  analytics?: boolean;
  marketing?: boolean;
}

declare global {
  interface Window {
    dataLayer: unknown[];
    astroConsent?: {
      get(): { categories: Categories } | null;
      set(categories: Categories): void;
      reset(): void;
    };
  }
}

/** Set by the contact form, read on the thank-you page */
const LEAD_KEY = "contact-lead";

// Google's script only accepts the `arguments` object here, not an array.
function gtag(..._args: unknown[]) {
  window.dataLayer.push(arguments);
}

export function initAnalytics(config: DOMStringMap) {
  const { gaId, adsId, adsLeadLabel } = config;
  const consent = window.astroConsent;
  if (!consent) return;

  let loaded = false;

  function load() {
    const categories = consent?.get()?.categories;
    const useAnalytics = Boolean(gaId && categories?.analytics);
    const useAds = Boolean(adsId && categories?.marketing);
    if (loaded || (!useAnalytics && !useAds)) return;
    loaded = true;

    const ads = useAds ? "granted" : "denied";
    window.dataLayer = window.dataLayer || [];
    gtag("consent", "default", {
      analytics_storage: useAnalytics ? "granted" : "denied",
      ad_storage: ads,
      ad_user_data: ads,
      ad_personalization: ads,
    });
    gtag("js", new Date());
    if (useAnalytics) gtag("config", gaId);
    if (useAds) gtag("config", adsId);

    const script = document.createElement("script");
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${useAnalytics ? gaId : adsId}`;
    document.head.append(script);

    reportLead(useAds);
  }

  function reportLead(useAds: boolean) {
    if (!document.querySelector("[data-lead-confirmation]")) return;
    if (!sessionStorage.getItem(LEAD_KEY)) return;
    sessionStorage.removeItem(LEAD_KEY);
    gtag("event", "generate_lead", { method: "contact_form" });
    if (useAds && adsLeadLabel) {
      gtag("event", "conversion", { send_to: `${adsId}/${adsLeadLabel}` });
    }
  }

  const save = consent.set.bind(consent);
  consent.set = (categories) => {
    save(categories);
    // astro-consent leaves the banner open after saving in the settings dialog.
    document.getElementById("astro-consent-banner")?.remove();
    load();
  };
  load();

  document.addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) return;

    if (event.target.closest("[data-consent-reset]")) {
      deleteGoogleCookies();
      consent.reset();
      return;
    }

    const href = event.target.closest("a")?.getAttribute("href") ?? "";
    if (!loaded) return;
    if (href.startsWith("tel:")) gtag("event", "contact_click", { method: "phone" });
    if (href.startsWith("mailto:")) gtag("event", "contact_click", { method: "email" });
  });
}

function deleteGoogleCookies() {
  const host = location.hostname.split(".");
  for (const cookie of document.cookie.split("; ")) {
    const name = cookie.split("=")[0];
    if (!/^_(ga|gcl|gid|gat)/.test(name)) continue;
    document.cookie = `${name}=; max-age=0; path=/`;
    for (let i = 0; i < host.length - 1; i++) {
      document.cookie = `${name}=; max-age=0; path=/; domain=.${host.slice(i).join(".")}`;
    }
  }
}
