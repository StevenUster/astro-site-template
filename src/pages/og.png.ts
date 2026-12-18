/** Social preview image, generated at build time from src/config/site.ts. */
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import type { APIRoute } from "astro";
import satori from "satori";
import sharp from "sharp";
import { site } from "../config/site";

const require = createRequire(`${process.cwd()}/`);
const loadFont = (weight: 400 | 700) =>
  readFile(
    require.resolve(`@fontsource/inter/files/inter-latin-${weight}-normal.woff`),
  );

const text = (content: string, style: object) => ({
  type: "div",
  props: { style, children: content },
});

export const GET: APIRoute = async () => {
  const card = {
    type: "div",
    props: {
      style: {
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: 90,
        color: "#ffffff",
        backgroundColor: site.brandColor,
        fontFamily: "Inter",
      },
      children: [
        text(site.name, { fontSize: 84, fontWeight: 700, lineHeight: 1.1 }),
        text(site.tagline, { fontSize: 44, marginTop: 28 }),
        text(new URL(site.url).hostname, { fontSize: 30, marginTop: 70 }),
      ],
    },
  };

  const svg = await satori(card as Parameters<typeof satori>[0], {
    width: 1200,
    height: 630,
    fonts: [
      { name: "Inter", weight: 400, data: await loadFont(400) },
      { name: "Inter", weight: 700, data: await loadFont(700) },
    ],
  });
  const png = await sharp(Buffer.from(svg)).png().toBuffer();

  return new Response(new Uint8Array(png), {
    headers: { "Content-Type": "image/png" },
  });
};
