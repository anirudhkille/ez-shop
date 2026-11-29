export const formatPrice = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value ?? 0);

export const effectivePrice = (price: number, discountPrice?: number) =>
  discountPrice ?? price;
