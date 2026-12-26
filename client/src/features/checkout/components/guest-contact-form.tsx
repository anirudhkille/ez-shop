import type { InputHTMLAttributes, ReactNode } from "react";

import { Mail, Phone, User } from "lucide-react";

import {
  AddressAutocompleteCombobox,
  type TResolvedAddressFields,
} from "@/features/account";
import {
  sanitizePhoneInput,
  sanitizeZipInput,
} from "@/shared/lib/validation-patterns";

import { guestErrors } from "../lib/guest-validation";
import type { GuestDetails } from "../types";

const inputClass =
  "bg-background border-brand-border font-body text-foreground placeholder:text-muted-foreground focus:border-brand-orange w-full rounded-xl border py-3 text-sm transition-colors focus:outline-none";

function Label({
  htmlFor,
  children,
  required: isRequired,
}: {
  htmlFor: string;
  children: ReactNode;
  required?: boolean;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className="font-body text-foreground mb-1.5 block text-xs font-semibold tracking-[0.18em] uppercase"
    >
      {children} {isRequired && <span className="text-sale">*</span>}
    </label>
  );
}

function FieldError({ id, message }: { id?: string; message?: string }) {
  if (!message) return null;

  return (
    <p id={id} role="alert" className="text-destructive mt-1.5 text-xs">
      {message}
    </p>
  );
}

function IconInput({
  id,
  icon,
  value,
  onChange,
  placeholder,
  type = "text",
  inputMode,
  autoComplete,
  maxLength,
  error,
}: {
  id: string;
  icon: ReactNode;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  type?: string;
  inputMode?: InputHTMLAttributes<HTMLInputElement>["inputMode"];
  autoComplete?: string;
  maxLength?: number;
  error?: string;
}) {
  return (
    <div>
      <div className="relative">
        <span className="text-muted-foreground absolute top-1/2 left-3 -translate-y-1/2">
          {icon}
        </span>
        <input
          id={id}
          type={type}
          inputMode={inputMode}
          autoComplete={autoComplete}
          maxLength={maxLength}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`${inputClass} pr-4 pl-9`}
        />
      </div>
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

type Props = {
  guest: GuestDetails;
  onChange: (field: keyof GuestDetails, value: string) => void;
  showErrors: boolean;
};

function GuestAddressFields({
  guest,
  onChange,
  onSelectAddress,
  errors,
}: {
  guest: GuestDetails;
  onChange: (field: keyof GuestDetails, value: string) => void;
  onSelectAddress: (resolved: TResolvedAddressFields) => void;
  errors: ReturnType<typeof guestErrors>;
}) {
  return (
    <div className="border-brand-border pt-4">
      <p className="font-body text-muted-foreground mb-4 text-xs font-semibold tracking-[0.18em] uppercase">
        Delivery Address
      </p>

      <div className="space-y-4">
        <div>
          <Label htmlFor="guest-line1" required>
            Address Line 1
          </Label>
          <AddressAutocompleteCombobox
            id="guest-line1"
            value={guest.addressLine1}
            onChange={(v) => onChange("addressLine1", v)}
            onSelectAddress={onSelectAddress}
            placeholder="123 Main Street"
            invalid={Boolean(errors.addressLine1)}
            describedBy={errors.addressLine1 ? "guest-line1-error" : undefined}
            className="rounded-xl py-3"
          />
          <FieldError id="guest-line1-error" message={errors.addressLine1} />
        </div>

        <div>
          <Label htmlFor="guest-line2">Address Line 2</Label>
          <input
            id="guest-line2"
            value={guest.addressLine2}
            onChange={(e) => onChange("addressLine2", e.target.value)}
            placeholder="Apartment, suite, etc."
            className={`${inputClass} px-4`}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label htmlFor="guest-city" required>
              City
            </Label>
            <input
              id="guest-city"
              value={guest.city}
              onChange={(e) => onChange("city", e.target.value)}
              placeholder="Mumbai"
              aria-invalid={Boolean(errors.city)}
              aria-describedby={errors.city ? "guest-city-error" : undefined}
              className={`${inputClass} px-4`}
            />
            <FieldError id="guest-city-error" message={errors.city} />
          </div>
          <div>
            <Label htmlFor="guest-state" required>
              State
            </Label>
            <input
              id="guest-state"
              value={guest.state}
              onChange={(e) => onChange("state", e.target.value)}
              placeholder="Maharashtra"
              aria-invalid={Boolean(errors.state)}
              aria-describedby={errors.state ? "guest-state-error" : undefined}
              className={`${inputClass} px-4`}
            />
            <FieldError id="guest-state-error" message={errors.state} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label htmlFor="guest-zip" required>
              ZIP Code
            </Label>
            <input
              id="guest-zip"
              value={guest.zipCode}
              onChange={(e) =>
                onChange("zipCode", sanitizeZipInput(e.target.value))
              }
              placeholder="400001"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={12}
              aria-invalid={Boolean(errors.zipCode)}
              aria-describedby={errors.zipCode ? "guest-zip-error" : undefined}
              className={`${inputClass} px-4`}
            />
            <FieldError id="guest-zip-error" message={errors.zipCode} />
          </div>
          <div>
            <Label htmlFor="guest-country" required>
              Country
            </Label>
            <input
              id="guest-country"
              value={guest.country}
              onChange={(e) => onChange("country", e.target.value)}
              placeholder="India"
              aria-invalid={Boolean(errors.country)}
              aria-describedby={
                errors.country ? "guest-country-error" : undefined
              }
              className={`${inputClass} px-4`}
            />
            <FieldError id="guest-country-error" message={errors.country} />
          </div>
        </div>
      </div>
    </div>
  );
}

export function GuestContactForm({ guest, onChange, showErrors }: Props) {
  const contactErrors = showErrors ? guestErrors(guest, "contact") : {};
  const addressErrors = showErrors ? guestErrors(guest, "address") : {};

  const onSelectAddress = (resolved: TResolvedAddressFields) => {
    onChange("addressLine1", resolved.addressLine1);
    if (resolved.city) onChange("city", resolved.city);
    if (resolved.state) onChange("state", resolved.state);
    if (resolved.zipCode)
      onChange("zipCode", sanitizeZipInput(resolved.zipCode));
    if (resolved.country) onChange("country", resolved.country);
  };

  return (
    <div className="space-y-4">
      <div>
        <Label htmlFor="guest-name" required>
          Full Name
        </Label>
        <IconInput
          id="guest-name"
          icon={<User size={14} />}
          value={guest.name}
          onChange={(v) => onChange("name", v)}
          placeholder="John Doe"
          error={contactErrors.name}
        />
      </div>

      <div>
        <Label htmlFor="guest-email" required>
          Email
        </Label>
        <IconInput
          id="guest-email"
          type="email"
          icon={<Mail size={14} />}
          value={guest.email}
          onChange={(v) => onChange("email", v)}
          placeholder="john@example.com"
          error={contactErrors.email}
        />
      </div>

      <div>
        <Label htmlFor="guest-phone" required>
          Phone
        </Label>
        <IconInput
          id="guest-phone"
          type="tel"
          inputMode="numeric"
          autoComplete="tel"
          maxLength={20}
          icon={<Phone size={14} />}
          value={guest.phone}
          onChange={(v) => onChange("phone", sanitizePhoneInput(v))}
          placeholder="+91 98765 43210"
          error={contactErrors.phone}
        />
      </div>

      <GuestAddressFields
        guest={guest}
        onChange={onChange}
        onSelectAddress={onSelectAddress}
        errors={addressErrors}
      />
    </div>
  );
}
