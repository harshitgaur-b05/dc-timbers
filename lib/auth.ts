import jwt from "jsonwebtoken";
import { cookies } from "next/headers";

const COOKIE_NAME = "dctimbers_admin_session";

export interface AdminPayload {
  userId: string;
  email: string;
  role: string;
}

/** There is deliberately no fallback: a missing secret must stop logins. */
function getSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is not set");
  return secret;
}

export function signAdminToken(payload: AdminPayload): string {
  return jwt.sign(payload, getSecret(), { expiresIn: "7d" });
}

export function verifyAdminToken(token: string): AdminPayload | null {
  const secret = getSecret();
  try {
    return jwt.verify(token, secret) as AdminPayload;
  } catch {
    return null;
  }
}

export async function getAdminSession(): Promise<AdminPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;
  return verifyAdminToken(token);
}

export { COOKIE_NAME };
