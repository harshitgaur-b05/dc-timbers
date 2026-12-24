"use client";
import ImageField, { buttonClass } from "./ImageField";

export interface SlideForm {
  image: string;
  alt: string;
}

export const emptySlide = (): SlideForm => ({ image: "", alt: "" });

export default function HeroSlidesEditor({
  slides,
  onChange,
  onError,
}: {
  slides: SlideForm[];
  onChange: React.Dispatch<React.SetStateAction<SlideForm[]>>;
  onError: (message: string) => void;
}) {
  const swap = (a: number, b: number) =>
    onChange((list) => list.map((s, n) => (n === a ? list[b] : n === b ? list[a] : s)));

  return (
    <div className="flex flex-col gap-4">
      {slides.map((slide, i) => (
        <div key={i} className="border border-stone-200 rounded p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <strong className="text-sm uppercase">Slide {i + 1}</strong>
            <div className="flex gap-1">
              <button type="button" className={buttonClass} disabled={i === 0} onClick={() => swap(i, i - 1)} aria-label="Move slide up">↑</button>
              <button type="button" className={buttonClass} disabled={i === slides.length - 1} onClick={() => swap(i, i + 1)} aria-label="Move slide down">↓</button>
              <button type="button" className={`${buttonClass} text-red-700`} onClick={() => onChange((list) => list.filter((_, n) => n !== i))}>Remove</button>
            </div>
          </div>
          <ImageField
            label="Slide image"
            folder="dctimbers/settings"
            value={{ url: slide.image, alt: slide.alt }}
            onChange={(img) => onChange((list) => list.map((s, n) => (n === i ? { image: img.url, alt: img.alt } : s)))}
            onError={onError}
          />
        </div>
      ))}
      <button type="button" className={`${buttonClass} self-start`} onClick={() => onChange((list) => [...list, emptySlide()])}>+ Add image</button>
    </div>
  );
}
