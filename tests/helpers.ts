/** Starts the production build and a fake mail server for the tests. */
import { existsSync } from "node:fs";
import { join } from "node:path";
import { site } from "../src/config/site";

export const root = join(import.meta.dir, "..");
const entry = join(root, "dist/server/entry.mjs");

export const siteUrl = new URL(site.url);

export interface ReceivedMail {
  recipients: string[];
  headers: string;
  text: string;
}

function decodeMail(raw: string, recipients: string[]): ReceivedMail {
  const split = raw.indexOf("\r\n\r\n");
  const headers = raw.slice(0, split);
  const body = raw.slice(split + 4);
  let text = body;
  if (/^content-transfer-encoding: base64/im.test(headers)) {
    text = Buffer.from(body, "base64").toString();
  } else if (/^content-transfer-encoding: quoted-printable/im.test(headers)) {
    const bytes = body
      .replace(/=\r\n/g, "")
      .replace(/=([0-9A-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
    text = Buffer.from(bytes, "latin1").toString();
  }
  return { recipients, headers, text: text.replaceAll("\r\n", "\n") };
}

/** Accepts every email, except to addresses that contain "unzustellbar". */
export function startMailServer() {
  const mails: ReceivedMail[] = [];
  const server = Bun.listen<{ buffer: string; inMessage: boolean; recipients: string[] }>({
    hostname: "127.0.0.1",
    port: 0,
    socket: {
      open(socket) {
        socket.data = { buffer: "", inMessage: false, recipients: [] };
        socket.write("220 test\r\n");
      },
      data(socket, chunk) {
        const state = socket.data;
        state.buffer += chunk.toString();
        while (true) {
          const separator = state.inMessage ? "\r\n.\r\n" : "\r\n";
          const end = state.buffer.indexOf(separator);
          if (end < 0) return;
          const part = state.buffer.slice(0, end);
          state.buffer = state.buffer.slice(end + separator.length);

          if (state.inMessage) {
            mails.push(decodeMail(part, state.recipients));
            state.inMessage = false;
            state.recipients = [];
            socket.write("250 ok\r\n");
          } else if (/^DATA/i.test(part)) {
            state.inMessage = true;
            socket.write("354 go ahead\r\n");
          } else if (/^RCPT TO:.*unzustellbar/i.test(part)) {
            socket.write("550 no such user\r\n");
          } else if (/^RCPT TO:/i.test(part)) {
            state.recipients.push(part.match(/<(.*)>/)?.[1] ?? "");
            socket.write("250 ok\r\n");
          } else if (/^QUIT/i.test(part)) {
            socket.end("221 bye\r\n");
          } else {
            socket.write("250 ok\r\n");
          }
        }
      },
    },
  });
  return { mails, port: server.port, stop: () => server.stop(true) };
}

function findFreePort(): number {
  const probe = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response() });
  const { port } = probe;
  probe.stop(true);
  if (!port) throw new Error("No free port found");
  return port;
}

interface PostOptions {
  /** Address of the visitor. Every request comes from a new one by default. */
  ip?: string;
  host?: string;
  origin?: string;
}

/** Runs the build like in production. The default mail port refuses connections. */
export async function startSite({ smtpPort = 1 } = {}) {
  if (!existsSync(entry)) throw new Error("No build found. Use `bun run test`, which builds first.");

  const port = findFreePort();
  const server = Bun.spawn([process.execPath, entry], {
    // Only these variables, and a folder without an .env file: tests must never
    // reach a real mailbox.
    cwd: import.meta.dir,
    env: {
      PATH: process.env.PATH,
      NODE_ENV: "production",
      HOST: "127.0.0.1",
      PORT: String(port),
      SMTP_HOST: "127.0.0.1",
      SMTP_PORT: String(smtpPort),
    },
    stdout: "ignore",
    stderr: "ignore",
  });

  const address = `http://127.0.0.1:${port}`;
  const proxyHeaders = (host: string, ip: string) => ({
    Host: host,
    "X-Forwarded-Host": host,
    "X-Forwarded-Port": "443",
    "X-Forwarded-Proto": "https",
    "X-Forwarded-For": ip,
  });
  let visitors = 0;

  const get = (path: string) =>
    fetch(address + path, {
      redirect: "manual",
      headers: proxyHeaders(siteUrl.host, "10.0.0.1"),
    });

  async function post(path: string, data: Record<string, string>, options: PostOptions = {}) {
    const { host = siteUrl.host, ip = `10.1.0.${++visitors}` } = options;
    const body = new FormData();
    for (const [name, value] of Object.entries(data)) body.set(name, value);
    const response = await fetch(address + path, {
      method: "POST",
      body,
      redirect: "manual",
      headers: {
        ...proxyHeaders(host, ip),
        Origin: options.origin ?? `https://${host}`,
        Accept: "text/html",
      },
    });
    return {
      status: response.status,
      location: response.headers.get("location"),
      html: await response.text(),
    };
  }

  for (let attempt = 0; ; attempt++) {
    try {
      await get("/robots.txt");
      break;
    } catch (error) {
      if (server.exitCode !== null || attempt === 200) {
        server.kill();
        throw new Error("The built site does not start. Try `bun run start`.", { cause: error });
      }
      await Bun.sleep(50);
    }
  }

  return { get, post, stop: () => server.kill() };
}

/** Text of the visible error message above a form */
export const formError = (html: string) =>
  html.match(/<p[^>]*role="alert"[^>]*>([^<]*)</)?.[1].trim() ?? "";
