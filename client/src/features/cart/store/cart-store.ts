import { create } from "zustand";

import { persist } from "zustand/middleware";

export type GuestCartItem = {
  _id: string;
  product: {
    _id: string;
    name: string;
    image: string;
    price: number;
    discountPrice?: number;
    slug: string;
    category?: string;
  };
  quantity: number;
  size?: string;
  variantId?: string;
  priceAtPurchase?: number;
  discountPriceAtPurchase?: number;
};

type CartState = {
  cartItems: GuestCartItem[];

  addToGuestCart: (item: GuestCartItem) => void;
  updateGuestCartQty: (id: string, quantity: number) => void;
  clearFromGuestCart: (id: string) => void;
  clearCart: () => void;
};

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      cartItems: [],

      addToGuestCart: (item) =>
        set((state) => {
          const existingItem = state.cartItems.find(
            (i) => i.product._id === item.product._id && i.size === item.size
          );
          if (existingItem) {
            return {
              cartItems: state.cartItems.map((i) =>
                i._id === existingItem._id
                  ? { ...i, quantity: i.quantity + item.quantity }
                  : i
              ),
            };
          }
          return {
            cartItems: [...state.cartItems, item],
          };
        }),

      updateGuestCartQty: (id, quantity) =>
        set((state) => ({
          cartItems: state.cartItems.map((i) =>
            i._id === id ? { ...i, quantity } : i
          ),
        })),

      clearFromGuestCart: (id) =>
        set((state) => ({
          cartItems: state.cartItems.filter((i) => i._id !== id),
        })),

      clearCart: () => set({ cartItems: [] }),
    }),
    {
      name: "cart-store",
    }
  )
);
