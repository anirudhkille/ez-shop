import { type ReactNode } from "react";

import {
  type Control,
  Controller,
  type FieldValues,
  type Path,
} from "react-hook-form";

import { cn } from "@/shared/lib/utils";

import { Field, FieldError, FieldLabel } from "./field";
import { Input } from "./input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./select";
import { Textarea } from "./textarea";

type Option = {
  label: string;
  value: string | number;
};

function FormInput<T extends FieldValues>({
  name,
  control,
  label,
  placeholder,
  optional,
  sanitize,
  ...props
}: {
  name: Path<T>;
  control: Control<T>;
  label?: string;
  placeholder?: string;
  optional?: boolean;
  sanitize?: (value: string) => string;
} & React.ComponentProps<typeof Input>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          {label && (
            <FieldLabel htmlFor={name}>
              {label}
              {optional && (
                <span className="text-muted-foreground text-xs font-normal">
                  optional
                </span>
              )}
            </FieldLabel>
          )}

          <Input
            id={name}
            aria-invalid={fieldState.invalid}
            aria-describedby={fieldState.invalid ? `${name}-error` : undefined}
            placeholder={placeholder}
            {...field}
            {...props}
            onChange={(event) =>
              field.onChange(
                sanitize ? sanitize(event.target.value) : event.target.value
              )
            }
          />

          {fieldState.invalid && (
            <FieldError id={`${name}-error`} errors={[fieldState.error]} />
          )}
        </Field>
      )}
    />
  );
}

function FormTextarea<T extends FieldValues>({
  name,
  control,
  label,
  placeholder,
}: {
  name: Path<T>;
  control: Control<T>;
  label: string;
  placeholder?: string;
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={name}>{label}</FieldLabel>

          <Textarea
            id={name}
            aria-invalid={fieldState.invalid}
            aria-describedby={fieldState.invalid ? `${name}-error` : undefined}
            placeholder={placeholder}
            className="rounded-2xl"
            {...field}
          />

          {fieldState.invalid && (
            <FieldError id={`${name}-error`} errors={[fieldState.error]} />
          )}
        </Field>
      )}
    />
  );
}

function FormSelect<T extends FieldValues>({
  name,
  control,
  label,
  options,
  placeholder = "Select an option",
  disabled = false,
  className,
}: {
  name: Path<T>;
  control: Control<T>;
  label: string;
  options: Option[];
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={name}>{label}</FieldLabel>

          <Select
            onValueChange={field.onChange}
            value={field.value || ""}
            disabled={disabled}
          >
            <SelectTrigger
              id={name}
              aria-invalid={fieldState.invalid}
              aria-describedby={
                fieldState.invalid ? `${name}-error` : undefined
              }
              className={cn(
                "border-brand-border bg-background text-foreground font-body focus:border-brand-orange aria-invalid:border-destructive aria-invalid:ring-destructive/20 focus-visible:ring-brand-orange/40 h-auto w-full rounded-full px-4 py-4 text-sm shadow-none focus-visible:ring-2 data-[size=default]:h-auto",
                className
              )}
            >
              <SelectValue placeholder={placeholder} />
            </SelectTrigger>

            <SelectContent>
              {options.map((opt) => (
                <SelectItem key={opt.value} value={String(opt.value)}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {fieldState.invalid && (
            <FieldError id={`${name}-error`} errors={[fieldState.error]} />
          )}
        </Field>
      )}
    />
  );
}

function FormInputWithIcon<T extends FieldValues>({
  name,
  control,
  icon,
  position = "left",
  label,
  optional,
  sanitize,
  placeholder,
  ...props
}: {
  name: Path<T>;
  control: Control<T>;
  label?: string;
  placeholder?: string;
  optional?: boolean;
  sanitize?: (value: string) => string;
  icon: ReactNode;
  position?: "left" | "right";
} & React.ComponentProps<typeof Input>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          {label && (
            <FieldLabel htmlFor={name}>
              {label}
              {optional && (
                <span className="text-muted-foreground text-xs font-normal">
                  optional
                </span>
              )}
            </FieldLabel>
          )}

          <div className="relative">
            <div
              aria-hidden="true"
              className={cn(
                "text-muted-foreground absolute top-1/2 -translate-y-1/2",
                position === "left" ? "left-4" : "right-4"
              )}
            >
              {icon}
            </div>

            <Input
              placeholder={placeholder}
              {...field}
              {...props}
              id={name}
              aria-invalid={fieldState.invalid}
              aria-describedby={
                fieldState.invalid ? `${name}-error` : undefined
              }
              onChange={(event) =>
                field.onChange(
                  sanitize ? sanitize(event.target.value) : event.target.value
                )
              }
              className={cn(
                position === "left" ? "pr-5 pl-11" : "pr-11",
                props.className
              )}
            />
          </div>
          {fieldState.invalid && (
            <FieldError id={`${name}-error`} errors={[fieldState.error]} />
          )}
        </Field>
      )}
    />
  );
}

function FormLabel({
  htmlFor,
  children,
}: {
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <FieldLabel
      className="font-body text-muted-foreground text-xs font-semibold tracking-wider uppercase"
      htmlFor={htmlFor}
    >
      {children}
    </FieldLabel>
  );
}

export { FormInput, FormTextarea, FormSelect, FormInputWithIcon, FormLabel };
