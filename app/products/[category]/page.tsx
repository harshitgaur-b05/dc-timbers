import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import FilteredProducts from "@/components/FilteredProducts";
import { connectDB } from "@/lib/mongodb";
import Product from "@/models/Product";

type Params = { params: Promise<{ category: string }> };

export async function generateStaticParams() {
  try {
    const conn = await connectDB();
    if (!conn) return [];
    const categories = await Product.distinct("categorySlug");
    return categories.map((category) => ({ category }));
  } catch {
    return [];
  }
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { category } = await params;
  try {
    const conn = await connectDB();
    if (conn) {
      const sample = await Product.findOne({ categorySlug: category }).lean();
      const name = sample?.category || category.replace(/-/g, " ");
      return {
        title: `${name}`,
        description: `Explore our trade-grade range of ${name} at UK Timber & Fencing.`,
      };
    }
  } catch {}
  return {
    title: `${category.replace(/-/g, " ")}`,
  };
}

export const revalidate = 3600;

export default async function CategoryPage({ params }: Params) {
  const { category } = await params;
  let products: any[] = [];

  try {
    const conn = await connectDB();
    if (conn) {
      const raw = await Product.find({ categorySlug: category }).lean();
      products = JSON.parse(JSON.stringify(raw));
    }
  } catch (e) {
    console.error("[CategoryPage] DB error:", e);
  }

  if (products.length === 0) {
    return (
      <div className="py-12 px-8 max-w-7xl mx-auto w-full">
        <Link href="/products" className="text-xs uppercase tracking-widest hover:underline mb-6 inline-block" style={{ fontFamily: "var(--font-mono)", color: "var(--color-outline)" }}>
          ← Back to Catalogue
        </Link>
        <h1 className="text-5xl font-black uppercase mb-6" style={{ fontFamily: "var(--font-headline)", color: "var(--color-primary)" }}>
          {category.replace(/-/g, " ")}
        </h1>
        <div className="border-2 p-12 text-center" style={{ borderColor: "var(--color-primary)", backgroundColor: "var(--color-surface)" }}>
          <p className="opacity-70">Products coming soon. Contact a depot for stock availability.</p>
          <Link href="/contact" className="inline-block mt-4 px-6 py-3 text-white font-black uppercase border-2" style={{ fontFamily: "var(--font-headline)", backgroundColor: "var(--color-warning-orange)", borderColor: "var(--color-primary)" }}>
            Contact Depot
          </Link>
        </div>
      </div>
    );
  }

  const categoryName = products[0]?.category || category;

  return (
    <div className="py-12 px-8 max-w-7xl mx-auto w-full">
      <div className="mb-6 flex items-center gap-2 text-xs uppercase tracking-widest" style={{ fontFamily: "var(--font-mono)", color: "var(--color-outline)" }}>
        <Link href="/products" className="hover:underline">Catalogue</Link>
        <span>/</span>
        <span style={{ color: "var(--color-primary)" }}>{categoryName}</span>
      </div>

      <div className="mb-10">
        <h1 className="text-5xl font-black uppercase mb-3" style={{ fontFamily: "var(--font-headline)", color: "var(--color-primary)" }}>
          {categoryName}
        </h1>
        <p className="text-base opacity-80" style={{ color: "var(--color-on-surface-variant)" }}>
          Showing {products.length} products in {categoryName}.
        </p>
      </div>

      <FilteredProducts products={products} basePath={`/products/${category}`} />
    </div>
  );
}
