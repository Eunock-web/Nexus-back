import nodemailer from "nodemailer";
import { env } from "#config/env";

const transporter = nodemailer.createTransport({
  host: env.EMAIL_HOST,
  port: env.EMAIL_PORT,
  secure: env.EMAIL_PORT === 465,
  auth: env.EMAIL_USERNAME ? { user: env.EMAIL_USERNAME, pass: env.EMAIL_PASSWORD } : undefined,
});

export async function sendMail({ to, subject, html }) {
  await transporter.sendMail({ from: env.EMAIL_FROM, to, subject, html });
}
