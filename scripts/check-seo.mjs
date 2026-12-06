import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const site = JSON.parse(await readFile("src/seo/pages.json", "utf8"));
const sitemap = await readFile("dist/sitemap.xml", "utf8");
const locations = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1].replace(/&amp;/g, "&"));
assert.ok(locations.length >= Object.keys(site.pages).length);
assert.equal(new Set(locations).size, locations.length, "Sitemap URLs must be unique");
const titles = new Set();
for (const location of locations) {
  const url = new URL(location);
  assert.equal(url.origin, site.origin);
  assert.ok(!/\/(admin|checkout|cauldron|track-order|order-confirmation)(\/|$)/.test(url.pathname));
  const html = await readFile(`dist/${url.pathname === "/" ? "" : `${url.pathname.slice(1)}/`}index.html`, "utf8");
  assert.equal((html.match(/<title>/g) || []).length, 1);
  assert.equal((html.match(/rel="canonical"/g) || []).length, 1);
  assert.ok(html.includes(`href="${location.replace(/&/g, "&amp;")}"`));
  assert.ok(html.includes('name="description"'));
  assert.ok(html.includes('content="index, follow"'));
  assert.ok(html.includes("<h1>"));
  const title = html.match(/<title>(.*?)<\/title>/)[1];
  assert.ok(!titles.has(title), `Duplicate page title: ${title}`);
  titles.add(title);
  if (url.pathname.startsWith("/product/")) {
    const schema = JSON.parse(html.match(/<script id="velune-structured-data" type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    assert.equal(schema["@type"], "Product");
    assert.equal(schema.offers.priceCurrency, "PKR");
    assert.equal(schema.offers.url, location);
    assert.ok(Number.isFinite(schema.offers.price) && schema.offers.price >= 0);
    assert.ok(["https://schema.org/InStock", "https://schema.org/OutOfStock"].includes(schema.offers.availability));
  }
}
assert.ok((await readFile("dist/robots.txt", "utf8")).includes(`Sitemap: ${site.origin}/sitemap.xml`));
const fallback = await readFile("dist/404.html", "utf8");
assert.ok(fallback.includes("noindex, nofollow"));
assert.ok(!fallback.includes('rel="canonical"'));
const config = JSON.parse(await readFile("vercel.json", "utf8"));
assert.equal(config.trailingSlash, false);
assert.ok(!config.cleanUrls, "Google HTML verification files must retain their exact URLs");
assert.ok(config.headers.some((rule) => rule.headers.some((header) => header.key === "X-Robots-Tag" && header.value.includes("noindex"))));
console.log(`SEO checks passed for ${locations.length} generated public pages and the private/unknown route fallback.`);
