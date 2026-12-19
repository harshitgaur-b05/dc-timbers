import { connectDB } from "@/lib/mongodb";
import Category from "@/models/Category";

export const revalidate = 3600;

const BASE = "https://www.uktimberandfencing.co.uk";

export async function GET() {
  let categoryLines = "";
  try {
    await connectDB();
    const cats = (await Category.find({}).sort({ order: 1, name: 1 }).lean()) as any[];
    categoryLines = cats
      .map((c) => `- [${c.name}](${BASE}/products/${c.slug})${c.description ? `: ${c.description}` : ""}`)
      .join("\n");
  } catch (e) {
    console.error("[llms.txt] DB error:", e);
  }

  const body = `# UK Timber & Fencing Company

> UK Timber & Fencing Company is a UK timber merchant supplying fencing, gates, decking, timber and garden landscaping products to trade professionals and domestic customers, based in Long Buckby, Northamptonshire.

## Key pages

- [Product catalogue](${BASE}/products): Full range with variants, sizes and prices in GBP
- [Delivery](${BASE}/delivery): Delivery information
- [Contact](${BASE}/contact): Branch addresses, phone numbers and enquiry form
- [Blog](${BASE}/blog): Guides and news
- [Sitemap](${BASE}/sitemap.xml): Every product, category and article URL

## Product categories

${categoryLines || `- [All products](${BASE}/products)`}

## Contact

- UK Timber & Fencing Company: Long Buckby, NN6 7QJ, England, +44 7593 817869 (also on WhatsApp)
- Sales: devanshumudgal1995@gmail.com

## Optional

- [Privacy policy](${BASE}/privacy)
- [Terms and conditions](${BASE}/terms)
`;

  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
