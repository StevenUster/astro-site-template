import { site } from "../config/site";

const businessId = `${site.url}/#business`;
const websiteId = `${site.url}/#website`;

export function businessSchema() {
  const { business, contact } = site;
  return {
    "@type": business.schemaType,
    "@id": businessId,
    name: site.name,
    legalName: business.legalName,
    description: site.description,
    url: `${site.url}/`,
    image: `${site.url}/og.png`,
    email: contact.email,
    telephone: contact.phoneIntl,
    address: {
      "@type": "PostalAddress",
      streetAddress: business.street,
      postalCode: business.postalCode,
      addressLocality: business.city,
      addressCountry: business.country,
    },
    areaServed: business.areaServed,
    openingHoursSpecification: business.openingHours.map((hours) => ({
      "@type": "OpeningHoursSpecification",
      dayOfWeek: hours.days,
      opens: hours.opens,
      closes: hours.closes,
    })),
    ...(business.vatId && { vatID: business.vatId }),
    ...(business.profiles.length > 0 && { sameAs: business.profiles }),
  };
}

export function websiteSchema() {
  return {
    "@type": "WebSite",
    "@id": websiteId,
    url: `${site.url}/`,
    name: site.name,
    inLanguage: site.lang,
    publisher: { "@id": businessId },
  };
}

export function pageSchema(url: string, title: string, description: string) {
  return {
    "@type": "WebPage",
    "@id": `${url}#webpage`,
    url,
    name: title,
    description,
    inLanguage: site.lang,
    isPartOf: { "@id": websiteId },
    about: { "@id": businessId },
  };
}

export function breadcrumbSchema(url: string, title: string) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Startseite", item: `${site.url}/` },
      { "@type": "ListItem", position: 2, name: title, item: url },
    ],
  };
}

export function serviceSchema(services: { title: string; text: string }[]) {
  return services.map((service) => ({
    "@type": "Service",
    name: service.title,
    description: service.text,
    areaServed: site.business.areaServed,
    provider: { "@id": businessId },
  }));
}

export function faqSchema(items: { question: string; answer: string }[]) {
  return {
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };
}
