export interface IOrderProduct {
  product: string | { _id: string; name: string; image?: string };
  quantity: number;
  price: number;
}

export interface IOrder {
  _id: string;
  user?: string;
  name: string;
  email: string;
  phone?: string;
  products: IOrderProduct[];
  address: {
    name: string;
    addressLine1: string;
    addressLine2?: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
    phone: string;
  };
  subtotal: number;
  deliveryCharge: number;
  discount?: number;
  coupon?: { code: string; type: string; discount: number };
  totalAmount: number;
  paymentStatus: string;
  paymentType: string;
  orderStatus: string;
  refundedAmount?: number;
  createdAt: string;
  updatedAt: string;
}
