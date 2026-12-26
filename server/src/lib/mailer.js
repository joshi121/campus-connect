import nodemailer from 'nodemailer';

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_USER || !SMTP_PASS) return null;

  transporter = nodemailer.createTransport({
    pool: true,
    maxConnections: 2,
    host: SMTP_HOST || 'smtp.gmail.com',
    port: Number(SMTP_PORT || 587),
    secure: Number(SMTP_PORT) === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
  return transporter;
}

export async function sendOtpEmail(to, code) {
  const mailer = getTransporter();
  const from = process.env.SMTP_FROM || process.env.SMTP_USER || 'no-reply@campusconnect.local';

  if (!mailer) {
    console.log(`\n[CampusConnect DEV OTP] Verification code for ${to}: ${code} (expires in 10 min)\n`);
    return { delivered: false, mode: 'console' };
  }

  await mailer.sendMail({
    from,
    to,
    subject: 'Your CampusConnect verification code',
    text: `Your CampusConnect verification code is ${code}. It expires in 10 minutes.`,
    html: `
      <div style="font-family:sans-serif;max-width:460px;margin:0 auto;padding:24px;border:1px solid #e5e7eb;border-radius:12px;">
        <h2 style="margin:0 0 8px;">Verify your email</h2>
        <p style="color:#4b5563;margin:0 0 20px;">Use this 6-digit code to finish creating your CampusConnect account:</p>
        <div style="font-size:32px;font-weight:700;letter-spacing:8px;padding:14px 18px;background:#f3f4f6;border-radius:8px;text-align:center;">
          ${code}
        </div>
        <p style="color:#6b7280;font-size:13px;margin:20px 0 0;">This code expires in 10 minutes. If you didn't request it, you can safely ignore this email.</p>
      </div>
    `,
  });

  return { delivered: true, mode: 'smtp' };
}
