import { useEffect, useState } from "react";

import type { TAddress } from "@/features/account";
import type { TDeliveryMethod } from "@/features/order";

import {
  type CheckoutStep,
  EMPTY_GUEST_DETAILS,
  type GuestDetails,
  isGuestContactComplete,
  type PaymentMethod,
} from "../types";

const shouldClearGuestErrors = (showErrors: boolean, guest: GuestDetails) =>
  showErrors && isGuestContactComplete(guest);

export function useCheckoutFields() {
  const [step, setStep] = useState<CheckoutStep>(1);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [selectedDeliveryMethod, setSelectedDeliveryMethod] =
    useState<TDeliveryMethod>("standard");
  const [selectedPaymentMethod, setSelectedPaymentMethod] =
    useState<PaymentMethod>("card");
  const [isAddressModalOpen, setIsAddressModalOpen] = useState(false);
  const [guest, setGuest] = useState<GuestDetails>(EMPTY_GUEST_DETAILS);
  const [showGuestErrors, setShowGuestErrors] = useState(false);

  const updateGuest = (field: keyof GuestDetails, value: string) =>
    setGuest((previous) => ({ ...previous, [field]: value }));

  useEffect(() => {
    if (shouldClearGuestErrors(showGuestErrors, guest)) {
      setShowGuestErrors(false);
    }
  }, [guest, showGuestErrors]);

  return {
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
  };
}

export function useAddressSync(
  addresses: TAddress[],
  selectedAddressId: string,
  setSelectedAddressId: (id: string) => void
) {
  useEffect(() => {
    if (selectedAddressId) return;

    const preferred =
      addresses.find((address) => address.isDefault) ?? addresses[0];
    if (preferred?._id) setSelectedAddressId(preferred._id);
  }, [addresses, selectedAddressId, setSelectedAddressId]);
}
