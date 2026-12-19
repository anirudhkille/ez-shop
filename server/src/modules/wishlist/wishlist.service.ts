import * as wishlistRepository from "@/modules/wishlist/wishlist.repository";

export const toggleWishlist = async (userId: string, productId: string) => {
  const wishlist = await wishlistRepository.toggleProduct(userId, productId);
  const added = wishlist.products.some((id) => id.toString() === productId);

  return { wishlist, action: added ? "added" : "removed" };
};

export const getWishlistByUser = async (userId: string) => {
  const wishlist = await wishlistRepository.findOneLean({ user: userId });

  return wishlist;
};

export const getWishlistDetails = async (userId: string) => {
  const wishlist = await wishlistRepository.findOnePopulated({ user: userId });

  return wishlist;
};
