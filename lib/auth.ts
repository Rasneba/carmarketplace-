import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

export type DemoRole = "customer" | "dealer" | "admin";
const cookieName = "elm_demo_session";
const secret = new TextEncoder().encode(process.env.AUTH_SECRET || "local-demo-secret-change-in-production");

function demoAuthEnabled() {
  return process.env.NODE_ENV !== "production" || Boolean(process.env.AUTH_SECRET && process.env.ENABLE_DEMO_AUTH === "true");
}

export async function createDemoSession(role: DemoRole) {
  if (!demoAuthEnabled()) throw new Error("Demo authentication is disabled in production.");
  return new SignJWT({ role, demo: true })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(`demo-${role}`)
    .setIssuedAt()
    .setExpirationTime("2h")
    .sign(secret);
}

export async function getDemoSession() {
  if (!demoAuthEnabled()) return null;
  const store = await cookies();
  const token = store.get(cookieName)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret);
    if (payload.demo !== true) return null;
    return { role: payload.role as DemoRole, subject: payload.sub || "" };
  } catch {
    return null;
  }
}

export async function requireDemoRole(...roles: DemoRole[]) {
  const session = await getDemoSession();
  if (!session || !roles.includes(session.role)) return null;
  return session;
}

export { cookieName };
