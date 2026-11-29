import { useMemo } from "react";

import { useAddresss } from "@/features/account";
import type { TAddress } from "@/features/account";
import { useUserStore } from "@/features/auth";
import { useCart, useCartStore } from "@/features/cart";
import type { GuestCartItem } from "@/features/cart";
import { useCouponStore } from "@/features/coupon";
import type { TDeliveryMethod } from "@/features/order";
import { usePlaceCodOrder } from "@/features/order";

import {
  type CheckoutCartItem,
  type CheckoutStep,
  DELIVERY_OPTIONS,
  type GuestDetails,
  isGuestAddressComplete,
  isGuestContactComplete,
  type PaymentMethod,
} from "../types";
import { useAddressSync, useCheckoutFields } from "./use-checkout-fields";
import { useGuestPayment, usePlaceGuestCODOrder } from "./use-guest-order";
import { usePayment } from "./use-payment";

const toCheckoutItems = (items: GuestCartItem[]): CheckoutCartItem[] =>
  items.map((item) => ({
    _id: item._id,
    product: {
      _id: item.product._id,
      slug: item.product.slug,
      name: item.product.name,
      image: item.product.image,
      category: item.product.category,
      price: item.product.price,
      discountPrice: item.product.discountPrice,
    },
    quantity: item.quantity,
    size: item.size,
    priceAtPurchase: item.priceAtPurchase,
    discountPriceAtPurchase: item.discountPriceAtPurchase,
  }));

const buildGuestPayload = (
  guest: GuestDetails,
  guestCartItems: GuestCartItem[],
  deliveryMethod: TDeliveryMethod,
  couponCode?: string
) => ({
  products: guestCartItems.map((item) => ({
    productId: item.product._id,
    quantity: item.quantity,
    size: item.size,
    variantId: item.variantId,
  })),
  address: {
    name: guest.name,
    addressLine1: guest.addressLine1,
    addressLine2: guest.addressLine2,
    city: guest.city,
    state: guest.state,
    zipCode: guest.zipCode,
    country: guest.country,
    phone: guest.phone,
  },
  deliveryMethod,
  name: guest.name,
  email: guest.email,
  phone: guest.phone,
  ...(couponCode ? { couponCode } : {}),
});

const buildMemberPayload = (
  addressId: string,
  deliveryMethod: TDeliveryMethod,
  couponCode?: string
) => ({
  addressId,
  deliveryMethod,
  ...(couponCode ? { couponCode } : {}),
});

const totalsFor = (
  cart: ReturnType<typeof useCart>["data"],
  couponDiscount: number,
  deliveryMethod: TDeliveryMethod
) => {
  const deliveryCharge =
    DELIVERY_OPTIONS.find((option) => option.id === deliveryMethod)?.price ?? 0;
  const subtotal = cart?.subtotal ?? 0;
  const discount = cart?.discountTotal ?? 0;

  return {
    deliveryCharge,
    subtotal,
    discount,
    couponDiscount,
    total: Math.max(0, subtotal - discount - couponDiscount) + deliveryCharge,
  };
};

const cartItemsFor = (
  token: string | null | undefined,
  cart: ReturnType<typeof useCart>["data"],
  guestItems: GuestCartItem[]
): CheckoutCartItem[] =>
  token
    ? ((cart?.products ?? []) as CheckoutCartItem[])
    : toCheckoutItems(guestItems);

const canLeaveContactFor = (
  token: string | null | undefined,
  addressId: string,
  guest: GuestDetails
) => (token ? Boolean(addressId) : isGuestContactComplete(guest));

const canLeaveDeliveryFor = (
  token: string | null | undefined,
  addressId: string,
  guest: GuestDetails
) => (token ? Boolean(addressId) : isGuestAddressComplete(guest));

const hasShippingFor = (
  token: string | null | undefined,
  selectedAddress: TAddress | undefined,
  guest: GuestDetails
) => Boolean(selectedAddress ?? (!token && guest.addressLine1));

const submitGuestOrder = (
  payload: ReturnType<typeof buildGuestPayload>,
  method: PaymentMethod,
  placeCod: ReturnType<typeof usePlaceGuestCODOrder>["mutate"],
  placeStripe: ReturnType<typeof useGuestPayment>["mutate"]
) => {
  if (method === "cod") {
    placeCod(payload);
    return;
  }

  placeStripe(payload);
};

