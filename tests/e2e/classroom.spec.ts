import { test, expect } from "@playwright/test";

test.describe("Ágora Atlas E2E Critical Flows", () => {
  test("supports ES/EN i18n toggle, Light/Dark mode, and responsive layout", async ({
    page,
  }) => {
    await page.goto("/");

    // Switch to English
    await page.getByTestId("lang-en").click();
    await expect(page.getByText("Welcome to Agora Atlas")).toBeVisible();

    // Switch back to Spanish
    await page.getByTestId("lang-es").click();
    await expect(page.getByText("Bienvenido a Ágora Atlas")).toBeVisible();

    // Toggle Dark Mode
    const html = page.locator("html");
    const wasDark = await html.evaluate((el) => el.classList.contains("dark"));
    await page.getByTestId("theme-toggle").click();
    const isDarkNow = await html.evaluate((el) =>
      el.classList.contains("dark")
    );
    expect(isDarkNow).toBe(!wasDark);

    // Mobile responsive check
    await page.setViewportSize({ width: 375, height: 812 });
    await expect(page.getByTestId("login-submit")).toBeVisible();
  });

  test("teacher login, session creation, and student view flow", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByTestId("lang-es").click();

    // Login as Teacher
    await page.getByTestId("demo-teacher").click();
    await page.getByTestId("login-submit").click();
    await expect(page.getByText("Panel Académico")).toBeVisible({
      timeout: 15000,
    });

    // Navigate to Sessions and create a new session
    await page.getByTestId("nav-sessions").click();
    await expect(
      page.getByText("Centralismo vs. Federalismo: El dilema de la Primera República")
    ).toBeVisible({ timeout: 15000 });
    await page.getByTestId("new-session-btn").click();
    const uniqueTitle = `Sesión E2E Constitución ${Date.now()}`;
    await page.getByTestId("session-title-es").fill(uniqueTitle);
    await page
      .getByTestId("session-objectives-es")
      .fill("Analizar derechos fundamentales en la Constitución de 1991.");
    await page
      .getByTestId("session-guide-es")
      .fill("Leer artículos 1 al 10 y debatir en clase.");
    await page.getByTestId("save-session-btn").click();
    await expect(page.getByText(uniqueTitle)).toBeVisible({ timeout: 10000 });

    // Logout and login as Student
    await page.getByTestId("logout-btn").click();
    await page.getByTestId("demo-student").click();
    await page.getByTestId("login-submit").click();
    await expect(page.getByText("Panel Académico")).toBeVisible({
      timeout: 15000,
    });

    await page.getByTestId("nav-sessions").click();
    await expect(page.getByText(uniqueTitle)).toBeVisible({ timeout: 10000 });
  });
});
