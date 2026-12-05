import { useMemo } from "react";

import { useProfile } from "@/features/auth";

import { buildReturnableLines, isReturnEligible } from "../lib/return-order";
import type { TReturnableOrder } from "../types";
import { ReturnModal } from "./return-modal";

/**
 * Renders the order-header return action only when the signed-in owner can
 * still return at least one line.
 */
export function ReturnItemsAction({ order }: { order: TReturnableOrder }) {
  const { data: profile } = useProfile();
  const eligible = isReturnEligible(order, profile?._id);

  const lines = useMemo(
    () =>
      buildReturnableLines(order, order.returnedByLine).filter(
        (line) => line.remainingQuantity > 0
      ),
    [order]
  );

  if (!eligible || !lines.length) return null;

  return <ReturnModal order={order} lines={lines} />;
}
