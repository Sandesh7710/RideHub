/**
 * utils/mailer.js
 *
 * Sends emails via nodemailer.
 * Set these environment variables:
 *
 *   EMAIL_HOST     smtp.gmail.com            (or any SMTP host)
 *   EMAIL_PORT     587
 *   EMAIL_SECURE   false                     (true for port 465)
 *   EMAIL_USER     your-email@gmail.com
 *   EMAIL_PASS     your-app-password
 *   EMAIL_FROM     "RideHub <no-reply@ridehub.com>"
 *
 * For Gmail: generate an App Password at
 *   https://myaccount.google.com/apppasswords
 *
 * For local dev / testing you can use Ethereal (https://ethereal.email/)
 * by setting EMAIL_USER='' and EMAIL_PASS='' — the mailer will auto-create
 * a test account and log the preview URL.
 */

const nodemailer = require('nodemailer');

let _transporter = null;

async function getTransporter() {
  if (_transporter) return _transporter;

  // ── Production / staging: use real SMTP credentials ──
  if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
    _transporter = nodemailer.createTransport({
      host:   process.env.EMAIL_HOST || 'smtp.gmail.com',
      port:   Number(process.env.EMAIL_PORT) || 587,
      secure: process.env.EMAIL_SECURE === 'true',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });
    return _transporter;
  }

  // ── Development / CI: use Ethereal test account ──
  console.warn('[mailer] No EMAIL_USER/PASS set — using Ethereal test account');
  const testAccount = await nodemailer.createTestAccount();
  _transporter = nodemailer.createTransport({
    host:   'smtp.ethereal.email',
    port:   587,
    secure: false,
    auth: {
      user: testAccount.user,
      pass: testAccount.pass,
    },
  });
  return _transporter;
}

/**
 * sendOTPEmail
 * @param {string} to          - Recipient email address
 * @param {string} otp         - 6-digit OTP string
 * @param {string} [name='']   - Recipient's name (optional)
 */
async function sendOTPEmail(to, otp, name = '') {
  const transporter = await getTransporter();

  const from = process.env.EMAIL_FROM || '"RideHub" <no-reply@ridehub.com>';
  const greeting = name ? `Hi ${name.split(' ')[0]},` : 'Hi,';

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>Your RideHub OTP</title>
</head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:'Segoe UI',Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f1f5f9;padding:40px 0;">
    <tr>
      <td align="center">
        <table role="presentation" width="520" cellspacing="0" cellpadding="0"
               style="max-width:520px;width:100%;background:#ffffff;border-radius:16px;
                      box-shadow:0 4px 24px rgba(0,0,0,0.08);overflow:hidden;">

          <!-- Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#2563eb,#7c3aed);padding:32px 40px;text-align:center;">
              <div style="font-size:32px;margin-bottom:8px;">🚗</div>
              <h1 style="margin:0;color:#ffffff;font-size:24px;font-weight:800;letter-spacing:-0.5px;">RideHub</h1>
              <p style="margin:6px 0 0;color:rgba(255,255,255,0.8);font-size:14px;">Password Reset Request</p>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:40px;">
              <p style="margin:0 0 16px;font-size:15px;color:#374151;">${greeting}</p>
              <p style="margin:0 0 28px;font-size:15px;color:#374151;line-height:1.6;">
                We received a request to reset your RideHub password.
                Use the one-time code below — it expires in <strong>10 minutes</strong>.
              </p>

              <!-- OTP Box -->
              <div style="text-align:center;margin:0 0 32px;">
                <div style="display:inline-block;background:#f0f9ff;border:2px solid #bae6fd;
                            border-radius:12px;padding:20px 36px;">
                  <div style="font-size:42px;font-weight:900;letter-spacing:12px;
                              color:#0f172a;font-family:'Courier New',monospace;">${otp}</div>
                </div>
                <p style="margin:12px 0 0;font-size:13px;color:#94a3b8;">
                  This code is valid for <strong>10 minutes</strong> only
                </p>
              </div>

              <!-- Security note -->
              <div style="background:#fef9c3;border:1px solid #fde68a;border-radius:10px;
                          padding:14px 18px;margin:0 0 28px;">
                <p style="margin:0;font-size:13px;color:#92400e;line-height:1.5;">
                  ⚠️ <strong>Never share this code.</strong> RideHub will never ask for
                  your OTP via phone or chat. If you didn't request a reset, you can
                  safely ignore this email.
                </p>
              </div>

              <p style="margin:0;font-size:14px;color:#6b7280;line-height:1.6;">
                Need help? Contact us at
                <a href="mailto:support@ridehub.com" style="color:#2563eb;text-decoration:none;">
                  support@ridehub.com
                </a>
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background:#f8fafc;padding:20px 40px;border-top:1px solid #e2e8f0;text-align:center;">
              <p style="margin:0;font-size:12px;color:#94a3b8;">
                © ${new Date().getFullYear()} RideHub. All rights reserved.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const info = await transporter.sendMail({
    from,
    to,
    subject: `${otp} is your RideHub verification code`,
    text: `${greeting}\n\nYour RideHub password reset code is: ${otp}\n\nThis code expires in 10 minutes. Do not share it with anyone.\n\nIf you didn't request this, ignore the email.\n\n— RideHub Team`,
    html,
  });

  // In dev with Ethereal, log the preview URL
  if (!process.env.EMAIL_USER) {
    console.log('[mailer] Preview URL:', nodemailer.getTestMessageUrl(info));
  }

  return info;
}

module.exports = { sendOTPEmail };