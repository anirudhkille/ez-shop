import { useState } from "react";

import { Link } from "react-router";

import { ImageOff, Star } from "lucide-react";

import { Image } from "@/shared/components/ui/img";
import { formatPrice } from "@/shared/lib/format-price";

import type { TAssistantProduct } from "../types";

type AssistantProductCardProps = {
  product: TAssistantProduct;
  onNavigate: () => void;
};

export function AssistantProductCard({
  product,
  onNavigate,
}: AssistantProductCardProps) {
  const [imageFailed, setImageFailed] = useState(false);

  const {
    _id,
    slug,
    name,
    image,
    imageAlt,
    price,
    discountPrice,
    rating,
    reviewsCount,
    tag,
    category,
  } = product;

  const showImage = Boolean(image) && !imageFailed;

  return (
    <Link
      to={`/${slug}/${_id}`}
      onClick={onNavigate}
      className="group border-brand-border bg-background/40 hover:border-brand-orange/40 hover:bg-card flex items-center gap-3 rounded-xl border p-2 transition-colors duration-200"
    >
      <div className="bg-brand-surface-raised flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg">
        {showImage ? (
          <Image
            src={image}
            alt={imageAlt || name}
            className="h-full w-full object-contain p-1"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <ImageOff
            size={20}
            className="text-muted-foreground/40"
            aria-hidden="true"
          />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <h4 className="font-display text-foreground group-hover:text-brand-orange line-clamp-1 min-w-0 flex-1 text-sm font-bold transition-colors">
            {name}
          </h4>
          {tag && (
            <span className="bg-brand-orange text-primary-foreground shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold tracking-wider uppercase">
              {tag}
            </span>
          )}
        </div>

        {category && (
          <p className="font-body text-muted-foreground truncate text-[11px]">
            {category}
          </p>
        )}

        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-display text-brand-orange text-sm font-bold">
            {formatPrice(discountPrice || price)}
          </span>
          {discountPrice ? (
            <span className="font-body text-muted-foreground/50 text-[11px] line-through">
              {formatPrice(price)}
            </span>
          ) : null}
          <span className="font-body inline-flex items-center gap-1 text-[11px] text-amber-400">
            <Star size={10} fill="currentColor" aria-hidden="true" />
            {rating}
            <span className="text-muted-foreground">({reviewsCount})</span>
          </span>
        </div>
      </div>
    </Link>
  );
}
