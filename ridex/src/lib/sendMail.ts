import nodemailer from "nodemailer";

interface SendMailParams {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export async function sendMail({ to, subject, html, text }: SendMailParams) {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_PASS;

  if (!user || !pass) {
    console.warn("GMAIL_USER or GMAIL_PASS not configured; skipping email to", to);
    return { skipped: true };
  }

  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user,
      pass,
    },
  });

  const info = await transporter.sendMail({
    from: `"Movexa" <${user}>`,
    to,
    subject,
    text: text || html.replace(/<[^>]+>/g, " ").trim(),
    html,
  });

  return info;
}

export function buildOtpEmailHtml(title: string, subtitle: string, otp: string) {
  return `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px 24px; background: #09090b; color: #fafafa; border-radius: 16px; border: 1px solid #27272a;">
      <div style="font-size: 20px; font-weight: 800; letter-spacing: -0.02em; margin-bottom: 8px;">Movexa</div>
      <h2 style="font-size: 18px; font-weight: 600; margin: 0 0 8px 0; color: #ffffff;">${title}</h2>
      <p style="font-size: 14px; color: #a1a1aa; line-height: 1.5; margin: 0 0 24px 0;">${subtitle}</p>
      <div style="background: #18181b; border: 1px solid #3f3f46; border-radius: 12px; padding: 20px; text-align: center; margin-bottom: 24px;">
        <span style="font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #ffffff; font-family: monospace;">${otp}</span>
      </div>
      <p style="font-size: 12px; color: #71717a; margin: 0;">If you did not request this code, you can safely ignore this email.</p>
    </div>
  `;
}
