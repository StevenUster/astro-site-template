/** Structure, SEO and privacy of every page in the build. */
import { afterAll, beforeAll, expect, test } from "bun:test";
import { join } from "node:path";
import { site, trackingEnabled } from "../src/config/site";
import { crawl, missingPath, type Page } from "./crawl";
import { root, siteUrl, startSite } from "./helpers";

/** Pages every site needs */
const corePages = ["/", "/kontakt/", "/danke/", "/impressum/", "/datenschutz/", "/cookies/"];
/** Must be linked on every page */
const alwaysLinked = ["/impressum/", "/datenschutz/"];

let server: Awaited<ReturnType<typeof startSite>>;
let result: Awaited<ReturnType<typeof crawl>>;
let pages: Page[];
let publicPages: Page[];

beforeAll(async () => {
  server = await startSite();
  result = await crawl(server);
  pages = [...result.pages.values()];
  publicPages = pages.filter(({ noindex }) => !noindex);
}, 60_000);

afterAll(() => server?.stop());

const isExternal = (reference: string) => /^https?:/.test(reference);

function findDuplicates(key: "title" | "description"): string[] {
  const groups = Map.groupBy(publicPages, (page) => page[key]);
  return [...groups]
    .filter(([, group]) => group.length > 1)
    .map(([value, group]) => `"${value}" on ${group.map(({ path }) => path).join(", ")}`);
}

test("core pages exist", () => {
  const missing = corePages.filter((path) => result.statuses.get(path) !== 200);
  expect(missing).toEqual([]);
});

test("unknown addresses show the 404 page", () => {
  expect(result.statuses.get(missingPath)).toBe(404);
  expect(result.pages.get(missingPath)?.headings).toBe(1);
  expect(result.pages.get(missingPath)?.noindex).toBe(true);
});

test("internal links and files work, without redirects", () => {
  const broken = [...result.statuses]
    .filter(([path, status]) => status !== 200 && path !== missingPath)
    .map(([path, status]) => `${path} (${status}) on ${result.foundOn.get(path) ?? "no page"}`);
  expect(broken).toEqual([]);
});

test("links to a section lead to an existing id", () => {
  const broken = pages.flatMap((page) =>
    page.links.flatMap((link) => {
      if (!link.startsWith("/")) return [];
      const { pathname, hash } = new URL(link, siteUrl);
      const target = result.pages.get(pathname);
      const id = decodeURIComponent(hash.slice(1));
      return id && target && !target.ids.includes(id) ? [`${link} on ${page.path}`] : [];
    }),
  );
  expect(broken).toEqual([]);
});

test("every page links to the legal pages", () => {
  const missing = pages.flatMap(({ path, links }) =>
    alwaysLinked.filter((target) => !links.includes(target)).map((target) => `${target} on ${path}`),
  );
  expect(missing).toEqual([]);
});

test("every page has exactly one h1, a language and unique ids", () => {
  const problems = pages.flatMap(({ path, headings, language, ids }) => [
    ...(headings === 1 ? [] : [`${path}: ${headings} h1 elements`]),
    ...(language === site.lang ? [] : [`${path}: lang="${language}"`]),
    ...ids.filter((id, index) => ids.indexOf(id) !== index).map((id) => `${path}: id "${id}" twice`),
  ]);
  expect(problems).toEqual([]);
});

test("every image has an alt attribute and every form field a label", () => {
  const problems = pages.flatMap(({ path, imagesWithoutAlt, fieldsWithoutLabel }) => [
    ...(imagesWithoutAlt ? [`${path}: ${imagesWithoutAlt} images without alt`] : []),
    ...fieldsWithoutLabel.map((name) => `${path}: field "${name}" without label`),
  ]);
  expect(problems).toEqual([]);
});

test("titles and descriptions are present and unique", () => {
  const missing = pages.filter(({ title, description }) => !title.trim() || !description.trim());
  expect(missing.map(({ path }) => path)).toEqual([]);
  expect(findDuplicates("title")).toEqual([]);
  expect(findDuplicates("description")).toEqual([]);
});

test("canonical URLs point to the page itself", () => {
  const wrong = publicPages
    .filter(({ path, canonical }) => canonical !== siteUrl.origin + path)
    .map(({ path, canonical }) => `${path}: ${canonical || "missing"}`);
  expect(wrong).toEqual([]);
});

test("the sitemap lists exactly the pages that search engines may index", () => {
  const indexable = publicPages.map(({ path }) => siteUrl.origin + path);
  expect(result.sitemap.toSorted()).toEqual(indexable.toSorted());
});

test("robots.txt allows crawling and names the sitemap", async () => {
  const robots = await (await server.get("/robots.txt")).text();
  expect(robots).toContain(`Sitemap: ${siteUrl.origin}/sitemap-index.xml`);
  expect(robots).not.toMatch(/^Disallow: \/\s*$/m);
});

test("every public page has valid structured data", () => {
  const problems = publicPages.filter(({ structuredData }) => {
    try {
      return structuredData.length === 0 || structuredData.some((json) => !JSON.parse(json)["@context"]);
    } catch {
      return true;
    }
  });
  expect(problems.map(({ path }) => path)).toEqual([]);
});

test("every public page has a social preview image", async () => {
  const missing = publicPages.filter(({ socialImage }) => !socialImage.startsWith("/"));
  expect(missing.map(({ path }) => path)).toEqual([]);

  const image = Buffer.from(await (await server.get("/og.png")).arrayBuffer());
  expect(image.toString("latin1", 1, 4)).toBe("PNG");
  expect([image.readUInt32BE(16), image.readUInt32BE(20)]).toEqual([1200, 630]);
});

test("pages load nothing from other servers", () => {
  const externalCss = /(?:url\(|@import)\s*["']?(?:https?:)?\/\//;
  const problems = [
    ...pages.flatMap(({ path, resources, styles }) => [
      ...resources.filter(isExternal).map((resource) => `${resource} on ${path}`),
      ...(externalCss.test(styles) ? [`CSS on ${path}`] : []),
    ]),
    ...[...result.files]
      .filter(([path, content]) => path.endsWith(".css") && externalCss.test(content))
      .map(([path]) => path),
  ];
  expect(problems).toEqual([]);
});

test.skipIf(trackingEnabled)("no tracking code without a tracking ID", () => {
  const scripts = [
    ...pages.map(({ path, scripts: content }) => [path, content]),
    ...[...result.files].filter(([path]) => !path.endsWith(".css")),
  ];
  const tracking = scripts.filter(([, content]) => /googletagmanager|google-analytics/.test(content));
  expect(tracking.map(([path]) => path)).toEqual([]);
});

/** "owner/repository" in lowercase, or undefined outside of a GitHub repository */
function repositoryName(): string | undefined {
  const { GITHUB_REPOSITORY } = process.env;
  if (GITHUB_REPOSITORY) return GITHUB_REPOSITORY.toLowerCase();
  const git = Bun.spawnSync(["git", "remote", "get-url", "origin"], { cwd: root });
  const url = git.stdout.toString().trim();
  return url.match(/github\.com[/:](.+?)(?:\.git)?\/?$/)?.[1].toLowerCase();
}

const repository = repositoryName();

test.skipIf(!repository)("compose.yaml deploys the image of this repository", async () => {
  const compose = await Bun.file(join(root, "compose.yaml")).text();
  expect(compose.match(/^\s*image:\s*(\S+)/m)?.[1]).toBe(`ghcr.io/${repository}:latest`);
});
