import { ActionError, defineAction } from "astro:actions";
import { z } from "astro/zod";
import { site } from "../config/site";
import { sendContactMail } from "../lib/mail";
import { createRateLimiter } from "../lib/rate-limit";

const TEN_MINUTES = 10 * 60 * 1000;
const allowVisitor = createRateLimiter(5, TEN_MINUTES);
/** Protects the mailbox if an attacker uses many addresses */
const allowOverall = createRateLimiter(100, TEN_MINUTES);

export const server = {
  contact: defineAction({
    accept: "form",
    input: z.object({
      name: z
        .string({ error: "Bitte geben Sie Ihren Namen ein." })
        .trim()
        .min(2, "Bitte geben Sie Ihren Namen ein.")
        .max(100, "Der Name ist zu lang.")
        .transform((name) => name.replace(/\s+/g, " ")),
      email: z
        .string({ error: "Bitte geben Sie Ihre E-Mail-Adresse ein." })
        .trim()
        .max(200, "Die E-Mail-Adresse ist zu lang.")
        .pipe(z.email("Bitte geben Sie eine gültige E-Mail-Adresse ein.")),
      phone: z
        .string()
        .trim()
        .max(50, "Die Telefonnummer ist zu lang.")
        .optional(),
      message: z
        .string({ error: "Bitte beschreiben Sie kurz Ihr Anliegen." })
        .trim()
        .min(10, "Bitte beschreiben Sie Ihr Anliegen mit mindestens 10 Zeichen.")
        .max(5000, "Die Nachricht ist zu lang (höchstens 5000 Zeichen)."),
      /** Honeypot: hidden from people, often filled in by bots */
      zusatzfeld: z.string().optional(),
    }),
    handler: async ({ zusatzfeld, ...request }, context) => {
      if (zusatzfeld) {
        console.warn("[contact] Request discarded: honeypot was filled in");
        return { sent: true };
      }

      if (!allowVisitor(context.clientAddress) || !allowOverall("all")) {
        throw new ActionError({
          code: "TOO_MANY_REQUESTS",
          message: `Zu viele Anfragen. Bitte versuchen Sie es später erneut oder rufen Sie uns an: ${site.contact.phone}`,
        });
      }

      try {
        await sendContactMail(request);
      } catch (error) {
        console.error("[contact] Email could not be sent:", error);
        throw new ActionError({
          code: "INTERNAL_SERVER_ERROR",
          message: `Ihre Nachricht konnte leider nicht gesendet werden. Bitte rufen Sie uns an (${site.contact.phone}) oder schreiben Sie an ${site.contact.email}.`,
        });
      }

      return { sent: true };
    },
  }),
};
