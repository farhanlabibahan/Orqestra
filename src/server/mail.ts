// Outgoing email (invites and password resets). Owner: Person A.
// With SMTP_URL set, mail is sent through nodemailer. Without it, nothing is sent and the
// caller shows the link on screen, so a desktop install works with no mail server.
import nodemailer from "nodemailer";

export type MailResult = { sent: boolean; reason?: string };

export async function sendMail(to: string, subject: string, text: string): Promise<MailResult> {
  const url = process.env.SMTP_URL;
  if (!url) return { sent: false, reason: "No mail server is configured." };
  try {
    const from = process.env.MAIL_FROM ?? "Orqestra <no-reply@orqestra.local>";
    await nodemailer.createTransport(url).sendMail({ from, to, subject, text });
    return { sent: true };
  } catch {
    return { sent: false, reason: "The mail server did not accept the message." };
  }
}
