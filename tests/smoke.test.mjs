// Browser-free production smoke test (owner order 2026-12-10: no non-production headless browsers).
// Fetches the live site over plain HTTP: every URL in the sitemap must answer 200 with HTML that
// carries the site title and one <h1>. It checks what is deployed, not a local build.
// Run: npm test    (SITE_URL overrides the default production origin)
import { test } from "node:test";
import assert from "node:assert/strict";

const SITE = (process.env.SITE_URL || "https://abentertainment.com.au").replace(/\/$/, "");

async function get(url) {
  const res = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(20000) });
  return { status: res.status, type: res.headers.get("content-type") || "", body: await res.text() };
}

test("robots.txt and sitemap.xml are served", async () => {
  assert.equal((await get(`${SITE}/robots.txt`)).status, 200);
  const sitemap = await get(`${SITE}/sitemap.xml`);
  assert.equal(sitemap.status, 200);
  assert.match(sitemap.body, /<urlset/);
});

test("every sitemap page answers 200 with the site title and a heading", async () => {
  const { body } = await get(`${SITE}/sitemap.xml`);
  const urls = [...body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
  assert.ok(urls.length >= 5, `sitemap lists ${urls.length} URLs`);
  const failures = [];
  for (const url of urls) {
    const page = await get(url);
    if (page.status !== 200) failures.push(`${url} -> ${page.status}`);
    else if (!page.type.includes("text/html")) failures.push(`${url} -> ${page.type}`);
    else if (!/<title>[^<]*AB Entertainment[^<]*<\/title>/i.test(page.body)) failures.push(`${url} -> no site title`);
    else if (!/<h1[\s>]/i.test(page.body)) failures.push(`${url} -> no <h1>`);
  }
  assert.deepEqual(failures, []);
});

test("an unknown path is a 404, not a soft 200", async () => {
  assert.equal((await get(`${SITE}/definitely-not-a-page-${Date.now()}`)).status, 404);
});
