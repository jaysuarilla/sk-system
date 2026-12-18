const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, ".env"), override: true });
const nodemailer = require("nodemailer");

/**
 * Creates and returns the nodemailer SMTP transporter.
 */
function getTransporter() {
  const host = process.env.SMTP_HOST || "smtp.gmail.com";
  const port = parseInt(process.env.SMTP_PORT || "465", 10);
  const secure = process.env.SMTP_SECURE === "true" || port === 465;
  const user = process.env.SMTP_USER || "";
  const pass = process.env.SMTP_PASS || "";

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass }
  });
}

/**
 * Base helper to send an HTML email or fallback to Console Mock log.
 */
async function sendEmail({ to, subject, html, text }) {
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  const hasCredentials = Boolean(user && pass);

  if (!hasCredentials) {
    console.log(`\n==================================================`);
    console.log(`📧 [MOCK EMAIL DISPATCH - NO SMTP CREDENTIALS SET]`);
    console.log(`To: ${Array.isArray(to) ? to.join(", ") : to}`);
    console.log(`Subject: ${subject}`);
    console.log(`Text Preview: ${text || "HTML Email Body"}`);
    console.log(`==================================================\n`);
    return { success: true, mock: true };
  }

  try {
    const transporter = getTransporter();
    const info = await transporter.sendMail({
      from: `"Sangguniang Kabataan System" <${user}>`,
      to: Array.isArray(to) ? to.join(", ") : to,
      subject,
      text,
      html
    });

    console.log(`[EMAIL SENT] MessageId: ${info.messageId} to ${to}`);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error(`[EMAIL ERROR] Failed to send to ${to}:`, error.message);
    return { success: false, error: error.message };
  }
}

/**
 * Sends welcome email to resident upon registration.
 */
async function sendWelcomeEmail(toEmail, username) {
  if (!toEmail) return;

  const subject = "Welcome to SK System - Registration Received";
  const text = `Hi ${username},\n\nThank you for registering with the SK System. Your account is currently pending admin review.\n\nYou will receive another email once your registration status is updated by an admin.`;

  const html = `
    <div style="font-family: 'Segoe UI', Helvetica, Arial, sans-serif; background-color: #f4f7f6; padding: 30px; color: #333;">
      <div style="max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 10px; overflow: hidden; box-shadow: 0 4px 15px rgba(0,0,0,0.08);">
        <div style="background: linear-gradient(135deg, #1e3c72 0%, #2a5298 100%); padding: 25px; text-align: center; color: white;">
          <h1 style="margin: 0; font-size: 24px; font-weight: 600;">Sangguniang Kabataan System</h1>
          <p style="margin: 5px 0 0 0; font-size: 14px; opacity: 0.9;">Registration Confirmation</p>
        </div>
        <div style="padding: 30px; line-height: 1.6;">
          <h2 style="color: #1e3c72; margin-top: 0;">Welcome, ${username}!</h2>
          <p>Thank you for submitting your registration with the SK System portal.</p>
          <div style="background-color: #eef4ff; border-left: 4px solid #2a5298; padding: 15px; margin: 20px 0; border-radius: 4px;">
            <p style="margin: 0; font-weight: 600; color: #1e3c72;">Status: Pending Review</p>
            <p style="margin: 5px 0 0 0; font-size: 13px; color: #555;">An SK Admin will review your submitted credentials shortly.</p>
          </div>
          <p>You will be notified via email once your account has been reviewed and approved.</p>
          <hr style="border: none; border-top: 1px solid #eee; margin: 25px 0;" />
          <p style="font-size: 12px; color: #888; text-align: center; margin: 0;">This is an automated notification from the Sangguniang Kabataan (SK) System.</p>
        </div>
      </div>
    </div>
  `;

  return sendEmail({ to: toEmail, subject, html, text });
}

/**
 * Sends approval or rejection email to resident when status changes.
 * approvedStatus: 1 = Approved, 2 = Rejected
 */
