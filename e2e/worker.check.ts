import { expect, test } from "./helpers";

// Only in the runtime of Cloudflare (playwright.worker.config.ts): with Node there is no Worker.

for (const path of ["/api/push", "/api/receipts/scan"]) {
  test(`the Worker answers ${path} without waking up Next.js`, async ({ request }) => {
    const answer = await request.post(path);
    expect(answer.status()).toBe(401);
    expect(await answer.json()).toEqual({ error: "session_expired" });
    expect(answer.headers()).toMatchObject({
      "cache-control": "no-store",
      "strict-transport-security": "max-age=63072000; includeSubDomains",
      "x-content-type-options": "nosniff",
    });
    // Next.js puts the policy of next.config.ts in everything it answers.
    expect(answer.headers()).not.toHaveProperty("content-security-policy");

    // Anything but a POST is still for Next.js.
    expect((await request.get(path)).status()).toBe(405);
  });
}

test("the screens come from Next.js with their policy", async ({ request }) => {
  const answer = await request.get("/planes");
  expect(answer.status()).toBe(200);
  expect(answer.headers()["content-security-policy"]).toContain("default-src 'self'");
});
