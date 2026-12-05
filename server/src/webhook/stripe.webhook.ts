import Stripe from "stripe";
import type { Request, Response } from "express";
import express from "express";
import {
  markOrderPaid,
  markOrderPaymentFailed,
} from "@/modules/order/order.payment";
import {
  isStripeRefundEventType,
  reconcileStripeRefundEvent,
} from "@/modules/return/return.refund";
import { env } from "@/config/env.config";
import { Sentry, sentryEnabled } from "@/config/sentry";
import { processStripeEvent } from "@/webhook/stripe-event.service";

const router = express.Router();
const stripe = new Stripe(env.STRIPE_SECRET_KEY);

/** Maps a Stripe event to the order in its metadata. */
const orderIdFrom = (metadata: Record<string, string> | null | undefined) =>
  metadata?.orderId;

const orderIdFromEvent = (event: Stripe.Event) => {
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.expired": {
      const session = event.data.object as unknown as {
        metadata?: Record<string, string>;
      };
      return orderIdFrom(session.metadata) ?? null;
    }
    case "payment_intent.succeeded":
    case "payment_intent.payment_failed": {
      const intent = event.data.object as unknown as {
        metadata?: Record<string, string>;
      };
      return orderIdFrom(intent.metadata) ?? null;
    }
    case "refund.created":
    case "refund.updated":
    case "refund.failed": {
      const refund = event.data.object as unknown as {
        metadata?: Record<string, string>;
      };
      return orderIdFrom(refund.metadata) ?? null;
    }
    case "charge.refunded": {
      const charge = event.data.object as unknown as {
        metadata?: Record<string, string>;
      };
      return orderIdFrom(charge.metadata) ?? null;
    }
    default:
      return null;
  }
};

const handleStripeEvent = async (event: Stripe.Event) => {
  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as unknown as {
        payment_intent?: string | null;
        metadata?: Record<string, string>;
      };
      const orderId = orderIdFrom(session.metadata);

      if (orderId) await markOrderPaid(orderId, session.payment_intent);
      break;
    }
    case "payment_intent.succeeded": {
      const intent = event.data.object as unknown as {
        id: string;
        metadata?: Record<string, string>;
      };
      const orderId = orderIdFrom(intent.metadata);

      if (orderId) await markOrderPaid(orderId, intent.id);
      break;
    }
    // Abandoned session and refused card have the same outcome: no money.
    case "checkout.session.expired":
    case "payment_intent.payment_failed": {
      const intent = event.data.object as unknown as {
        metadata?: Record<string, string>;
      };
      const orderId = orderIdFrom(intent.metadata);

      if (orderId) await markOrderPaymentFailed(orderId);
      break;
    }
    case "refund.created":
    case "refund.updated":
    case "refund.failed": {
      await reconcileStripeRefundEvent({
        eventId: event.id,
        eventType: event.type,
        refund: event.data.object as unknown as {
          id: string;
          status: string;
          amount: number;
          metadata?: Record<string, string> | null;
        },
      });
      break;
    }
    case "charge.refunded": {
      const charge = event.data.object as unknown as {
        refunds?: {
          data?: {
            id: string;
            status: string;
            amount: number;
            metadata?: Record<string, string> | null;
          }[];
        };
      };

      for (const refund of charge.refunds?.data ?? []) {
        await reconcileStripeRefundEvent({
          eventId: event.id,
          eventType: event.type,
          refund,
        });
      }
      break;
    }
    default:
      break;
  }
};

const reportWebhookError = (
  event: Stripe.Event,
  orderId: string | null,
  error: unknown,
) => {
  if (!sentryEnabled) return;

  Sentry.withScope((scope) => {
    scope.setTag("route", "/webhook");
    scope.setTag("stripeEventId", event.id);
    scope.setTag("stripeEventType", event.type);
    if (orderId) scope.setTag("orderId", orderId);
    Sentry.captureException(error);
  });
};

router.post(
  "/webhook",
  express.raw({ type: "application/json" }),
  async (req: Request, res: Response) => {
    const sig = req.headers["stripe-signature"];

    let event: Stripe.Event;

    try {
      event = stripe.webhooks.constructEvent(
        req.body,
        sig!,
        env.STRIPE_WEBHOOK_SECRET,
      );
    } catch (err) {
      return res.status(400).send(`Webhook Error: ${(err as Error).message}`);
    }

    const orderId = orderIdFromEvent(event);
    const refundEvent = isStripeRefundEventType(event.type);

    if (!orderId && !refundEvent) return res.status(200).send("OK");

    try {
      const result = await processStripeEvent(
        { id: event.id, type: event.type, orderId: orderId ?? undefined },
        () => handleStripeEvent(event),
      );

      if (result === "in-progress") {
        return res
          .status(409)
          .send("Webhook event is already being processed; retry later.");
      }
    } catch (err) {
      reportWebhookError(event, orderId, err);
      return res.status(500).send("Webhook processing error");
    }

    res.status(200).send("OK");
  },
);

export default router;
