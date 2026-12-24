import mongoose, { Schema } from "mongoose";
import { SITE } from "@/lib/site";

const ImageSchema = new Schema(
  { url: { type: String, default: "" }, alt: { type: String, default: "" }, publicId: { type: String, default: "" } },
  { _id: false }
);

const blockFields = {
  text: { type: String, default: "" },
  listItems: { type: [String], default: [] },
  image: { type: ImageSchema, default: () => ({}) },
};

const SubsectionSchema = new Schema(
  { subheading: { type: String, default: "" }, ...blockFields },
  { _id: false }
);

const SectionSchema = new Schema(
  {
    heading: { type: String, default: "" },
    ...blockFields,
    subsections: { type: [SubsectionSchema], default: [] },
  },
  { _id: false }
);

const FaqSchema = new Schema(
  { question: { type: String, default: "" }, answer: { type: String, default: "" } },
  { _id: false }
);

/*
 * Posts written before this schema also carry `published`, `publishedAt`, `coverImage`,
 * `content`, `metaTitle` and `metaDescription`. lib/blog.ts reads them, and they are
 * converted and removed the first time such a post is saved.
 */
const BlogPostSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    intro: { type: String, default: "" },
    excerpt: { type: String, default: "" },
    category: { type: String, required: true, trim: true },
    tags: { type: [String], default: [] },
    author: { type: String, default: SITE.defaultAuthor },
    heroImage: { type: ImageSchema, default: () => ({}) },
    sections: { type: [SectionSchema], default: [] },
    faqs: { type: [FaqSchema], default: [] },
    seoTitle: { type: String, default: "" },
    seoDescription: { type: String, default: "" },
    isActive: { type: Boolean, default: false },
    priority: { type: Number, default: 0 },
    publishDate: { type: Date, default: null },
  },
  { timestamps: true }
);

BlogPostSchema.index({ isActive: 1, priority: -1, publishDate: -1 });

export default mongoose.models.BlogPost || mongoose.model("BlogPost", BlogPostSchema);
