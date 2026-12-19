import { Types } from "mongoose";

import { AppError } from "@/utils/app-error";
import type { ICart } from "@/modules/cart/cart.model";
import * as cartRepository from "@/modules/cart/cart.repository";
import * as productRepository from "@/modules/product/product.repository";

const isDuplicateKey = (error: unknown) =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  (error as { code?: number }).code === 11000;

type VariantSize = {
  size?: string;
  stock: number;
  price?: number;
  discountPrice?: number;
};

type ProductLike = {
  stock: number;
  variants: { _id: unknown; sizes: VariantSize[] }[];
};

const findVariantSize = (
  product: ProductLike,
  variantId?: string,
  size?: string,
) => {
  if (!variantId || !size) return null;

  const variant = product.variants.find((v) => String(v._id) === variantId);
  if (!variant) return null;

  return variant.sizes.find((s) => s.size === size) || null;
};

export const getCart = async (userId: string) => {
  const cart = await cartRepository.findOnePopulated({ user: userId });

  if (!cart) {
    return { products: [], total: 0, subtotal: 0, discountTotal: 0 };
  }

  const validItems: (typeof cart.products)[number][] = [];
  let subtotal = 0;

  for (const item of cart.products) {
    const prod = item.product as unknown as {
      publish?: boolean;
      price: number;
      discountPrice: number;
    };

    if (!prod || !prod.publish) continue;

    const unitPrice =
      item.discountPriceAtPurchase ||
      item.priceAtPurchase ||
      prod.discountPrice ||
      prod.price;

    subtotal += unitPrice * item.quantity;

    validItems.push(item);
  }

  return {
    ...cart.toObject(),
    products: validItems,
    subtotal,
    discountTotal: 0,
    total: subtotal,
  };
};

const resolveStock = (
  product: ProductLike,
  variantId?: string,
  size?: string,
) => {
  if (!variantId || !size) return product.stock;

  const sizeObj = findVariantSize(product, variantId, size);

  if (!sizeObj) {
    throw new AppError("Invalid variant/size", 400);
  }

  return sizeObj.stock;
};

const getOrCreateCart = async (userId: string) => {
  const existing = await cartRepository.findOne({ user: userId });

  if (existing) return existing;

  try {
    return await cartRepository.create({ user: userId, products: [] });
  } catch (error) {
    // A concurrent request may have created the cart first (unique user).
    if (!isDuplicateKey(error)) throw error;

    const raced = await cartRepository.findOne({ user: userId });

    if (!raced) throw new AppError("Cart could not be created", 500);

    return raced;
  }
};

type AddToCartBody = {
  productId: string;
  variantId?: string;
  size?: string;
  quantity?: number;
};

type AddLineInput = {
  userId: string;
  cart: ICart;
  product: NonNullable<Awaited<ReturnType<typeof productRepository.findById>>>;
  body: AddToCartBody;
  sizeStock: number;
};

const findLine = (
  lines: ICart["products"],
  { productId, variantId, size }: AddToCartBody,
) =>
  lines.find(
    (line) =>
      line.product.toString() === productId &&
      line.variantId?.toString() === variantId &&
      line.size === size,
  );

const incrementLine = async (
  userId: string,
  lineId: string,
  addQty: number,
  sizeStock: number,
) => {
  const result = await cartRepository.incrementItemQuantity(
    userId,
    lineId,
    addQty,
    sizeStock,
  );

  if (result.modifiedCount === 0) {
    throw new AppError("Exceeds stock", 400);
  }
};

const addLine = async ({
  userId,
  cart,
  product,
  body,
  sizeStock,
}: AddLineInput) => {
  const { productId, variantId, size, quantity } = body;
  const addQty = quantity || 1;
  const existing = findLine(cart.products, body);

  if (existing) {
    return incrementLine(userId, String(existing._id), addQty, sizeStock);
  }

  if (addQty > sizeStock) {
    throw new AppError("Exceeds stock", 400);
  }

  const inserted = await cartRepository.pushLineIfAbsent(
    userId,
    {
      _id: new Types.ObjectId(),
      product: new Types.ObjectId(productId),
      ...(variantId ? { variantId: new Types.ObjectId(variantId) } : {}),
      ...(size ? { size } : {}),
      quantity: addQty,
      priceAtPurchase: product.price,
      discountPriceAtPurchase: product.discountPrice || undefined,
    },
    { productId, variantId, size },
  );

  if (inserted.modifiedCount > 0) return;

  // A concurrent request inserted the same line first; add to it instead.
  const fresh = await cartRepository.findOne({ user: userId });
  const line = fresh && findLine(fresh.products, body);

  if (!line) {
    throw new AppError("Cart changed, please try again", 409);
  }

  return incrementLine(userId, String(line._id), addQty, sizeStock);
};

export const addToCart = async (userId: string, body: AddToCartBody) => {
  const { productId, variantId, size } = body;
  const product = await productRepository.findById(productId);

  if (!product) {
    throw new AppError("Product not found", 404);
  }

  if (!product.publish) {
    throw new AppError("Product not available", 400);
  }

  const sizeStock = resolveStock(product, variantId, size);

  if (sizeStock <= 0) {
    throw new AppError("Out of stock", 400);
  }

  const cart = await getOrCreateCart(userId);

  await addLine({ userId, cart, product, body, sizeStock });

  return (await cartRepository.findOnePopulated({ user: userId })) ?? cart;
};

export const updateQuantity = async (
  userId: string,
  cartItemId: string,
  quantity: number,
) => {
  const cart = await cartRepository.findOneWithProductPopulated({
    user: userId,
  });

  if (!cart) {
    throw new AppError("Cart not found", 404);
  }

  const item = cart.products.id(String(cartItemId));
  if (!item) {
    throw new AppError("Item not found", 404);
  }

  const product = item.product as unknown as ProductLike;

  const sizeObj = findVariantSize(
    product,
    item.variantId ? String(item.variantId) : undefined,
    item.size,
  );

  const maxStock = sizeObj ? sizeObj.stock : product.stock;

  if (quantity > Math.min(maxStock, cartRepository.CART_LINE_QUANTITY_LIMIT)) {
    throw new AppError("Exceeds stock limit", 400);
  }

  const result = await cartRepository.setItemQuantity(
    userId,
    String(item._id),
    quantity,
  );

  if (result.modifiedCount === 0) {
    throw new AppError("Item not found", 404);
  }

  const updated = await cartRepository.findOneWithProductPopulated({
    user: userId,
  });

  if (!updated) {
    throw new AppError("Cart not found", 404);
  }

  return updated;
};

export const removeFromCart = async (userId: string, cartItemId: string) => {
  const cart = await cartRepository.findOne({ user: userId });

  if (!cart) {
    throw new AppError("Cart not found", 404);
  }

  const result = await cartRepository.pullItem(userId, cartItemId);

  if (result.modifiedCount === 0) {
    throw new AppError("Item not found", 404);
  }

  return (await cartRepository.findOne({ user: userId })) ?? cart;
};

export const clearCart = async (userId: string) => {
  await cartRepository.findOneAndUpdate({ user: userId }, { products: [] });
  return { cleared: true };
};

export const getCartItemCount = async (userId: string) => {
  const cart = await cartRepository.findOne({ user: userId });

  const count = cart?.products.length || 0;

  return { count };
};
