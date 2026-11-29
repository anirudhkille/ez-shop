import { Link } from "react-router";

import { CouponField, useCouponStore } from "@/features/coupon";
import { formatPrice } from "@/shared/lib/format-price";

import {
  type CartItem,
  CartProductCard,
} from "../components/cart-product-card";
import { CartSkeleton } from "../components/cart-skeleton";
import { EmptyCart } from "../components/empty-cart";
import { useCart } from "../hooks/use-cart";

const couponDiscountFor = (
  quoteDiscount: number | undefined,
  subtotal: number
) => Math.min(quoteDiscount ?? 0, subtotal);

const displayTotalFor = (total: number | undefined, couponDiscount: number) =>
  Math.max(0, (total ?? 0) - couponDiscount);

function OrderSummary({
  subtotal,
  discount,
  shipping,
  couponDiscount,
  couponCode,
  displayTotal,
}: {
  subtotal: number;
  discount: number;
  shipping: number;
  couponDiscount: number;
  couponCode?: string;
  displayTotal: number;
}) {
  return (
    <div className="lg:col-span-1">
      <div className="bg-card border-brand-border sticky top-24 rounded-2xl border p-6">
        <h2 className="font-display text-foreground mb-6 text-2xl font-bold uppercase">
          Order Summary
        </h2>

        <CouponField subtotal={subtotal} className="mb-6" />

        <div className="space-y-3">
          <div className="font-body flex justify-between text-sm">
            <span className="text-muted-foreground">Subtotal</span>
            <span className="text-foreground">{formatPrice(subtotal)}</span>
          </div>
          {discount > 0 && (
            <div className="font-body flex justify-between text-sm">
              <span className="text-green-400">Discount</span>
              <span className="text-green-400">-{formatPrice(discount)}</span>
            </div>
          )}
          {couponDiscount > 0 && (
            <div className="font-body flex justify-between text-sm">
              <span className="text-green-400">Coupon ({couponCode})</span>
              <span className="text-green-400">
                -{formatPrice(couponDiscount)}
              </span>
            </div>
          )}
          <div className="font-body flex justify-between text-sm">
            <span className="text-muted-foreground">Shipping</span>
            <span
              className={shipping === 0 ? "text-green-400" : "text-foreground"}
            >
              {shipping === 0 ? "Free" : shipping}
            </span>
          </div>
          <div className="border-brand-border flex justify-between border-t pt-3">
            <span className="font-display text-foreground text-lg font-bold uppercase">
              Total
            </span>
            <span className="font-display text-brand-orange text-2xl font-bold">
              {formatPrice(displayTotal)}
            </span>
          </div>
        </div>

        <Link
          to="/checkout"
          className="bg-brand-orange text-primary-foreground font-body hover:bg-brand-orange-glow mt-6 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold tracking-wider uppercase transition-[background-color,transform] duration-150 active:scale-[0.98]"
        >
          Checkout
        </Link>

        <Link
          to="/products"
          className="border-brand-border text-muted-foreground font-body hover:border-brand-orange/50 hover:text-foreground mt-3 flex w-full items-center justify-center gap-2 rounded-xl border py-3 text-sm tracking-wider uppercase transition-colors duration-200"
        >
          Continue Shopping
        </Link>
      </div>
    </div>
  );
}

const cartViewFor = (
  cart: ReturnType<typeof useCart>["data"],
  quote: { discount?: number; code?: string } | null | undefined
) => {
  const {
    products,
    subtotal: cartSubtotal,
    discountTotal,
    shipping: cartShipping,
    total: cartTotal,
  } = cart ?? {};
  const items = products ?? [];
  const subtotal = cartSubtotal ?? 0;
  const discount = discountTotal ?? 0;
  const shipping = cartShipping || 0;
  const total = cartTotal ?? 0;
  const couponDiscount = couponDiscountFor(quote?.discount, subtotal);

  return {
    items,
    subtotal,
    discount,
    shipping,
    couponDiscount,
    displayTotal: displayTotalFor(total, couponDiscount),
    couponCode: quote?.code,
  };
};

export default function Cart() {
  const { data: cartItems, isLoading } = useCart();
  const couponQuote = useCouponStore((state) => state.quote);

  const {
    items,
    subtotal,
    discount,
    shipping,
    couponDiscount,
    displayTotal,
    couponCode,
  } = cartViewFor(cartItems, couponQuote);

  return (
    <div className="mx-auto max-w-350 px-6 pt-20 pb-10 lg:px-10">
      <div className="mb-10">
        <span className="font-body text-brand-orange text-xs font-semibold tracking-widest uppercase">
          Your
        </span>
        <h1 className="font-display text-foreground mt-1 text-5xl font-black uppercase lg:text-6xl">
          Shopping <span className="text-gradient-orange">Cart</span>
        </h1>
      </div>

      {isLoading ? (
        <CartSkeleton />
      ) : items.length === 0 ? (
        <EmptyCart />
      ) : (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            {items.map((item: CartItem) => (
              <CartProductCard key={item?._id} item={item} />
            ))}
          </div>

          <OrderSummary
            subtotal={subtotal}
            discount={discount}
            shipping={shipping}
            couponDiscount={couponDiscount}
            couponCode={couponCode}
            displayTotal={displayTotal}
          />
        </div>
      )}
    </div>
  );
}
