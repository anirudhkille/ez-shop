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
            placeholder={placeholder}
            {...field}
            {...props}
            onChange={(event) =>
              field.onChange(
                sanitize ? sanitize(event.target.value) : event.target.value
              )
            }
          />

          {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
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
            placeholder={placeholder}
            {...field}
          />

          {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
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
              className={cn(
                "border-brand-border bg-background text-foreground font-body focus:border-brand-orange h-auto w-full rounded-xl px-4 py-4 text-sm shadow-none focus-visible:ring-0 data-[size=default]:h-auto",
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

          {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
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
  ...props
}: {
  name: Path<T>;
  control: Control<T>;
  placeholder?: string;
  icon: ReactNode;
  position?: "left" | "right";
} & React.ComponentProps<typeof FormInput<T>>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <div className="relative">
            <div
              className={cn(
                "text-muted-foreground absolute top-1/2 -translate-y-1/2",
                position === "left" ? "left-4" : "right-4"
              )}
            >
              {icon}
            </div>

            <Input
              {...field}
              {...props}
              className={cn(
                position === "left" ? "pr-5 pl-11" : "pr-11",
                props.className
              )}
            />
          </div>
          {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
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
