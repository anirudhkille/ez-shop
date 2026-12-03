import { Check, Pencil, X } from "lucide-react";

import { sanitizePhoneInput } from "@/shared/lib/validation-patterns";

import { useProfileForm } from "../hooks/use-profile-form";
import { PanelCard } from "./panel";

function ProfileActions({
  isEditing,
  isPending,
  onCancel,
  onSave,
  onEdit,
}: {
  isEditing: boolean;
  isPending: boolean;
  onCancel: () => void;
  onSave: () => void;
  onEdit: () => void;
}) {
  if (!isEditing) {
    return (
      <button
        type="button"
        onClick={onEdit}
        className="font-body text-brand-orange hover:text-brand-orange/80 flex items-center gap-1 text-xs font-semibold"
      >
        <Pencil size={13} /> Edit
      </button>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={onCancel}
        className="font-body text-muted-foreground hover:text-foreground flex items-center gap-1 text-xs font-semibold"
      >
        <X size={13} /> Cancel
      </button>
      <button
        type="button"
        onClick={onSave}
        disabled={isPending}
        className="bg-brand-orange text-primary-foreground font-body flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-60"
      >
        <Check size={13} /> Save
      </button>
    </div>
  );
}

type ProfileForm = ReturnType<typeof useProfileForm>["form"];

function PhoneField({
  form,
  className,
}: {
  form: ProfileForm;
  className: string;
}) {
  const phoneError = form.formState.errors.phone;

  return (
    <>
      <input
        type="tel"
        inputMode="numeric"
        autoComplete="tel"
        maxLength={20}
        aria-label="Phone number"
        aria-invalid={Boolean(phoneError)}
        aria-describedby={phoneError ? "profile-phone-error" : undefined}
        className={className}
        {...form.register("phone")}
        onInput={(event) => {
          const input = event.currentTarget;
          const cleaned = sanitizePhoneInput(input.value);

          if (cleaned !== input.value) {
            input.value = cleaned;
            form.setValue("phone", cleaned, {
              shouldDirty: true,
              shouldValidate: true,
            });
          }
        }}
      />
      {phoneError && (
        <p id="profile-phone-error" className="text-destructive mt-1 text-xs">
          {phoneError.message}
        </p>
      )}
    </>
  );
}

export function ProfileCard() {
  const {
    form,
    isEditing,
    isPending,
    displayName,
    savedPhone,
    email,
    memberSince,
    beginEdit,
    cancel,
    save,
  } = useProfileForm();

  const fieldClass =
    "bg-background border-brand-border focus:border-brand-orange font-body text-foreground w-full rounded-lg border px-3 py-1.5 text-right text-sm focus:outline-none";

  return (
    <PanelCard
      title="Personal info"
      action={
        <ProfileActions
          isEditing={isEditing}
          isPending={isPending}
          onCancel={cancel}
          onSave={save}
          onEdit={beginEdit}
        />
      }
    >
      <form onSubmit={save}>
        <dl className="divide-brand-border/40 divide-y">
          <div className="flex items-center justify-between gap-4 py-3 first:pt-0">
            <dt className="font-body text-muted-foreground text-sm">
              Display name
            </dt>
            <dd className="min-w-0 flex-1 text-right">
              {isEditing ? (
                <input
                  type="text"
                  aria-label="Display name"
                  className={fieldClass}
                  {...form.register("name")}
                />
              ) : (
                <span className="font-body text-foreground text-sm font-medium">
                  {displayName}
                </span>
              )}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-4 py-3">
            <dt className="font-body text-muted-foreground text-sm">
              Phone number
              <span className="font-body text-muted-foreground/70 block text-xs">
                Used for delivery updates
              </span>
            </dt>
            <dd className="min-w-0 flex-1 text-right">
              {isEditing ? (
                <PhoneField form={form} className={fieldClass} />
              ) : savedPhone ? (
                <span className="font-body text-foreground text-sm font-medium">
                  {savedPhone}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={beginEdit}
                  className="font-body text-brand-orange text-sm font-semibold"
                >
                  + Add phone
                </button>
              )}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-4 py-3">
            <dt className="font-body text-muted-foreground text-sm">
              Email
              <span className="font-body text-muted-foreground/70 block text-xs">
                Used for order updates and receipts
              </span>
            </dt>
            <dd className="font-body text-foreground truncate text-sm font-medium">
              {email}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-4 py-3 last:pb-0">
            <dt className="font-body text-muted-foreground text-sm">
              Member since
            </dt>
            <dd className="font-body text-foreground text-sm font-medium">
              {memberSince
                ? new Date(memberSince).toLocaleDateString("en-IN", {
                    month: "long",
                    year: "numeric",
                  })
                : "—"}
            </dd>
          </div>
        </dl>
      </form>
    </PanelCard>
  );
}
