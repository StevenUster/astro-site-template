import {
  CONTACT_FROM,
  CONTACT_TO,
  SMTP_HOST,
  SMTP_PASSWORD,
  SMTP_PORT,
  SMTP_USER,
} from "astro:env/server";
import nodemailer from "nodemailer";
import { site } from "../config/site";

interface ContactRequest {
  name: string;
  email: string;
  phone?: string;
  message: string;
}

export async function sendContactMail(request: ContactRequest): Promise<void> {
  const text = [
    `Name: ${request.name}`,
    `E-Mail: ${request.email}`,
    `Telefon: ${request.phone || "nicht angegeben"}`,
    "",
    request.message,
  ].join("\n");

  if (!SMTP_HOST) {
    if (import.meta.env.DEV) {
      console.info(`[contact] SMTP_HOST is not set. The email would be:\n${text}`);
      return;
    }
    throw new Error("SMTP_HOST is not set");
  }

  const transport = nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure: SMTP_PORT === 465,
    // Never send the password over an unencrypted connection.
    requireTLS: SMTP_PORT !== 465 && Boolean(SMTP_USER),
    auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASSWORD } : undefined,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });

  await transport.sendMail({
    // Must be your own address: sending "from" the visitor fails SPF and DMARC.
    from: { name: site.name, address: CONTACT_FROM ?? SMTP_USER ?? site.contact.email },
    to: CONTACT_TO ?? site.contact.email,
    replyTo: { name: request.name, address: request.email },
    subject: `Neue Anfrage von ${request.name}`,
    text,
  });
}
