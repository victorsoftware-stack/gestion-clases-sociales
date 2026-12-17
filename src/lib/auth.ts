import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { and, eq, gt } from "drizzle-orm";
import {
  db,
  users,
  sessions,
  groups,
  groupEnrollments,
  guardianStudents,
} from "@/db";

export type UserRole = "admin" | "teacher" | "student" | "guardian";

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  preferredLocale: "es" | "en";
  preferredTheme: "light" | "dark" | "system";
}

export const SESSION_COOKIE_NAME = "agora_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (secret && secret.length >= 16) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET must be configured in production");
  }
  return "dev-only-insecure-session-secret-change-in-prod";
}

function hashToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

function signToken(rawToken: string): string {
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(rawToken)
    .digest("hex");
  return `${rawToken}.${sig}`;
}

function verifySignedToken(signedValue: string): string | null {
  const parts = signedValue.split(".");
  if (parts.length !== 2) return null;
  const [rawToken, providedSig] = parts;
  if (!rawToken || !providedSig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(rawToken)
    .digest("hex");

  const bufA = Buffer.from(providedSig, "utf8");
  const bufB = Buffer.from(expectedSig, "utf8");
  if (bufA.length !== bufB.length) return null;
  if (!crypto.timingSafeEqual(bufA, bufB)) return null;

  return rawToken;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function createSession(userId: string): Promise<string> {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await db.insert(sessions).values({
    userId,
    tokenHash,
    expiresAt,
  });

  return signToken(rawToken);
}

export async function setSessionCookie(signedToken: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, signedToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  const existing = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (existing) {
    const raw = verifySignedToken(existing);
    if (raw) {
      await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(raw)));
    }
  }
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getUserFromSignedToken(
  signedValue: string | undefined
): Promise<AuthUser | null> {
  if (!signedValue) return null;
  const rawToken = verifySignedToken(signedValue);
  if (!rawToken) return null;

  const tokenHash = hashToken(rawToken);
  const rows = await db
    .select({
      id: users.id,
      email: users.email,
      fullName: users.fullName,
      role: users.role,
      preferredLocale: users.preferredLocale,
      preferredTheme: users.preferredTheme,
      isActive: users.isActive,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(
      and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, new Date()))
    )
    .limit(1);

  const user = rows[0];
  if (!user || !user.isActive) return null;

  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    preferredLocale: user.preferredLocale,
    preferredTheme: user.preferredTheme,
  };
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const signed = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return getUserFromSignedToken(signed);
}

export async function requireAuth(
  allowedRoles?: UserRole[]
): Promise<{ user: AuthUser } | { error: string; status: number }> {
  const user = await getCurrentUser();
  if (!user) {
    return { error: "UNAUTHORIZED", status: 401 };
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return { error: "FORBIDDEN", status: 403 };
  }
  return { user };
}

// Anti-IDOR Ownership Checks
export async function canUserAccessGroup(
  user: AuthUser,
  groupId: string
): Promise<boolean> {
  if (user.role === "admin") return true;

  if (user.role === "teacher") {
    const owned = await db
      .select({ id: groups.id })
      .from(groups)
      .where(and(eq(groups.id, groupId), eq(groups.teacherId, user.id)))
      .limit(1);
    return owned.length > 0;
  }

  if (user.role === "student") {
    const enrolled = await db
      .select({ id: groupEnrollments.id })
      .from(groupEnrollments)
      .where(
        and(
          eq(groupEnrollments.groupId, groupId),
          eq(groupEnrollments.studentId, user.id)
        )
      )
      .limit(1);
    return enrolled.length > 0;
  }

  if (user.role === "guardian") {
    const linked = await db
      .select({ id: groupEnrollments.id })
      .from(guardianStudents)
      .innerJoin(
        groupEnrollments,
        eq(guardianStudents.studentId, groupEnrollments.studentId)
      )
      .where(
        and(
          eq(guardianStudents.guardianId, user.id),
          eq(groupEnrollments.groupId, groupId)
        )
      )
      .limit(1);
    return linked.length > 0;
  }

  return false;
}

export async function canUserManageGroup(
  user: AuthUser,
  groupId: string
): Promise<boolean> {
  if (user.role === "admin") return true;
  if (user.role !== "teacher") return false;
  const owned = await db
    .select({ id: groups.id })
    .from(groups)
    .where(and(eq(groups.id, groupId), eq(groups.teacherId, user.id)))
    .limit(1);
  return owned.length > 0;
}

export async function canUserAccessStudent(
  user: AuthUser,
  targetStudentId: string
): Promise<boolean> {
  if (user.role === "admin") return true;
  if (user.role === "student") return user.id === targetStudentId;

  if (user.role === "guardian") {
    const linked = await db
      .select({ id: guardianStudents.id })
      .from(guardianStudents)
      .where(
        and(
          eq(guardianStudents.guardianId, user.id),
          eq(guardianStudents.studentId, targetStudentId)
        )
      )
      .limit(1);
    return linked.length > 0;
  }

  if (user.role === "teacher") {
    const taught = await db
      .select({ id: groupEnrollments.id })
      .from(groupEnrollments)
      .innerJoin(groups, eq(groupEnrollments.groupId, groups.id))
      .where(
        and(
          eq(groupEnrollments.studentId, targetStudentId),
          eq(groups.teacherId, user.id)
        )
      )
      .limit(1);
    return taught.length > 0;
  }

  return false;
}
