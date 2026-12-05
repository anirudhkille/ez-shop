"use client";

import Image from "next/image";

import { Heart, MapPin } from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import type { IUserAdminDetail } from "@/types";

import { effectivePrice, formatPrice } from "./user-detail-utils";

type Detail = IUserAdminDetail;

export function WishlistCard({ wishlist }: { wishlist: Detail["wishlist"] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Heart className="h-4 w-4" />
          Wishlist
        </CardTitle>
        <CardDescription>
          {wishlist.length === 0
            ? "Nothing saved yet."
            : `${wishlist.length} saved item${wishlist.length === 1 ? "" : "s"}`}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {wishlist.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            This customer&apos;s wishlist is empty.
          </p>
        ) : (
          <ul className="space-y-3">
            {wishlist.map((item) => (
              <li
                key={item._id}
                className="flex items-center gap-3 rounded-none border p-2"
              >
                {item.image ? (
                  <Image
                    height={48}
                    width={48}
                    src={item.image}
                    alt={item.name}
                    className="h-12 w-12 rounded-none object-cover"
                  />
                ) : (
                  <div className="h-12 w-12 rounded-none bg-muted" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{item.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {formatPrice(
                      effectivePrice(item.price, item.discountPrice)
                    )}
                  </p>
                </div>
                {item.publish === false ? (
                  <span className="text-xs text-muted-foreground">
                    Unpublished
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

export function AddressesCard({
  addresses,
}: {
  addresses: Detail["addresses"];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MapPin className="h-4 w-4" />
          Addresses
        </CardTitle>
        <CardDescription>
          {addresses.length === 0
            ? "No saved addresses."
            : `${addresses.length} saved`}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {addresses.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            This customer has no saved addresses.
          </p>
        ) : (
          <ul className="space-y-3">
            {addresses.map((address) => (
              <li key={address._id} className="rounded-none border p-3">
                <p className="font-medium">{address.name}</p>
                <p className="text-sm text-muted-foreground">
                  {address.addressLine1}
                  {address.addressLine2 ? `, ${address.addressLine2}` : ""}
                </p>
                <p className="text-sm text-muted-foreground">
                  {address.city}, {address.state} {address.zipCode}
                </p>
                <p className="text-sm text-muted-foreground">
                  {address.country} · {address.phone}
                </p>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
