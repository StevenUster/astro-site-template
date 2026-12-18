/** Opens every page of the built site and collects what the tests look at. */
import { Glob } from "bun";
import { join } from "node:path";
import { root, siteUrl, type startSite } from "./helpers";

type Site = Awaited<ReturnType<typeof startSite>>;

export interface Page {
  path: string;
  title: string;
  description: string;
  canonical: string;
  socialImage: string;
  language: string;
  noindex: boolean;
  headings: number;
  ids: string[];
  /** Links, with the domain removed if they stay on this site */
  links: string[];
  /** Files the browser loads without being asked, from any domain */
  resources: string[];
  structuredData: string[];
  scripts: string;
  styles: string;
  imagesWithoutAlt: number;
  fieldsWithoutLabel: string[];
}

/** Not a real page. Shows the 404 page. */
export const missingPath = "/diese-seite-gibt-es-nicht/";

const decode = (text: string) => text.replaceAll("&amp;", "&").replaceAll("&#38;", "&");

function resolve(reference: string, path: string): string {
  const url = new URL(decode(reference), siteUrl.origin + path);
  return url.origin === siteUrl.origin ? url.pathname + url.search + url.hash : url.href;
}

function parsePage(path: string, html: string): Page {
  const page: Page = {
    path,
    title: "",
    description: "",
    canonical: "",
    socialImage: "",
    language: "",
    noindex: false,
    headings: 0,
    ids: [],
    links: [],
    resources: [],
    structuredData: [],
    scripts: "",
    styles: "",
    imagesWithoutAlt: 0,
    fieldsWithoutLabel: [],
  };
  const labelTargets = new Set<string>();
  const fields: { id: string; name: string }[] = [];
  let openLabels = 0;
  const addResource = (reference: string | null) => {
    if (reference && !reference.startsWith("data:")) page.resources.push(resolve(reference, path));
  };

  new HTMLRewriter()
    .on("html", { element: (el) => void (page.language = el.getAttribute("lang") ?? "") })
    .on("head > title", { text: ({ text }) => void (page.title += text) })
    .on("meta", {
      element(el) {
        const content = el.getAttribute("content") ?? "";
        if (el.getAttribute("name") === "description") page.description = content;
        if (el.getAttribute("name") === "robots") page.noindex = content.includes("noindex");
        if (el.getAttribute("property") === "og:image") page.socialImage = resolve(content, path);
      },
    })
    .on("link[href]", {
      element(el) {
        const rel = el.getAttribute("rel") ?? "";
        const href = el.getAttribute("href");
        if (rel === "canonical") page.canonical = href ?? "";
        else if (!["alternate", "author", "me", "sitemap"].includes(rel)) addResource(href);
      },
    })
    .on("h1", { element: () => void page.headings++ })
    .on("[id]", { element: (el) => void page.ids.push(el.getAttribute("id") ?? "") })
    .on("a[href]", {
      element: (el) => void page.links.push(resolve(el.getAttribute("href") ?? "", path)),
    })
    .on("script[src], img[src], source[src], iframe[src], video[src], audio[src], embed[src]", {
      element: (el) => addResource(el.getAttribute("src")),
    })
    .on("img[srcset], source[srcset]", {
      element(el) {
        const candidates = (el.getAttribute("srcset") ?? "").split(/,\s+/);
        for (const candidate of candidates) addResource(candidate.trim().split(/\s+/)[0]);
      },
    })
    .on("img:not([alt])", { element: () => void page.imagesWithoutAlt++ })
    .on('script[type="application/ld+json"]', {
      element: () => void page.structuredData.push(""),
      text: ({ text }) => void (page.structuredData[page.structuredData.length - 1] += text),
    })
    .on("script:not([type='application/ld+json'])", {
      text: ({ text }) => void (page.scripts += text),
    })
    .on("style", { text: ({ text }) => void (page.styles += text) })
    .on("[style]", { element: (el) => void (page.styles += `${el.getAttribute("style")};`) })
    .on("label", {
      element(el) {
        openLabels++;
        el.onEndTag(() => void openLabels--);
        const target = el.getAttribute("for");
        if (target) labelTargets.add(target);
      },
    })
    .on("input, select, textarea", {
      element(el) {
        const type = el.getAttribute("type") ?? "";
        if (["hidden", "submit", "button", "reset"].includes(type)) return;
        if (openLabels || el.getAttribute("aria-label") || el.getAttribute("aria-labelledby")) return;
        fields.push({ id: el.getAttribute("id") ?? "", name: el.getAttribute("name") ?? type });
      },
    })
    .transform(html);

  page.fieldsWithoutLabel = fields.filter(({ id }) => !labelTargets.has(id)).map(({ name }) => name);
  return page;
}

export async function crawl(site: Site) {
  const read = async (path: string) => (await site.get(path)).text();
  const locations = (xml: string) =>
    [...xml.matchAll(/<loc>([^<]*)<\/loc>/g)].map(([, location]) => decode(location));

  const sitemapFiles = locations(await read("/sitemap-index.xml"));
  const sitemap = (
    await Promise.all(sitemapFiles.map(async (url) => locations(await read(new URL(url).pathname))))
  ).flat();

  const prerendered = [...new Glob("**/index.html").scanSync(join(root, "dist/client"))].map(
    (file) => `/${file.replaceAll("\\", "/").replace(/index\.html$/, "")}`,
  );

  const pages = new Map<string, Page>();
  const statuses = new Map<string, number>();
  /** Where each address was found first, to make failures easy to trace */
  const foundOn = new Map<string, string>();
  /** Loaded stylesheets and scripts */
  const files = new Map<string, string>();

  let queue = [
    ...new Set(["/", missingPath, ...prerendered, ...sitemap.map((url) => new URL(url).pathname)]),
  ];
  while (queue.length > 0) {
    const next = new Set<string>();
    await Promise.all(
      queue.map(async (path) => {
        statuses.set(path, 0);
        const response = await site.get(path);
        statuses.set(path, response.status);
        const type = response.headers.get("content-type") ?? "";
        if (/javascript|text\/css/.test(type)) files.set(path, await response.text());
        else if (!type.includes("text/html")) await response.arrayBuffer();
        else {
          const page = parsePage(path, await response.text());
          // Redirects have a small HTML body, but are not pages.
          if (response.status >= 300 && response.status < 400) return;
          pages.set(path, page);
          for (const reference of [...page.links, ...page.resources, page.socialImage]) {
            if (!reference.startsWith("/")) continue;
            const target = reference.replace(/[?#].*$/, "");
            if (!foundOn.has(target)) foundOn.set(target, path);
            next.add(target);
          }
        }
      }),
    );
    queue = [...next].filter((path) => !statuses.has(path));
  }

  return { pages, statuses, foundOn, files, sitemap };
}
