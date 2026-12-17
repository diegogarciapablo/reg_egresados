import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config();
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });

function required(name, fallback) {
  const value = process.env[name] ?? fallback;
  if (value === undefined) {
    throw new Error(`Falta la variable de entorno: ${name}`);
  }
  return value;
}

const nodeEnv = required("NODE_ENV", "development");
const sessionSecret = required("SESSION_SECRET");

if (
  nodeEnv === "production" &&
  (sessionSecret.length < 32 || /^(?:cambia|reemplaza)/i.test(sessionSecret))
) {
  throw new Error("En produccion SESSION_SECRET debe tener al menos 32 caracteres aleatorios.");
}

export const env = {
  port: Number(required("PORT", "3000")),
  nodeEnv,
  sessionSecret,
  trustProxy: process.env.TRUST_PROXY === "true",
  cookieSecure: process.env.COOKIE_SECURE === "true",
  corsOrigin: process.env.CORS_ORIGIN || false,
  frontendUrl: String(process.env.FRONTEND_URL || "http://localhost:8084").replace(/\/+$/, ""),
  googleSiteVerification: process.env.GOOGLE_SITE_VERIFICATION || "",
  ga4MeasurementId: /^G-[A-Z0-9]{4,20}$/i.test(String(process.env.GA4_MEASUREMENT_ID || "").trim())
    ? String(process.env.GA4_MEASUREMENT_ID).trim().toUpperCase()
    : "",
  smtp: {
    host: process.env.SMTP_HOST || "",
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === "true",
    user: process.env.SMTP_USER || "",
    pass: process.env.SMTP_PASS || "",
    from: process.env.SMTP_FROM || "Directorio Egresados UAJMS <no-reply@uajms.edu.bo>",
  },
  webPush: {
    publicKey: process.env.VAPID_PUBLIC_KEY || "",
    privateKey: process.env.VAPID_PRIVATE_KEY || "",
    subject: process.env.VAPID_SUBJECT || "mailto:informatica@uajms.edu.bo",
  },
  db: {
    host: required("DB_HOST", "localhost"),
    port: Number(required("DB_PORT", "5432")),
    user: required("DB_USER"),
    password: required("DB_PASSWORD"),
    database: required("DB_NAME"),
  },
};
