import { describe, it, expect, afterAll } from "vitest";
import { eq } from "drizzle-orm";
import {
  sanitizeExternalUrl,
  sanitizeText,
  checkRateLimit,
  resetRateLimitForTest,
} from "@/lib/security";
import {
  canUserManageGroup,
  canUserAccessStudent,
  type AuthUser,
} from "@/lib/auth";
import { db, closeDb, users, groups } from "@/db";
import nextConfig from "../../next.config";

describe("OWASP Top 10 Security Controls", () => {
  afterAll(async () => {
    await closeDb();
  });

  it("blocks dangerous URL schemes (XSS / SSRF prevention)", () => {
    expect(sanitizeExternalUrl("javascript:alert(1)")).toBeNull();
    expect(sanitizeExternalUrl("DATA:text/html,<script>alert(1)</script>")).toBeNull();
    expect(sanitizeExternalUrl("vbscript:msgbox(1)")).toBeNull();
    expect(sanitizeExternalUrl("file:///etc/passwd")).toBeNull();
    expect(sanitizeExternalUrl("https://docs.google.com/document/d/123")).toBe(
      "https://docs.google.com/document/d/123"
    );
  });

  it("strips script tags and null bytes from user text", () => {
    const dirty = "Ensayo\0 <script>alert('xss')</script> histórico";
    const clean = sanitizeText(dirty);
    expect(clean).not.toContain("<script>");
    expect(clean).not.toContain("\0");
    expect(clean).toContain("Ensayo");
    expect(clean).toContain("histórico");
  });

  it("enforces rate limiting on sensitive endpoints", () => {
    resetRateLimitForTest("sec-test:");
    for (let i = 0; i < 3; i++) {
      expect(checkRateLimit("sec-test:ip1", 3, 60_000).allowed).toBe(true);
    }
    expect(checkRateLimit("sec-test:ip1", 3, 60_000).allowed).toBe(false);
  });

  it("enforces RBAC and anti-IDOR ownership checks against Postgres", async () => {
    const [studentRow] = await db
      .select()
      .from(users)
      .where(eq(users.email, "estudiante@agora-sociales.edu"))
      .limit(1);
    const [mateoRow] = await db
      .select()
      .from(users)
      .where(eq(users.email, "mateo@agora-sociales.edu"))
      .limit(1);
    const [guardianRow] = await db
      .select()
      .from(users)
      .where(eq(users.email, "acudiente@agora-sociales.edu"))
      .limit(1);
    const [groupRow] = await db.select().from(groups).limit(1);

    const studentUser: AuthUser = {
      id: studentRow.id,
      email: studentRow.email,
      fullName: studentRow.fullName,
      role: "student",
      preferredLocale: "es",
      preferredTheme: "light",
    };

    const guardianUser: AuthUser = {
      id: guardianRow.id,
      email: guardianRow.email,
      fullName: guardianRow.fullName,
      role: "guardian",
      preferredLocale: "es",
      preferredTheme: "light",
    };

    // Student cannot manage a group
    expect(await canUserManageGroup(studentUser, groupRow.id)).toBe(false);
    // Student cannot access another student's records
    expect(await canUserAccessStudent(studentUser, mateoRow.id)).toBe(false);
    // Guardian can access linked student (Camila), NOT unlinked student (Mateo)
    expect(await canUserAccessStudent(guardianUser, studentRow.id)).toBe(true);
    expect(await canUserAccessStudent(guardianUser, mateoRow.id)).toBe(false);
  });

  it("configures hardened HTTP security headers in next.config.ts", async () => {
    const headerRules = await nextConfig.headers?.();
    expect(headerRules).toBeDefined();
    const headers = headerRules?.[0]?.headers ?? [];
    const keys = headers.map((h) => h.key);

    expect(keys).toContain("X-Frame-Options");
    expect(keys).toContain("X-Content-Type-Options");
    expect(keys).toContain("Referrer-Policy");
    expect(keys).toContain("Strict-Transport-Security");
    expect(keys).toContain("Content-Security-Policy");
  });
});
