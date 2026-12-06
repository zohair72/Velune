import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { loadEnv } from "vite";

const site = JSON.parse(await readFile("src/seo/pages.json", "utf8"));
const env = { ...loadEnv("production", process.cwd(), ""), ...process.env };
const template = await readFile("dist/index.html", "utf8");
const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[char]);
const absolute = (path) => new URL(path, site.origin).href;
const entries = Object.entries(site.pages).map(([path, page]) => ({ path, ...page }));
const supabaseUrl = env.VITE_SUPABASE_URL;
const key = env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY;
const products = [];

if (supabaseUrl && key) {
  // Use only the storefront's public key and published products; never a service-role key.
  for (let offset = 0; ; offset += 1000) {
    const url = new URL("/rest/v1/products", supabaseUrl);
    url.search = new URLSearchParams({
      select: "id,name,slug,short_description,price,stock_quantity,image_path,updated_at",
      is_active: "eq.true", order: "id.asc", limit: "1000", offset: String(offset),
    }).toString();
    const response = await fetch(url, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) throw new Error(`SEO catalogue lookup failed (${response.status}).`);
    const rows = await response.json();
    if (!Array.isArray(rows)) throw new Error("SEO catalogue lookup returned invalid data.");
    products.push(...rows);
    if (rows.length < 1000) break;
  }
} else {
  if (env.VERCEL) throw new Error("Supabase public configuration is required to generate production product SEO.");
  console.warn("Supabase public configuration missing: generating static-page SEO only.");
}

for (const product of products) {
  const path = `/product/${encodeURIComponent(product.slug || product.id)}`;
  const image = product.image_path
    ? new URL(`/storage/v1/object/public/product-images/${product.image_path.split("/").map(encodeURIComponent).join("/")}`, supabaseUrl).href
    : undefined;
  entries.push({
    path,
    title: `${product.name} | Oil-Based Fragrance | Velune`,
    heading: product.name,
    description: (product.short_description || `Explore ${product.name}, an oil-based fragrance from Velune. View scent notes, size, price and availability.`).slice(0, 160),
    image,
    updatedAt: product.updated_at,
    structuredData: {
      "@context": "https://schema.org", "@type": "Product",
      name: product.name, description: product.short_description || "",
      ...(image ? { image: [image] } : {}),
      brand: { "@type": "Brand", name: "Velune" },
      offers: {
        "@type": "Offer", url: absolute(path), priceCurrency: "PKR", price: Number(product.price ?? 0),
        availability: Number(product.stock_quantity ?? 0) > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      },
    },
  });
}

const links = Object.entries(site.pages).map(([path, page]) => `<a href="${escape(path)}">${escape(page.heading)}</a>`).join(" | ");
for (const page of entries) {
  const url = absolute(page.path);
  const jsonLd = page.structuredData || (page.path === "/" ? {
    "@context": "https://schema.org", "@type": "Organization", name: "Velune", url: site.origin,
  } : null);
  const head = `<title>${escape(page.title)}</title>
    <meta name="description" content="${escape(page.description)}" />
    <meta name="robots" content="index, follow" />
    <link rel="canonical" href="${escape(url)}" />
    <meta property="og:title" content="${escape(page.title)}" />
    <meta property="og:description" content="${escape(page.description)}" />
    <meta property="og:url" content="${escape(url)}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Velune" />
    <meta name="twitter:card" content="${page.image ? "summary_large_image" : "summary"}" />
    <meta name="twitter:title" content="${escape(page.title)}" />
    <meta name="twitter:description" content="${escape(page.description)}" />
    ${page.image ? `<meta property="og:image" content="${escape(page.image)}" /><meta name="twitter:image" content="${escape(page.image)}" />` : ""}
    ${jsonLd ? `<script id="velune-structured-data" type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, "\\u003c")}</script>` : ""}`;
  const catalogue = ["/", "/shop"].includes(page.path)
    ? `<ul>${products.map((product) => `<li><a href="/product/${escape(encodeURIComponent(product.slug || product.id))}">${escape(product.name)}</a></li>`).join("")}</ul>`
    : "";
  // React replaces this public summary on startup; it remains useful without JavaScript.
  const summary = `<main class="min-h-screen bg-[#1A1817] px-6 py-20 text-[#F4EFE6]"><nav>${links}</nav><h1>${escape(page.heading)}</h1><p>${escape(page.description)}</p>${catalogue}</main>`;
  const html = template.replace(/<title>[\s\S]*?<\/title>/, head).replace('<div id="root"></div>', `<div id="root">${summary}</div>`);
  const target = resolve("dist", page.path === "/" ? "index.html" : `${page.path.slice(1)}/index.html`);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, html);
}

// The SPA fallback must not inherit the homepage canonical or indexability.
await writeFile("dist/404.html", template.replace(/<title>[\s\S]*?<\/title>/,
  '<title>Page Not Found | Velune</title><meta name="robots" content="noindex, nofollow" />'));
await writeFile("dist/robots.txt", `User-agent: *\nAllow: /\n\nSitemap: ${site.origin}/sitemap.xml\n`);
await writeFile("dist/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.map((page) => `  <url><loc>${escape(absolute(page.path))}</loc>${page.updatedAt ? `<lastmod>${escape(page.updatedAt)}</lastmod>` : ""}</url>`).join("\n")}\n</urlset>\n`);
console.log(`Generated SEO HTML for ${entries.length} pages, sitemap.xml and robots.txt.`);
