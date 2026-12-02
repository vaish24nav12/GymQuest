import { expect, test, type Page } from "@playwright/test";

const STORAGE_KEY = "gymquest-demo-v1";
const SEED_KEY = "__gq_seed";
const QUEUE_DB = "gymquest-sync";

const baseUser = {
  id: "user-a",
  username: "Ada",
  email: "ada@example.com",
  joinedAt: "2026-01-01T00:00:00.000Z",
  totalXp: 0,
  bio: "",
  avatar: {
    style: "c-style-1",
    outfit: "c-outfit-1",
    accessory: "c-acc-1",
    aura: "c-aura-1",
    expression: "e-calm",
    backdrop: "b-dusk",
    theme: "midnight",
  },
};

type QueueOp = { id: string; type: string; userId?: string; attempts?: number };

type CloudMock = { posts: string[]; gets: string[]; failPosts: boolean };

/**
 * Seed the persisted Zustand state. An init script re-applies the seed on every
 * navigation, so a reload cannot be clobbered by an in-flight write from the
 * previous document.
 */
async function installSeedOverride(page: Page) {
  await page.addInitScript(
    ([seedKey, storageKey]: [string, string]) => {
      const seed = window.localStorage.getItem(seedKey);
      if (seed) window.localStorage.setItem(storageKey, seed);
    },
    [SEED_KEY, STORAGE_KEY],
  );
}

async function seedState(page: Page, state: Record<string, unknown>) {
  const payload = JSON.stringify({ state, version: 2 });
  await page.evaluate(
    ([seedKey, storageKey, value]: [string, string, string]) => {
      window.localStorage.setItem(seedKey, value);
      window.localStorage.setItem(storageKey, value);
    },
    [SEED_KEY, STORAGE_KEY, payload],
  );
  await page.reload();
}

/** Fulfil every API call so cloud hydration and queue draining are observable. */
async function mockCloud(page: Page): Promise<CloudMock> {
  const mock: CloudMock = { posts: [], gets: [], failPosts: true };
  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (request.method() !== "GET") {
      mock.posts.push(path);
      if (mock.failPosts) {
        await route.abort("failed");
        return;
      }
      await route.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true}' });
      return;
    }
    mock.gets.push(path);
    const body =
      path === "/api/saved-exercises"
        ? { saved: [] }
        : path === "/api/preferences"
          ? { preferences: null }
          : path === "/api/routines"
            ? { routines: [] }
            : path === "/api/workout-sessions"
              ? { sessions: [], nextOffset: null }
              : path === "/api/exercise-history"
                ? { history: [], nextOffset: null }
                : { quests: [] };
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
  });
  return mock;
}

/** Read the durable IndexedDB queue from the page. */
async function readQueue(page: Page): Promise<QueueOp[]> {
  return page.evaluate(
    (dbName) =>
      new Promise<QueueOp[]>((resolve) => {
        let settled = false;
        const done = (value: QueueOp[]) => {
          if (!settled) {
            settled = true;
            resolve(value);
          }
        };
        try {
          const open = indexedDB.open(dbName, 1);
          open.onupgradeneeded = () => {
            const db = open.result;
            if (!db.objectStoreNames.contains("operations")) {
              db.createObjectStore("operations", { keyPath: "id" });
            }
          };
          open.onsuccess = () => {
            const db = open.result;
            try {
              const all = db.transaction("operations", "readonly").objectStore("operations").getAll();
              all.onsuccess = () => done(all.result as QueueOp[]);
              all.onerror = () => done([]);
            } catch {
              done([]);
            }
          };
          open.onerror = () => done([]);
        } catch {
          done([]);
        }
      }),
    QUEUE_DB,
  );
}

async function openWorkoutsAsUserA(page: Page, cloud: CloudMock) {
  await installSeedOverride(page);
  await page.goto("/workouts");
  await seedState(page, { isAuthenticated: true, isDemo: false, user: baseUser });
  // Let the module-level startup drain fire before the test acts.
  await page.waitForTimeout(2_500);
  return cloud;
}

async function logOneSetAndFail(page: Page) {
  const upload = page.waitForRequest(
    (request) => request.url().includes("/api/exercise-history") && request.method() === "POST",
    { timeout: 20_000 },
  );
  await page.getByRole("button", { name: "Log set" }).click();
  await upload;
  await expect.poll(async () => (await readQueue(page)).length, { timeout: 20_000 }).toBeGreaterThan(0);
  await expect
    .poll(async () => (await readQueue(page)).every((op) => (op.attempts ?? 0) >= 1), { timeout: 20_000 })
    .toBe(true);
}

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
    await page.getByRole("tab", { name: /Accessibility/i }).click();
    await expect(page.getByText(/Theme/i).first()).toBeVisible();
  });

  test("auth page renders demo mode", async ({ page }) => {
    await page.goto("/auth");
    await expect(page.getByRole("heading", { name: /Demo Mode/i })).toBeVisible();
  });
});

