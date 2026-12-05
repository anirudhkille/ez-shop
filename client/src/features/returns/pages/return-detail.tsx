import { useState } from "react";

import { Link, useParams } from "react-router";

import { toast } from "sonner";

import { ArrowLeft, RotateCcw } from "lucide-react";

import { Container } from "@/shared/components/container";
import { Head } from "@/shared/components/head";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";

import { ReturnStatusPill } from "../components/return-status-pill";
import { ReturnTimeline } from "../components/return-timeline";
import { useCancelReturn, useReturnDetail } from "../hooks/use-returns";
import { getReturnErrorMessage } from "../lib/return-errors";
import { formatReturnDate } from "../lib/return-format";
import {
  ReturnItemsSection,
  ReturnOrderSection,
  ReturnRefundSection,
  ReturnRejectionSection,
} from "./return-detail-sections";

function CancelReturnDialog({
  open,
  onOpenChange,
  returnId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnId: string;
}) {
  const cancelReturn = useCancelReturn();

  const handleCancel = async () => {
    try {
      await cancelReturn.mutateAsync(returnId);
      toast.success("Return cancelled");
      onOpenChange(false);
    } catch (error) {
      toast.error(
        getReturnErrorMessage(error, "Could not cancel this return.")
      );
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-brand-border bg-card rounded-2xl">
        <DialogHeader>
          <DialogTitle className="font-display text-foreground text-xl">
            Cancel this return?
          </DialogTitle>
          <DialogDescription>
            This withdraws your return request. You can start a new return later
            while the 30-day window is still open.
          </DialogDescription>
        </DialogHeader>

        <DialogFooter className="gap-3">
          <Button
            variant="outline"
            className="rounded-xl"
            onClick={() => onOpenChange(false)}
            disabled={cancelReturn.isPending}
          >
            Keep return
          </Button>
          <Button
            variant="destructive"
            className="rounded-xl"
            onClick={handleCancel}
            disabled={cancelReturn.isPending}
          >
            {cancelReturn.isPending ? "Cancelling…" : "Cancel return"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function ReturnDetail() {
  const { returnId = "" } = useParams();
  const { data, isLoading, isError } = useReturnDetail(returnId);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const detail = data?.data;

  if (isLoading) {
    return (
      <>
        <Head
          title="Loading Return | EZ Shop"
          description="Loading return details from EZ Shop."
          noIndex
        />
        <Container className="mt-10 max-w-4xl px-5 py-16 sm:px-8 md:px-10">
          <div className="bg-muted-foreground/20 h-6 w-40 animate-pulse rounded" />
          <div className="bg-card border-brand-border mt-6 h-48 animate-pulse rounded-2xl border" />
          <div className="bg-card border-brand-border mt-6 h-64 animate-pulse rounded-2xl border" />
        </Container>
      </>
    );
  }

  if (isError || !detail) {
    return (
      <>
        <Head title="Return Not Found | EZ Shop" noIndex />
        <Container className="mt-10 max-w-4xl px-5 py-16 sm:px-8 md:px-10">
          <Link
            to="/account/returns"
            className="font-body text-brand-orange hover:text-brand-orange/80 inline-flex items-center gap-1 text-sm transition-colors"
          >
            <ArrowLeft size={14} /> Back to returns
          </Link>
          <div className="bg-card border-brand-border mt-6 rounded-2xl border p-12 text-center">
            <RotateCcw
              size={40}
              className="text-muted-foreground/40 mx-auto mb-4"
              aria-hidden
            />
            <h1 className="font-display text-foreground text-2xl font-bold uppercase">
              Return not found
            </h1>
            <p className="font-body text-muted-foreground mt-2 text-sm">
              We could not load this return. It may belong to another account,
              or the link may be incorrect.
            </p>
          </div>
        </Container>
      </>
    );
  }

  return (
    <>
      <Head
        title={`Return #${detail._id} | EZ Shop`}
        description={`Details for return #${detail._id} at EZ Shop.`}
        noIndex
      />
      <Container className="mt-10 max-w-4xl px-5 py-16 sm:px-8 md:px-10">
        <Link
          to="/account/returns"
          className="font-body text-brand-orange hover:text-brand-orange/80 inline-flex items-center gap-1 text-sm transition-colors"
        >
          <ArrowLeft size={14} /> Back to returns
        </Link>

        <div className="mt-4 mb-8 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-foreground text-xl font-black break-all sm:text-2xl">
              Return #{detail._id}
            </h1>
            <p className="font-body text-muted-foreground mt-1 text-sm">
              Requested {formatReturnDate(detail.requestedAt)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <ReturnStatusPill status={detail.status} />
            {detail.status === "requested" ? (
              <Button
                variant="outline"
                size="sm"
                className="rounded-full"
                onClick={() => setConfirmOpen(true)}
              >
                Cancel return
              </Button>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <section className="bg-card border-brand-border rounded-2xl border p-5">
            <h2 className="font-display text-foreground mb-4 text-base font-bold uppercase">
              Status
            </h2>
            <ReturnTimeline detail={detail} />
          </section>

          <ReturnOrderSection detail={detail} />
        </div>

        <div className="mt-6 space-y-6">
          <ReturnItemsSection detail={detail} />

          <ReturnRejectionSection reason={detail.rejectionReason} />

          <ReturnRefundSection detail={detail} />
        </div>

        <CancelReturnDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          returnId={detail._id}
        />
      </Container>
    </>
  );
}
