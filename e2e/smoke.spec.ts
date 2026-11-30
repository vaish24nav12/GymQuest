import { expect, test } from "@playwright/test";

test.describe("GymQuest smoke", () => {
  test("home renders", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/");
    await expect(page).toHaveTitle(/GymQuest/);
    expect(errors).toEqual([]);
  });

  test("exercises page renders", async ({ page }) => {
    await page.goto("/exercises");
    await expect(page.getByText(/Exercises/i).first()).toBeVisible();
  });

  test("exercise detail renders", async ({ page }) => {
    await page.goto("/exercises/goblet-squat");
    await expect(page.getByRole("heading", { name: /Goblet Squat/i })).toBeVisible();
  });

  test("settings renders theme selector", async ({ page }) => {
    await page.goto("/settings");
    await expect(page.getByText(/Theme/i)).toBeVisible();
  });

  test("auth page renders demo mode", async ({ page }) => {
    await page.goto("/auth");
    await expect(page.getByText(/Demo Mode/i)).toBeVisible();
  });
});