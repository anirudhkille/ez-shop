import { useState } from "react";

import { Link } from "react-router";

import { ArrowLeft, Edit2, MapPin, Plus, Trash2 } from "lucide-react";

import type { TAddress } from "@/features/account";
import { Container } from "@/shared/components/container";
import { Head } from "@/shared/components/head";
import { Button } from "@/shared/components/ui/button";

import { AddressModal } from "../components/address-modal";
import {
  useAddresss,
  useDeleteAddress,
  useUpdateAddress,
} from "../hooks/use-address";

function AddressCard({
  address,
  onEdit,
  onDelete,
  onSetDefault,
}: {
  address: TAddress;
  onEdit: (address: TAddress) => void;
  onDelete: (id: string) => void;
  onSetDefault: (id: string) => void;
}) {
  return (
    <div className="bg-card border-brand-border rounded-2xl border p-6">
      <div className="flex items-start justify-between">
        <div>
          <div className="mb-3 flex items-center gap-2">
            <span className="font-body text-muted-foreground rounded-md bg-gray-100 px-3 py-1 text-xs font-semibold tracking-wider uppercase dark:bg-gray-800">
              {address.label}
            </span>
            {address.isDefault && (
              <span className="bg-brand-orange/10 text-brand-orange rounded-md px-3 py-1 text-xs font-semibold tracking-wider uppercase">
                Default
              </span>
            )}
          </div>
          <p className="font-body text-foreground text-base font-semibold">
            {address.name} â€” {address.phone}
          </p>
          <p className="font-body text-muted-foreground mt-1 text-sm">
            {address.addressLine1}
            {address.addressLine2 ? `, ${address.addressLine2}` : ""}
          </p>
          <p className="font-body text-muted-foreground text-sm">
            {address.city}, {address.state} - {address.zipCode}
          </p>
          <p className="font-body text-muted-foreground text-sm">
            {address.country}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onEdit(address)}
            className="border-brand-border"
            aria-label={`Edit address for ${address.name}`}
          >
            <Edit2 size={16} />
          </Button>
          {!address.isDefault && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onSetDefault(address._id ?? "")}
              className="border-brand-border rounded-xl text-xs"
            >
              Set Default
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => onDelete(address._id ?? "")}
            className="border-brand-border text-destructive hover:bg-destructive/10 rounded-xl"
          >
            <Trash2 size={16} />
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function DeliveryAddresses() {
  const { data } = useAddresss();
  const { mutate: deleteAddress } = useDeleteAddress();
  const { mutate: updateAddress } = useUpdateAddress();

  const addresses: TAddress[] = data?.data ?? [];

  const [open, setOpen] = useState<"none" | "new" | "edit">("none");
  const [selectedAddress, setSelectedAddress] = useState<TAddress | null>(null);

  const handleEdit = (a: TAddress) => {
    setSelectedAddress(a);
    setOpen("edit");
  };

  const handleDelete = (id: string) => {
    deleteAddress(id);
  };

  const handleSetDefault = (id: string) => {
    updateAddress({ formData: { isDefault: true }, id });
  };

  return (
    <>
      <Head title="Delivery Addresses | EZ Shop" />
      <Container className="mt-10 max-w-4xl space-y-5 px-5 py-16 sm:px-8 md:space-y-8 md:px-10">
        <Link
          to="/account"
          className="font-body text-brand-orange hover:text-brand-orange/80 inline-flex items-center gap-1 text-sm transition-colors"
        >
          <ArrowLeft size={14} /> Back to Account
        </Link>
        <div className="mt-2 flex items-center justify-between">
          <h1 className="font-display text-foreground text-3xl font-black uppercase">
            Delivery Addresses
          </h1>
          <Button
            onClick={() => {
              setSelectedAddress(null);
              setOpen("new");
            }}
            className="bg-brand-orange hover:bg-brand-orange/90 gap-2 rounded-xl text-white"
          >
            <Plus size={16} /> Add New
          </Button>
        </div>

        {addresses.length === 0 ? (
          <div className="bg-card border-brand-border rounded-2xl border p-16 text-center">
            <MapPin className="text-muted-foreground mx-auto mb-4 h-12 w-12" />
            <p className="font-body text-muted-foreground mb-4">
              No saved addresses yet
            </p>
            <Button
              onClick={() => setOpen("new")}
              variant="outline"
              className="gap-2 rounded-xl"
            >
              <Plus size={16} /> Add Address
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            {addresses.map((address) => (
              <AddressCard
                key={address._id}
                address={address}
                onEdit={handleEdit}
                onDelete={handleDelete}
                onSetDefault={handleSetDefault}
              />
            ))}
          </div>
        )}
      </Container>

      <AddressModal
        isOpen={open === "new" || open === "edit"}
        onClose={() => {
          setOpen("none");
          setSelectedAddress(null);
        }}
        address={selectedAddress}
      />
    </>
  );
}
