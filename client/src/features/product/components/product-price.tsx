import type { TProduct } from "@/features/product";
import { formatPrice } from "@/shared/lib/format-price";

export function ProductPrice({ product }: { product: TProduct }) {
  const onSale = product.discountPrice > 0;

  return (
    <div className="mt-5 flex items-baseline gap-3">
      <span className="font-display text-foreground text-4xl font-bold">
        {formatPrice(product.discountPrice || product.price)}
      </span>
      {onSale && (
        <span className="font-body text-muted-foreground text-lg line-through">
          {formatPrice(product.price)}
        </span>
      )}
      {onSale && (
        <span className="font-body text-sale text-sm font-semibold">
          Save {formatPrice(product.price - product.discountPrice)}
        </span>
      )}
    </div>
  );
}
