import mongoose, { Schema, Document } from "mongoose";

export interface ISiteSettings extends Document {
  heroBannerImage?: string;
  heroSlides?: {
    image?: string;
    alt?: string;
  }[];
  whyUsImage?: string;
  updatedAt: Date;
}

const SiteSettingsSchema = new Schema<ISiteSettings>(
  {
    heroBannerImage: { type: String },
    heroSlides: [
      {
        _id: false,
        image: String,
        alt: String,
      },
    ],
    whyUsImage: { type: String },
  },
  { timestamps: true }
);

export default mongoose.models.SiteSettings ||
  mongoose.model<ISiteSettings>("SiteSettings", SiteSettingsSchema);
