import type { MouseEvent } from "react";

import { Link } from "react-router";

import { toast } from "sonner";

import { Heart, Star } from "lucide-react";

import { useUserStore } from "@/features/auth";
import type { TProduct } from "@/features/product";
import { useToggleWishlist, useWishlists } from "@/features/wishlist";
import { Image } from "@/shared/components/ui/img";
import { formatPrice } from "@/shared/lib/format-price";

import { tagColors } from "../lib/constants";

interface ProductCardProps {
  product: TProduct;
  delay?: number;
  className?: string;
}

function WishlistButton({
  liked,
  onClick,
}: {
  liked: boolean;
  onClick: (event: MouseEvent) => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={liked ? "Remove from wishlist" : "Add to wishlist"}
      aria-pressed={liked}
      className="bg-background hover:bg-muted absolute top-3 right-3 z-10 flex h-8 w-8 items-center justify-center rounded-full transition-[background-color,transform] duration-150 active:scale-95"
    >
      <Heart
        size={15}
        className={
          liked ? "fill-foreground text-foreground" : "text-muted-foreground"
        }
      />
    </button>
  );
}

function ColorSwatches({ variants }: { variants?: TProduct["variants"] }) {
  return (
    <div className="absolute bottom-3 left-3 flex gap-1.5">
      {variants?.map((variant, index) => (
        <div
          key={index}
          className="border-brand-border/60 h-3 w-3 rounded-full border"
          style={{ backgroundColor: variant.colorCode }}
        />
      ))}
    </div>
  );
}

function RatingStars({
  rating,
  reviewsCount,
}: {
  rating: number;
  reviewsCount: number;
}) {
  return (
    <div className="mt-auto flex items-center gap-1.5 pt-2">
      <div className="flex">
        {[...Array(5)].map((_, index) => (
          <Star
            key={index}
            size={11}
            className={
              index < Math.floor(rating)
                ? "fill-foreground text-foreground"
                : "text-muted-foreground/30"
            }
          />
        ))}
      </div>
      <span className="font-body text-muted-foreground text-xs">
        {rating} ({reviewsCount})
      </span>
    </div>
  );
}

function PriceBlock({
  price,
  discountPrice,
}: {
  price: number;
  discountPrice?: number;
}) {
  return (
    <div className="shrink-0 text-right">
      <div
        className={`font-display text-xl font-bold ${discountPrice ? "text-sale" : "text-foreground"}`}
      >
        {formatPrice(discountPrice || price)}
      </div>
      {discountPrice && (
        <div className="font-body text-muted-foreground text-xs line-through">
          {formatPrice(price)}
        </div>
      )}
    </div>
  );
}

export function ProductCard({ product, className = "" }: ProductCardProps) {
  const { token } = useUserStore();
  const { data: wishlist } = useWishlists();
  const { mutate } = useToggleWishlist();

  const {
    _id,
    slug,
    name,
    image,
    imageAlt,
    tag,
    category,
    variants,
    price,
    discountPrice,
    rating,
    reviewsCount,
  } = product;

  const wishlistSet = new Set(wishlist?.products || []);
  const liked = wishlistSet.has(_id);

  const handleWishlist = (event: MouseEvent) => {
    event.preventDefault();
    if (!token) {
      toast.error("Login to save wishlist");
      return;
    }
    mutate(_id);
  };

  return (
    <Link
      to={`/${slug}/${_id}`}
      className={`group bg-card border-brand-border card-hover flex h-full flex-col overflow-hidden rounded-2xl border ${className}`}
    >
      <div className="bg-brand-surface-raised relative aspect-square shrink-0 overflow-hidden p-6">
        <span
          className={`font-body absolute top-3 left-3 z-10 rounded-full px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase ${tagColors[tag]}`}
        >
          {tag}
        </span>
        <WishlistButton liked={liked} onClick={handleWishlist} />
        <Image
          src={image}
          alt={imageAlt || name}
          className="h-full w-full object-contain transition-transform duration-300 ease-out group-hover:scale-[1.04]"
        />
        <ColorSwatches variants={variants} />
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="font-body text-muted-foreground text-[11px] tracking-widest uppercase">
              {category?.name}
            </span>
            <h3 className="font-display text-foreground mt-0.5 text-lg leading-tight font-bold">
              {name}
            </h3>
          </div>
          <PriceBlock price={price} discountPrice={discountPrice} />
        </div>

        <RatingStars rating={rating} reviewsCount={reviewsCount} />
      </div>
    </Link>
  );
}
