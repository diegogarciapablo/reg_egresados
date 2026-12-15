import bcrypt from "bcrypt";
import { z } from "zod";
import { withTransaction, pool } from "../src/config/database.js";

async function createAdmin() {
  const email = z.email().parse(process.env.ADMIN_EMAIL?.trim().toLowerCase());
  const password = process.env.ADMIN_PASSWORD ?? "";
  if (password.length < 12 || Buffer.byteLength(password) > 72) {
    throw new Error("ADMIN_PASSWORD debe tener al menos 12 caracteres y hasta 72 bytes.");
  }
  const hash = await bcrypt.hash(password, 12);
  const created = await withTransaction(async client => {
    const { rows: [account] } = await client.query(
      `INSERT INTO users (email, password_hash, role, is_active, email_verified, terms_accepted_at)
       VALUES ($1, $2, 'admin', TRUE, TRUE, NOW()) ON CONFLICT (email) DO NOTHING RETURNING id`, [email, hash]);
    if (!account) return false;
    await client.query(
      `INSERT INTO graduates
        (user_id, registration_code, first_name, last_name, graduation_year, visibility, moderation_status)
       VALUES ($1, $2, 'Administrador', 'Sistema', $3, 'private', 'approved')`,
      [account.id, "EG-ADMIN-" + account.id.slice(0, 8), new Date().getUTCFullYear()]);
    return true;
  });
  console.info(created ? "Cuenta inicial de Gestión creada." : "El correo ya está registrado. Se conservó la cuenta.");
}

createAdmin().catch(error => {
  console.error("No se pudo crear la cuenta inicial de Gestión. Revisa ADMIN_EMAIL y ADMIN_PASSWORD.", error.code ?? error.name);
  process.exitCode = 1;
}).finally(() => pool.end());
