"use client";

import React from "react";

import { useRouter } from "next/navigation";

import { toast } from "sonner";

import { Trash2 } from "lucide-react";

import { clientFetch } from "@/lib/client-api";

import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

import {
  RecentOrdersCard,
  UserProfileCard,
  UserStatsCards,
} from "@/features/users/user-detail-cards";
import {
  AddressesCard,
  WishlistCard,
} from "@/features/users/user-wishlist-address-cards";

import type { IUserAdminDetail } from "@/types";

interface UserDetailProps {
  detail: IUserAdminDetail;
}

export default function UserDetail({ detail }: UserDetailProps) {
  const router = useRouter();
  const { user, stats, orders, wishlist, addresses } = detail;
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [confirmingDelete, setConfirmingDelete] = React.useState(false);

  const handleDelete = async () => {
    if (!confirmingDelete) {
      setConfirmingDelete(true);
      return;
    }

    setIsDeleting(true);
    try {
      const response = await clientFetch(`/api/user/${user._id}`, {
        method: "DELETE",
      });
      if (response.ok) {
        toast.success("User deleted");
        router.push("/dashboard/users");
      } else {
        toast.error("Failed to delete user");
      }
    } catch {
      toast.error("Failed to delete user");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <UserStatsCards stats={stats} />

      <UserProfileCard user={user} stats={stats} />

      <RecentOrdersCard orders={orders} orderCount={stats.orderCount} />

      <div className="grid gap-6 lg:grid-cols-2">
        <WishlistCard wishlist={wishlist} />
        <AddressesCard addresses={addresses} />
      </div>

      <Separator />

      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant={confirmingDelete ? "destructive" : "outline"}
          onClick={handleDelete}
          disabled={isDeleting}
        >
          <Trash2 className="mr-2 h-4 w-4" />
          {isDeleting
            ? "Deleting…"
            : confirmingDelete
              ? "Confirm delete"
              : "Delete User"}
        </Button>
        {confirmingDelete && !isDeleting ? (
          <Button variant="ghost" onClick={() => setConfirmingDelete(false)}>
            Cancel
          </Button>
        ) : null}
        {confirmingDelete ? (
          <p className="text-sm text-muted-foreground">
            Deleting {user.name || user.email} cannot be undone.
          </p>
        ) : null}
      </div>
    </div>
  );
}
