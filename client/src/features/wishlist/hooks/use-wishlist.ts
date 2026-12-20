import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { toast } from "sonner";

import { useUserStore } from "@/features/auth";
import { getErrorMessage } from "@/shared/lib/api-error";

import {
  getWishlistDetails,
  getWishlists,
  toggleWishlist,
} from "../api/wishlist";

export const useWishlists = () => {
  const { token } = useUserStore();
  return useQuery({
    queryFn: getWishlists,
    queryKey: ["wishlist"],
    select: (res) => res.data,
    staleTime: Infinity,
    gcTime: 1000 * 60 * 60,
    enabled: !!token,
  });
};

type WishlistData = {
  products?: string[];
};

export const useToggleWishlist = () => {
  const { token } = useUserStore();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (productId: string) => {
      if (!token) throw new Error("Not authenticated");
      return toggleWishlist(productId);
    },

    onMutate: async (productId: string) => {
      await queryClient.cancelQueries({ queryKey: ["wishlist"] });

      const prev = queryClient.getQueryData<WishlistData>(["wishlist"]);

      queryClient.setQueryData(
        ["wishlist"],
        (old: WishlistData | undefined) => {
          if (!old) {
            return { products: [productId] };
          }

          const products = old.products || [];

          const exists = products.includes(productId);

          return {
            ...old,
            products: exists
              ? products.filter((id: string) => id !== productId)
              : [...products, productId],
          };
        }
      );

      return { prev };
    },

    onError: (err, _vars, context) => {
      if (context?.prev) {
        queryClient.setQueryData(["wishlist"], context.prev);
      }
      toast.error(getErrorMessage(err, "Something went wrong"));
    },

    onSuccess: (res) => {
      toast.success(res.message || "Wishlist updated");
    },

    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["wishlist"] });
    },
  });
};

export const useWishlistDetails = () => {
  const { token } = useUserStore();
  return useQuery({
    queryFn: getWishlistDetails,
    queryKey: ["wishlist", "details"],
    select: (res) => res.data,
    staleTime: Infinity,
    gcTime: 1000 * 60 * 60,
    enabled: !!token,
  });
};
