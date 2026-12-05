import type { IOrder } from "./order";

export interface IUser {
  _id: string;
  name?: string;
  email: string;
  phone?: string;
  avatar?: string;
  role: string;
  isEmailVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface IAdminProfile {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  role: string;
}

export interface IUserStats {
  orderCount: number;
  totalSpent: number;
  averageOrderValue: number;
  itemCount: number;
  lastOrderAt: string | null;
  wishlistCount: number;
  addressCount: number;
}

export interface IUserWishlistItem {
  _id: string;
  name: string;
  slug?: string;
  image?: string;
  price: number;
  discountPrice?: number;
  publish?: boolean;
  stock?: number;
}

export interface IUserAddress {
  _id: string;
  name: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
  phone: string;
}

export interface IUserAdminDetail {
  user: IUser;
  stats: IUserStats;
  orders: IOrder[];
  wishlist: IUserWishlistItem[];
  addresses: IUserAddress[];
}
