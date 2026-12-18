import { SignJWT, jwtVerify, errors as joseErrors } from "jose";
import { cookies } from "next/headers";
import { cache } from "react";
import { query, table, transaction } from "@/lib/db";
import type { Actor, MarketplaceRole } from "@/lib/actor";

export type DemoRole = MarketplaceRole;
export type DemoSession = Actor & { name: string; email: string };
const cookieName = "elm_demo_session";
const roles: DemoRole[] = ["customer", "dealer", "admin"];
const secret = new TextEncoder().encode(process.env.AUTH_SECRET || "local-demo-secret-change-in-production");

function demoAuthEnabled() {
  return process.env.NODE_ENV !== "production" || Boolean(process.env.AUTH_SECRET && process.env.ENABLE_DEMO_AUTH === "true");
}

async function ensureDemoUser(role: DemoRole) {
  const id = `demo-${role}`;
  const name = `Demo ${role[0].toUpperCase()}${role.slice(1)}`;
  await transaction(async (executor) => {
    await executor.query(
      `INSERT INTO ${table("users")} (id,email,name,role,status,is_demo) VALUES ($1,$2,$3,$4,'Active',true) ON CONFLICT (id) DO NOTHING`,
      [id, `${role}@example.com`, name, role],
    );
    if (role === "dealer") {
      await executor.query(
        `INSERT INTO ${table("sellers")} (id,user_id,name,kind,verified,phone,whatsapp,email,area,initials,status)
         VALUES ('seller-bole',$1,'Bole Motors','Dealership',true,'+251911000000','251911000000','dealer@example.com','Bole · Addis Ababa','BM','Approved') ON CONFLICT (id) DO NOTHING`,
        [id],
      );
    }
  });
  const result = await query<{ role: DemoRole; status: string }>(`SELECT role,status FROM ${table("users")} WHERE id=$1`, [id]);
  const user = result.rows[0];
  if (!user || user.status !== "Active" || user.role !== role) throw new Error("This demo identity is not active.");
}

export async function createDemoSession(role: DemoRole) {
  if (!demoAuthEnabled()) throw new Error("Demo authentication is disabled in production.");
  await ensureDemoUser(role);
  return new SignJWT({ role, demo: true })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(`demo-${role}`)
    .setIssuedAt()
    .setExpirationTime("2h")
    .sign(secret);
}

export const getDemoSession = cache(async (): Promise<DemoSession | null> => {
  if (!demoAuthEnabled()) return null;
  const store = await cookies();
  const token = store.get(cookieName)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret);
    const role = payload.role as DemoRole;
    if (payload.demo !== true || !roles.includes(role) || !payload.sub) return null;
    const result = await query<{ role: DemoRole; status: string; name: string; email: string }>(
      `SELECT role,status,name,email FROM ${table("users")} WHERE id=$1`,
      [payload.sub],
    );
    const user = result.rows[0];
    if (!user || user.status !== "Active" || user.role !== role) return null;
    return { role: user.role, subject: payload.sub, name: user.name, email: user.email, demo: true };
  } catch (error) {
    if (error instanceof joseErrors.JOSEError) return null;
    throw error;
  }
});

export async function requireDemoRole(...roles: DemoRole[]) {
  const session = await getDemoSession();
  if (!session || !roles.includes(session.role)) return null;
  return session;
}

export { cookieName };
