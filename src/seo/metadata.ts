import site from "./pages.json";

export type SeoMetadata = {
  title: string;
  description: string;
  path: string;
  noindex?: boolean;
  image?: string;
  structuredData?: Record<string, unknown>;
};

export const siteOrigin = site.origin;

export const getPageMetadata = (pathname: string): SeoMetadata => {
  const path = pathname.replace(/\/+$/, "") || "/";
  const page = site.pages[path as keyof typeof site.pages];
  if (page) return {
    ...page,
    path,
    ...(path === "/" ? { structuredData: {
      "@context": "https://schema.org", "@type": "Organization", name: "Velune", url: siteOrigin,
    } } : {}),
  };

  const title = path.startsWith("/admin") ? "Admin"
    : path === "/cauldron" ? "Your Cauldron"
    : path === "/checkout" ? "Checkout"
    : path === "/track-order" ? "Track Your Order"
    : path.startsWith("/order-confirmation/") ? "Order Confirmation"
    : path.startsWith("/product/") ? "Fragrance Details" : "Page Not Found";
  return {
    title: `${title} | Velune`,
    description: "Velune oil-based fragrances and order support.",
    path,
    noindex: true,
  };
};

export const applyMetadata = (metadata: SeoMetadata) => {
  document.title = metadata.title;
  const setMeta = (key: string, content: string, property = false) => {
    const attribute = property ? "property" : "name";
    let element = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
    if (!element) {
      element = document.createElement("meta");
      element.setAttribute(attribute, key);
      document.head.append(element);
    }
    element.content = content;
  };
  const url = new URL(metadata.path, siteOrigin).href;
  setMeta("description", metadata.description);
  setMeta("robots", metadata.noindex ? "noindex, nofollow" : "index, follow");
  setMeta("og:title", metadata.title, true);
  setMeta("og:description", metadata.description, true);
  setMeta("og:url", url, true);
  setMeta("og:type", "website", true);
  setMeta("og:site_name", "Velune", true);
  setMeta("twitter:card", metadata.image ? "summary_large_image" : "summary");
  setMeta("twitter:title", metadata.title);
  setMeta("twitter:description", metadata.description);
  if (metadata.image) {
    setMeta("og:image", metadata.image, true);
    setMeta("twitter:image", metadata.image);
  } else {
    document.head.querySelector('meta[property="og:image"]')?.remove();
    document.head.querySelector('meta[name="twitter:image"]')?.remove();
  }
  let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement("link");
    canonical.rel = "canonical";
    document.head.append(canonical);
  }
  canonical.href = url;
  document.getElementById("velune-structured-data")?.remove();
  if (metadata.structuredData && !metadata.noindex) {
    const script = document.createElement("script");
    script.id = "velune-structured-data";
    script.type = "application/ld+json";
    script.textContent = JSON.stringify(metadata.structuredData).replace(/</g, "\\u003c");
    document.head.append(script);
  }
};
