import nodemailer from "nodemailer";
import env from "../env";
import { logger } from "../logger";

const transport =
  env.EMAIL_MODE === "smtp"
    ? nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_PORT === 465,
        auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
      })
    : null;

/** Sends an email, or in `log` mode writes it to the log (development and tests). Throws on failure. */
export async function sendEmail(msg: { to: string; subject: string; text: string }): Promise<void> {
  if (!transport) {
    logger.warn({ event: "email.log", to: msg.to, subject: msg.subject, text: msg.text });
    return;
  }
  await transport.sendMail({ from: env.SMTP_FROM, ...msg });
  logger.info({ event: "email.sent", subject: msg.subject });
}
