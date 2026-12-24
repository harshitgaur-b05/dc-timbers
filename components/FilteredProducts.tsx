"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import ProductCard from "@/components/ProductCard";

// Different spellings saved on products that mean the same subcategory
const ALIASES: Record<string, string> = { "panel fencing": "fence panel" };

// Ignores case, extra spaces and a trailing "s" ("Fence Panel" = "Fence Panels")
const toKey = (value: string) => {
  const key = value.trim().toLowerCase().replace(/s$/, "");
  return ALIASES[key] || key;
};

interface Props {
  products: any[];
  /** Set on a category page to show its subcategory buttons */
  basePath?: string;
}

export default function FilteredProducts(props: Props) {
  // useSearchParams needs a Suspense boundary on statically rendered pages
  return (
    <Suspense fallback={<View {...props} selected="" />}>
      <FromUrl {...props} />
    </Suspense>
  );
}

function FromUrl(props: Props) {
  const searchParams = useSearchParams();
  const selected = searchParams.get(props.basePath ? "subcategory" : "category") || "";
  return <View {...props} selected={selected} />;
}

function View({ products, basePath, selected }: Props & { selected: string }) {
  const field = basePath ? "subcategory" : "category";
  const selectedKey = toKey(selected);
  const visible = selected
    ? products.filter((p) => toKey(p[field] || "") === selectedKey)
    : products;

  // One button per subcategory, even if it is spelled more than one way
  const subcategories = new Map<string, string>();
  if (basePath) {
    for (const p of products) {
      if (p.subcategory && !subcategories.has(toKey(p.subcategory))) {
        subcategories.set(toKey(p.subcategory), p.subcategory);
      }
    }
  }

  const chip = (label: string, href: string, active: boolean) => (
    <a
      key={href}
      href={href}
      // Only the filter changes, so update the URL without reloading the page
      onClick={(e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        window.history.pushState(null, "", href);
      }}
      aria-current={active ? "page" : undefined}
      className="px-3 py-1 text-xs font-bold uppercase border"
      style={{
        fontFamily: "var(--font-headline)",
        borderColor: "var(--color-primary)",
        backgroundColor: active ? "var(--color-primary)" : "var(--color-surface-container)",
        color: active ? "#fff" : "var(--color-primary)",
      }}
    >
      {label}
    </a>
  );

  return (
    <>
      {basePath && subcategories.size > 0 && (
        <div className="flex flex-wrap gap-2 mb-10 pb-6 border-b" style={{ borderColor: "rgba(128,117,109,0.2)" }}>
          {chip("All", basePath, !selected)}
          {Array.from(subcategories, ([key, label]) =>
            chip(label, `${basePath}?subcategory=${encodeURIComponent(label)}`, key === selectedKey)
          )}
        </div>
      )}

      {selected && (
        <p className="mb-6 text-sm font-bold uppercase" style={{ fontFamily: "var(--font-headline)", color: "var(--color-primary)" }}>
          {selected}: {visible.length} {visible.length === 1 ? "product" : "products"}
        </p>
      )}

      {visible.length === 0 ? (
        <div className="border-2 p-12 text-center" style={{ borderColor: "var(--color-primary)", backgroundColor: "var(--color-surface)" }}>
          <p className="opacity-70">Products coming soon. Contact a depot for stock availability.</p>
          <Link href={basePath || "/products"} className="inline-block mt-4 mr-4 text-sm font-bold uppercase underline">
            View all
          </Link>
          <Link href="/contact" className="inline-block mt-4 text-sm font-bold uppercase underline">
            Contact Depot
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {visible.map((p) => (
            <ProductCard key={p._id} product_name={p.product_name} category={p.category} categorySlug={p.categorySlug} slug={p.slug} description={p.description} image={p.image} variants={p.variants || []} />
          ))}
        </div>
      )}
    </>
  );
}