const submitMemberOrder = (
  payload: ReturnType<typeof buildMemberPayload>,
  method: PaymentMethod,
  placeCod: ReturnType<typeof usePlaceCodOrder>["mutate"],
  placeStripe: ReturnType<typeof usePayment>["mutate"]
) => {
  if (method === "cod") {
    placeCod(payload);
    return;
  }

  placeStripe(payload);
};

const advanceContact = (
  token: string | null | undefined,
  guest: GuestDetails,
  setStep: (step: CheckoutStep) => void,
  setShowGuestErrors: (show: boolean) => void
) => {
  if (token) {
    setStep(2);
    return;
  }

  if (!isGuestContactComplete(guest)) {
    setShowGuestErrors(true);
    return;
  }

  setShowGuestErrors(false);
  setStep(2);
};

export function useCheckout() {
  const { token, name, email } = useUserStore();
  const { data: cart, isLoading: cartLoading } = useCart();
  const { data: addressResponse, isLoading: addressLoading } = useAddresss();
  const { mutate: startStripeCheckout, isPending: isStripePending } =
    usePayment();
  const { mutate: placeCodOrder, isPending: isCodPending } = usePlaceCodOrder();
  const { mutate: placeGuestCOD, isPending: isGuestCodPending } =
    usePlaceGuestCODOrder();
  const { mutate: startGuestStripe, isPending: isGuestStripePending } =
    useGuestPayment();

  const appliedCoupon = useCouponStore((state) => state.quote);
  const guestCartItems = useCartStore((state) => state.cartItems);

  const {
    step,
    setStep,
    selectedAddressId,
    setSelectedAddressId,
    selectedDeliveryMethod,
    setSelectedDeliveryMethod,
    selectedPaymentMethod,
    setSelectedPaymentMethod,
    isAddressModalOpen,
    setIsAddressModalOpen,
    guest,
    updateGuest,
    showGuestErrors,
    setShowGuestErrors,
  } = useCheckoutFields();

  const addresses = useMemo(
    () => (addressResponse?.data ?? []) as TAddress[],
    [addressResponse]
  );

  const cartItems = useMemo<CheckoutCartItem[]>(
    () => cartItemsFor(token, cart, guestCartItems),
    [token, cart, guestCartItems]
  );

  useAddressSync(addresses, selectedAddressId, setSelectedAddressId);

  const selectedAddress = useMemo(
    () => addresses.find((address) => address._id === selectedAddressId),
    [addresses, selectedAddressId]
  );

  const { deliveryCharge, subtotal, discount, couponDiscount, total } =
    totalsFor(cart, appliedCoupon?.discount || 0, selectedDeliveryMethod);

  const isSubmitting =
    isStripePending ||
    isCodPending ||
    isGuestCodPending ||
    isGuestStripePending;
  const isBusy = cartLoading || addressLoading;

  const canLeaveContact = canLeaveContactFor(token, selectedAddressId, guest);
  const canLeaveDelivery = canLeaveDeliveryFor(token, selectedAddressId, guest);
  const hasShippingDetails = hasShippingFor(token, selectedAddress, guest);

  const advanceFromContact = () =>
    advanceContact(token, guest, setStep, setShowGuestErrors);

  const placeOrder = () => {
    if (isSubmitting) return;

    if (!token) {
      submitGuestOrder(
        buildGuestPayload(
          guest,
          guestCartItems,
          selectedDeliveryMethod,
          appliedCoupon?.code
        ),
        selectedPaymentMethod,
        placeGuestCOD,
        startGuestStripe
      );
      return;
    }

    if (!selectedAddressId) return;

    submitMemberOrder(
      buildMemberPayload(
        selectedAddressId,
        selectedDeliveryMethod,
        appliedCoupon?.code
      ),
      selectedPaymentMethod,
      placeCodOrder,
      startStripeCheckout
    );
  };

  return {
    token,
    accountName: name,
    accountEmail: email,
    cartItems,
    isBusy,
    step,
    setStep,
    addresses,
    selectedAddressId,
    setSelectedAddressId,
    selectedAddress,
    isAddressModalOpen,
    setIsAddressModalOpen,
    guest,
    updateGuest,
    showGuestErrors,
    advanceFromContact,
    selectedDeliveryMethod,
    setSelectedDeliveryMethod,
    selectedPaymentMethod,
    setSelectedPaymentMethod,
    subtotal,
    discount,
    couponDiscount,
    deliveryCharge,
    total,
    couponCode: appliedCoupon?.code,
    isSubmitting,
    canLeaveContact,
    canLeaveDelivery,
    hasShippingDetails,
    placeOrder,
  };
}
