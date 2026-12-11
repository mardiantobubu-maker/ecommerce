import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST?.trim(),
  port: Number(process.env.SMTP_PORT) || 587,
  secure: process.env.SMTP_SECURE === "true", // false untuk port 587
  auth: {
    user: process.env.SMTP_USER?.trim(),
    pass: process.env.SMTP_PASSWORD?.replace(/\s+/g, "").trim(),
  },
  tls: {
    rejectUnauthorized: false, // Menghindari masalah handshake SSL di beberapa lingkungan cloud
  },
});

export const sendEmail = async ({
  to,
  subject,
  text,
  html,
}: {
  to: string;
  subject: string;
  text?: string;
  html?: string;
}) => {
  try {
    const info = await transporter.sendMail({
      from: `"${(process.env.SMTP_FROM_NAME || "Seragam Sekolah").trim()}" <${process.env.SMTP_USER?.trim()}>`,
      to,
      subject,
      text,
      html,
    });
    return { success: true, info };
  } catch (error) {
    console.error("Error sending email:", error);
    return { success: false, error };
  }
};
