/**
 * The contact form, from the request to the email. If you change the fields,
 * update `request` and `invalidRequest`, but keep every test.
 */
import { afterAll, beforeAll, expect, test } from "bun:test";
import { site } from "../src/config/site";
import { formError, siteUrl, startMailServer, startSite } from "./helpers";

const withoutJs = "/kontakt/?_action=contact";
const withJs = "/_actions/contact/";

const request = {
  name: "Jürgen Groß",
  email: "juergen@example.org",
  phone: "030 123456",
  message: "Ich brauche ein Angebot für März.",
};
const invalidRequest = { ...request, email: "keine-adresse", message: "" };

const mailServer = startMailServer();
const { mails } = mailServer;
let server: Awaited<ReturnType<typeof startSite>>;
let serverWithoutMail: Awaited<ReturnType<typeof startSite>>;

beforeAll(async () => {
  [server, serverWithoutMail] = await Promise.all([
    startSite({ smtpPort: mailServer.port }),
    startSite(),
  ]);
}, 30_000);

afterAll(() => {
  server?.stop();
  serverWithoutMail?.stop();
  mailServer.stop();
});

test("the form on the page sends to the tested address", async () => {
  for (const path of ["/", "/kontakt/"]) {
    const html = await (await server.get(path)).text();
    expect(html).toContain(`action="${withoutJs}"`);
    for (const name of Object.keys(request)) expect(html).toContain(`name="${name}"`);
  }
});

test("without JavaScript: sends the email and shows the thank-you page", async () => {
  const before = mails.length;
  const response = await server.post(withoutJs, request);
  expect([response.status, response.location]).toEqual([303, "/danke/"]);
  expect(mails.length).toBe(before + 1);

  const mail = mails.at(-1)!;
  expect(mail.recipients).toEqual([site.contact.email]);
  expect(mail.headers).toMatch(new RegExp(`^Reply-To: .*${request.email}`, "im"));
  for (const value of Object.values(request)) expect(mail.text).toContain(value);
});

test("with JavaScript: sends the email", async () => {
  const before = mails.length;
  expect((await server.post(withJs, request)).status).toBe(200);
  expect(mails.length).toBe(before + 1);
});

test("works with and without www", async () => {
  const bareHost = siteUrl.host.replace(/^www\./, "");
  for (const host of [bareHost, `www.${bareHost}`]) {
    expect((await server.post(withoutJs, request, { host })).status).toBe(303);
  }
});

test("invalid input is marked and not sent", async () => {
  const before = mails.length;
  const response = await server.post(withoutJs, invalidRequest);
  expect(response.status).toBe(400);
  expect(formError(response.html)).not.toBe("");
  expect(response.html.match(/aria-invalid="true"/g)).toHaveLength(2);
  expect((await server.post(withJs, invalidRequest)).status).toBe(400);
  expect(mails.length).toBe(before);
});

test("forms on other websites are rejected", async () => {
  const before = mails.length;
  for (const path of [withoutJs, withJs]) {
    const response = await server.post(path, request, { origin: "https://evil.example" });
    expect(response.status).toBe(403);
  }
  expect(mails.length).toBe(before);
});

test("visitors cannot add email headers", async () => {
  await server.post(withJs, { ...request, name: "Eve\r\nBcc: opfer@example.org" });
  const mail = mails.at(-1)!;
  expect(mail.headers).not.toMatch(/^Bcc:/im);
  expect(mail.recipients).toEqual([site.contact.email]);
});

test("the spam trap discards the request", async () => {
  const before = mails.length;
  const response = await server.post(withoutJs, { ...request, zusatzfeld: "x" });
  expect(response.status).toBe(303);
  expect(mails.length).toBe(before);
});

test("one visitor cannot send unlimited requests", async () => {
  const statuses: number[] = [];
  for (let i = 0; i < 6; i++) {
    statuses.push((await server.post(withJs, request, { ip: "10.9.9.9" })).status);
  }
  expect(statuses).toEqual([200, 200, 200, 200, 200, 429]);
});

test("if the email cannot be sent, the visitor gets an error and other contact options", async () => {
  const response = await serverWithoutMail.post(withoutJs, request);
  expect(response.status).toBe(500);
  expect(formError(response.html)).toContain(site.contact.email);
  expect(formError(response.html)).toContain(site.contact.phone);
  expect((await serverWithoutMail.post(withJs, request)).status).toBe(500);
});