async function sendApprovalStatusEmail(toEmail, username, approvedStatus) {
  if (!toEmail) return;

  const isApproved = approvedStatus === 1;
  const isRejected = approvedStatus === 2;

  const subject = isApproved 
    ? "🎉 Account Approved - SK System"
    : isRejected 
    ? "Account Registration Status Update - SK System"
    : "Account Status Update - SK System";

  const text = isApproved
    ? `Hi ${username},\n\nGreat news! Your SK System account has been APPROVED by the admin. You can now log in to access resident services.`
    : `Hi ${username},\n\nYour SK System account registration was reviewed and marked as REJECTED or requires correction. Please contact your SK Admin or re-upload valid credentials.`;

  const headerBg = isApproved
    ? "linear-gradient(135deg, #11998e 0%, #38ef7d 100%)"
    : "linear-gradient(135deg, #eb3349 0%, #f45c43 100%)";

  const badgeColor = isApproved ? "#11998e" : "#eb3349";
  const statusText = isApproved ? "APPROVED" : isRejected ? "REJECTED / REQUIRES ATTENTION" : "PENDING";

  const html = `
    <div style="font-family: 'Segoe UI', Helvetica, Arial, sans-serif; background-color: #f4f7f6; padding: 30px; color: #333;">
      <div style="max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 10px; overflow: hidden; box-shadow: 0 4px 15px rgba(0,0,0,0.08);">
        <div style="background: ${headerBg}; padding: 25px; text-align: center; color: white;">
          <h1 style="margin: 0; font-size: 24px; font-weight: 600;">Sangguniang Kabataan System</h1>
          <p style="margin: 5px 0 0 0; font-size: 14px; opacity: 0.9;">Account Review Result</p>
        </div>
        <div style="padding: 30px; line-height: 1.6;">
          <h2 style="color: #333; margin-top: 0;">Hello, ${username}!</h2>
          <p>Your resident account review status has been updated by the SK Administrator:</p>
          
          <div style="background-color: #f9f9f9; border: 1px solid #e0e0e0; padding: 15px 20px; margin: 20px 0; border-radius: 6px; text-align: center;">
            <span style="display: inline-block; background-color: ${badgeColor}; color: white; padding: 6px 16px; border-radius: 20px; font-weight: bold; font-size: 14px;">
              ${statusText}
            </span>
          </div>

          ${isApproved ? `
            <p>You can now log in to the portal using your registered credentials to view community announcements, request credentials, and access SK programs.</p>
          ` : `
            <p>If you believe this was an error or need to update your submitted identification, please contact your SK Official or log in to check your registration details.</p>
          `}

          <hr style="border: none; border-top: 1px solid #eee; margin: 25px 0;" />
          <p style="font-size: 12px; color: #888; text-align: center; margin: 0;">This is an automated notification from the Sangguniang Kabataan (SK) System.</p>
        </div>
      </div>
    </div>
  `;

  return sendEmail({ to: toEmail, subject, html, text });
}

/**
 * Sends announcement email to single or multiple resident email addresses.
 */
async function sendAnnouncementNotification(emails, title, message) {
  if (!emails || emails.length === 0) {
    console.log("[EMAIL SERVICE] No recipient emails provided for announcement.");
    return { success: true, count: 0 };
  }

  const subject = `📢 SK Announcement: ${title}`;
  const text = `SANGGUNIANG KABATAAN ANNOUNCEMENT\n\nTitle: ${title}\n\n${message}\n\n---\nSK System Portal`;

  const html = `
    <div style="font-family: 'Segoe UI', Helvetica, Arial, sans-serif; background-color: #f4f7f6; padding: 30px; color: #333;">
      <div style="max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 10px; overflow: hidden; box-shadow: 0 4px 15px rgba(0,0,0,0.08);">
        <div style="background: linear-gradient(135deg, #1e3c72 0%, #2a5298 100%); padding: 25px; text-align: center; color: white;">
          <h1 style="margin: 0; font-size: 22px; font-weight: 600;">📢 Community Announcement</h1>
          <p style="margin: 5px 0 0 0; font-size: 13px; opacity: 0.9;">Sangguniang Kabataan Official Update</p>
        </div>
        <div style="padding: 30px; line-height: 1.6;">
          <h2 style="color: #1e3c72; margin-top: 0;">${title}</h2>
          <div style="background-color: #f8fafc; border-left: 4px solid #2a5298; padding: 18px; margin: 20px 0; border-radius: 4px; font-size: 15px; color: #2c3e50; white-space: pre-line;">${message}</div>
          <hr style="border: none; border-top: 1px solid #eee; margin: 25px 0;" />
          <p style="font-size: 12px; color: #888; text-align: center; margin: 0;">Sent via Sangguniang Kabataan (SK) System</p>
        </div>
      </div>
    </div>
  `;

  return sendEmail({ to: emails, subject, html, text });
}

module.exports = {
  sendEmail,
  sendWelcomeEmail,
  sendApprovalStatusEmail,
  sendAnnouncementNotification
};
