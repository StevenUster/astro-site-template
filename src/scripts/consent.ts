/**
 * astro-consent has some fixed English texts. This translates them as soon as
 * the banner or the settings dialog is added to the page.
 */
const translations: Record<string, string> = {
  "Cookie Policy": "Cookie-Richtlinie",
  "Privacy Policy": "Datenschutzerklärung",
  Essential: "Notwendig",
  "Always on": "Immer aktiv",
  Analytics: "Statistik",
  and: "und in der",
};

function translate(root: HTMLElement) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const text = node.textContent ?? "";
    const translation = translations[text.trim()];
    node.textContent = translation
      ? text.replace(text.trim(), translation)
      : text.replace("Read our", "Mehr dazu in unserer");
  }

  if (root.id === "astro-consent-banner") {
    root.setAttribute("aria-label", "Cookie-Einstellungen");
    return;
  }

  // In the dialog this button saves the switches, so it must not say "accept all".
  const save = root.querySelector(".cb-accept");
  if (save) save.textContent = "Auswahl speichern";
  root
    .querySelector('[data-key="analytics"]')
    ?.setAttribute("aria-label", "Statistik");
  root
    .querySelector('[data-key="marketing"]')
    ?.setAttribute("aria-label", "Marketing");
}

export function localizeConsent() {
  new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (node instanceof HTMLElement && node.id.startsWith("astro-consent-")) {
          translate(node);
        }
      }
    }
  }).observe(document.body, { childList: true });
}
