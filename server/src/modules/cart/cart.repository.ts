import type { ICart, ICartProduct } from "@/modules/cart/cart.model";
import Cart from "@/modules/cart/cart.model";
import type { TransactionSession } from "@/utils/transaction";
import type { Types, UpdateQuery } from "mongoose";

export const findOne = async (filter: { user?: string }) => {
  return await Cart.findOne(filter);
};

export const findOnePopulated = async (filter: { user?: string }) => {
  return await Cart.findOne(filter).populate(
    "products.product",
    "name image price discountPrice variants publish slug",
  );
};

export const findOneWithProductPopulated = async (filter: {
  user?: string;
}) => {
  return await Cart.findOne(filter).populate("products.product");
};

export const create = async (data: {
  user?: string | Types.ObjectId;
  products?: ICartProduct[];
}) => {
  return await Cart.create(data);
};

export const findOneAndUpdate = async (
  filter: { user?: string },
  data: UpdateQuery<ICart>,
) => {
  return await Cart.findOneAndUpdate(filter, data);
};

export const clearProducts = async (
  userId: string,
  session: TransactionSession = null,
) => {
  return await Cart.updateOne(
    { user: userId },
    { $set: { products: [] } },
    session ? { session } : {},
  );
};

type CartLineKey = {
  productId: string;
  variantId?: string;
  size?: string;
};

/** Matches the line identified by product, variant and size (absent = null). */
export const cartLineMatch = ({ productId, variantId, size }: CartLineKey) => ({
  product: productId,
  variantId: variantId ?? null,
  size: size ?? null,
});

/**
 * Appends a new line only if no line with the same key exists. The condition is
 * evaluated atomically on the cart document, so two concurrent first adds cannot
 * both push. `modifiedCount === 0` means the line already exists.
 */
export const pushLineIfAbsent = async (
  userId: string,
  item: ICartProduct,
  key: CartLineKey,
) => {
  return await Cart.updateOne(
    {
      user: userId,
      products: { $not: { $elemMatch: cartLineMatch(key) } },
    },
    { $push: { products: item } },
  );
};

/**
 * Atomically increments an existing line, guarded by the maximum quantity the
 * current stock allows. `modifiedCount === 0` means the line vanished or the
 * stock guard would have been exceeded.
 */
export const CART_LINE_QUANTITY_LIMIT = 10;

export const incrementItemQuantity = async (
  userId: string,
  itemId: string,
  quantity: number,
  maxQuantity: number,
) => {
  const cap = Math.min(maxQuantity, CART_LINE_QUANTITY_LIMIT);

  return await Cart.updateOne(
    {
      user: userId,
      products: {
        $elemMatch: {
          _id: itemId,
          quantity: { $lte: cap - quantity },
        },
      },
    },
    { $inc: { "products.$.quantity": quantity } },
  );
};

export const setItemQuantity = async (
  userId: string,
  itemId: string,
  quantity: number,
) => {
  return await Cart.updateOne(
    { user: userId, "products._id": itemId },
    { $set: { "products.$.quantity": quantity } },
  );
};

export const pullItem = async (userId: string, itemId: string) => {
  return await Cart.updateOne(
    { user: userId, "products._id": itemId },
    { $pull: { products: { _id: itemId } } },
  );
};

export const deleteByUser = async (userId: string) => {
  return await Cart.deleteOne({ user: userId });
};