test.describe("GymQuest synchronisation lifecycle", () => {
  test("persisted workout history survives a reload", async ({ page }) => {
    await installSeedOverride(page);
    await page.goto("/workouts");
    await seedState(page, {
      isAuthenticated: true,
      isDemo: true,
      workoutSessions: [
        {
          id: "seed-session",
          startedAt: "2026-11-01T10:00:00.000Z",
          endedAt: "2026-11-01T10:20:00.000Z",
          planName: "Evening Strength",
          sets: [
            {
              id: "seed-set-1",
              exerciseId: "goblet-squat",
              exerciseName: "Goblet Squat",
              setNumber: 1,
              reps: 7,
              weight: 20,
              restSeconds: 90,
              completedAt: "2026-11-01T10:05:00.000Z",
            },
          ],
        },
      ],
    });
    await expect(page.getByText(/7 reps/).first()).toBeVisible();
    await page.reload();
    await expect(page.getByText(/7 reps/).first()).toBeVisible();
  });

  test("persisted routines survive a reload", async ({ page }) => {
    await installSeedOverride(page);
    await page.goto("/workouts?tab=plans");
    await seedState(page, {
      isAuthenticated: true,
      isDemo: true,
      workoutPlans: [
        {
          id: "custom-evening",
          name: "Evening Strength",
          goal: "strength",
          custom: true,
          createdAt: "2026-11-01T00:00:00.000Z",
          days: [
            {
              name: "Day 1",
              exercises: [{ exerciseId: "goblet-squat", sets: 3, reps: 8, restSeconds: 90 }],
            },
          ],
        },
      ],
    });
    const persisted = await page.evaluate(() => {
      const raw = window.localStorage.getItem("gymquest-demo-v1");
      if (!raw) return null;
      const plans = JSON.parse(raw)?.state?.workoutPlans;
      return Array.isArray(plans) ? plans.map((p: { name: string }) => p.name) : null;
    });
    expect(persisted).toContain("Evening Strength");
    await page.reload();
    const after = await page.evaluate(() => {
      const raw = window.localStorage.getItem("gymquest-demo-v1");
      if (!raw) return null;
      const plans = JSON.parse(raw)?.state?.workoutPlans;
      return Array.isArray(plans) ? plans.map((p: { name: string }) => p.name) : null;
    });
    expect(after).toContain("Evening Strength");
  });

  test("hydrates from the cloud and uploads a logged set", async ({ page }) => {
    const cloud = await mockCloud(page);
    cloud.failPosts = false;
    await openWorkoutsAsUserA(page, cloud);

    const upload = page.waitForRequest(
      (request) => request.url().includes("/api/exercise-history") && request.method() === "POST",
      { timeout: 20_000 },
    );
    await page.getByRole("button", { name: "Log set" }).click();
    await upload;
    await expect.poll(async () => (await readQueue(page)).length, { timeout: 20_000 }).toBe(0);

    expect(cloud.gets).toContain("/api/workout-sessions");
    expect(cloud.gets).toContain("/api/exercise-history");
    expect(cloud.gets).toContain("/api/saved-exercises");
    expect(cloud.gets).toContain("/api/preferences");
    expect(cloud.gets).toContain("/api/routines");
    expect(cloud.posts).toContain("/api/workout-sessions");
    expect(cloud.posts).toContain("/api/exercise-history");
  });

  test("a failed upload stays queued for the owning account", async ({ page }) => {
    const cloud = await mockCloud(page);
    await openWorkoutsAsUserA(page, cloud);
    await logOneSetAndFail(page);

    const queue = await readQueue(page);
    expect(queue.length).toBeGreaterThan(0);
    expect(queue.every((op) => op.userId === "user-a")).toBe(true);
    expect(queue.some((op) => (op.attempts ?? 0) >= 1)).toBe(true);
  });

  test("signing out parks queued work instead of deleting it", async ({ page }) => {
    const cloud = await mockCloud(page);
    await openWorkoutsAsUserA(page, cloud);
    await logOneSetAndFail(page);
    const before = (await readQueue(page)).map((op) => op.id).sort();
    expect(before.length).toBeGreaterThan(0);

    await page.goto("/settings");
    await page.getByRole("tab", { name: /Account/i }).click();
    await page.getByRole("button", { name: "Sign out" }).first().click();
    await page.getByRole("dialog").getByRole("button", { name: "Sign out" }).click();

    await expect
      .poll(async () => (await readQueue(page)).map((op) => op.id).sort(), { timeout: 10_000 })
      .toEqual(before);
    const signedOut = await page.evaluate((key) => {
      const raw = window.localStorage.getItem(key);
      return raw ? Boolean(JSON.parse(raw)?.state?.isAuthenticated) : true;
    }, STORAGE_KEY);
    expect(signedOut).toBe(false);
  });

  test("switching accounts never runs the parked account's operations", async ({ page }) => {
    const cloud = await mockCloud(page);
    await openWorkoutsAsUserA(page, cloud);
    await logOneSetAndFail(page);
    const parked = await readQueue(page);
    const postsBefore = cloud.posts.length;

    await seedState(page, {
      isAuthenticated: true,
      isDemo: false,
      user: { ...baseUser, id: "user-b", username: "Bo", email: "bo@example.com" },
    });
    await page.waitForTimeout(3_000);

    const after = await readQueue(page);
    expect(after.map((op) => op.id).sort()).toEqual(parked.map((op) => op.id).sort());
    expect(after.every((op) => op.userId === "user-a")).toBe(true);
    expect(after.map((op) => op.attempts)).toEqual(parked.map((op) => op.attempts));
    expect(cloud.posts.length).toBe(postsBefore);
  });

  test("retries a failed upload after the backoff window", async ({ page }) => {
    const cloud = await mockCloud(page);
    await openWorkoutsAsUserA(page, cloud);
    await logOneSetAndFail(page);
    expect((await readQueue(page)).length).toBeGreaterThan(0);

    cloud.failPosts = false;
    await page.waitForTimeout(2_300);
    await page.evaluate(() => window.dispatchEvent(new Event("online")));

    await expect.poll(async () => (await readQueue(page)).length, { timeout: 20_000 }).toBe(0);
    expect(cloud.posts).toContain("/api/exercise-history");
  });
});
