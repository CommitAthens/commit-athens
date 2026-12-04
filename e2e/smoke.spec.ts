import { expect, test } from "@playwright/test";

// Spec acceptance test, automated part: dashboard -> phone upload -> processing -> 3D viewer -> game.
const FRAME =
  "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=";

test("phone upload turns into a playable 3D view", async ({
  page,
  request,
}) => {
  await page.goto("/");

  const qr = page.getByTestId("qr");
  await expect(qr).toBeVisible();
  const sessionId = await qr.getAttribute("data-session-id");
  expect(sessionId).toBeTruthy();

  // What the phone's capture page sends.
  const res = await request.post(`/api/sessions/${sessionId}/frames`, {
    data: { frames: [FRAME, FRAME] },
  });
  expect(res.ok()).toBe(true);

  await expect(page.getByTestId("processing")).toBeVisible();
  await expect(page.getByTestId("playground")).toBeVisible({ timeout: 10_000 });
  await expect(page.getByTestId("viewer-canvas")).toBeVisible();

  await page.getByRole("button", { name: "Play" }).click();
  await expect(page.getByTestId("game-ring")).toBeVisible();
  await expect(page.getByTestId("game-score")).toHaveText("★ 0");
});

test("capture page with an unknown session shows an error", async ({ page }) => {
  await page.goto("/capture?s=abc123");
  await expect(page.getByText("Couldn't connect")).toBeVisible();
});
