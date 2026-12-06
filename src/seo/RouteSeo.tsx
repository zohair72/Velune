import { useEffect } from "react";
import { useLocation } from "react-router";
import { fetchPublishedProductBySlug } from "../features/products/api";
import { applyMetadata, getPageMetadata, siteOrigin } from "./metadata";

export const RouteSeo = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    let active = true;
    const metadata = getPageMetadata(pathname);
    applyMetadata(metadata);
    const match = /^\/product\/([^/]+)\/?$/.exec(pathname);
    if (match) {
      void (async () => {
        try {
          const product = await fetchPublishedProductBySlug(decodeURIComponent(match[1]));
          if (!active || !product) return;
          const path = `/product/${encodeURIComponent(product.slug)}`;
          applyMetadata({
            title: `${product.name} | Oil-Based Fragrance | Velune`,
            description: (product.description || `Explore ${product.name}, an oil-based fragrance from Velune. View scent notes, size, price and availability.`).slice(0, 160),
            path,
            image: product.image || undefined,
            structuredData: {
              "@context": "https://schema.org",
              "@type": "Product",
              name: product.name,
              description: product.description,
              ...(product.image ? { image: [product.image] } : {}),
              brand: { "@type": "Brand", name: "Velune" },
              offers: {
                "@type": "Offer",
                url: new URL(path, siteOrigin).href,
                priceCurrency: "PKR",
                price: product.price,
                availability: (product.stockQuantity ?? 0) > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
              },
            },
          });
        } catch {
          // Failed or unpublished product lookups retain noindex metadata.
        }
      })();
    }
    return () => { active = false; };
  }, [pathname]);

  return null;
};
