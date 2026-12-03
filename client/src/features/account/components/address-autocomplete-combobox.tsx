import { useEffect, useId, useRef } from "react";
import type { KeyboardEvent } from "react";

import { Loader2, MapPin } from "lucide-react";

import { Input } from "@/shared/components/ui/input";
import { cn } from "@/shared/lib/utils";

import { useAddressAutocomplete } from "../hooks/use-address-autocomplete";

export type TResolvedAddressFields = {
  addressLine1: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
};

type AddressAutocompleteComboboxProps = {
  id: string;
  value: string;
  onChange: (value: string) => void;
  onSelectAddress: (address: TResolvedAddressFields) => void;
  placeholder?: string;
  className?: string;
  invalid?: boolean;
  describedBy?: string;
  onBlur?: () => void;
};

function SuggestionList({
  listboxId,
  suggestions,
  activeIndex,
  setActiveIndex,
  onSelect,
}: {
  listboxId: string;
  suggestions: ReturnType<typeof useAddressAutocomplete>["suggestions"];
  activeIndex: number;
  setActiveIndex: (index: number) => void;
  onSelect: (index: number) => void;
}) {
  return (
    <div
      id={listboxId}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="listbox"
      aria-label="Address suggestions"
      className="border-brand-border bg-card text-foreground absolute z-50 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border shadow-none"
    >
      {suggestions.map((suggestion, index) => (
        <div
          key={suggestion.mapboxId}
          id={`${listboxId}-option-${index}`}
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
          role="option"
          aria-selected={index === activeIndex}
          tabIndex={-1}
          onMouseDown={(event) => event.preventDefault()}
          onMouseEnter={() => setActiveIndex(index)}
          onClick={() => onSelect(index)}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              onSelect(index);
            }
          }}
          className={cn(
            "flex cursor-pointer items-start gap-2.5 px-3 py-2.5 text-sm",
            index === activeIndex && "bg-brand-orange/10"
          )}
        >
          <MapPin
            aria-hidden
            className={cn(
              "mt-0.5 size-4 shrink-0",
              index === activeIndex
                ? "text-brand-orange"
                : "text-muted-foreground"
            )}
          />
          <span className="min-w-0">
            <span className="block truncate font-medium">
              {suggestion.primaryText}
            </span>
            {suggestion.secondaryText && (
              <span className="text-muted-foreground block truncate text-xs">
                {suggestion.secondaryText}
              </span>
            )}
          </span>
        </div>
      ))}
    </div>
  );
}

function handleComboboxKeyDown(
  event: KeyboardEvent<HTMLInputElement>,
  {
    showSuggestions,
    suggestions,
    activeIndex,
    setActiveIndex,
    setIsOpen,
    onSelect,
  }: {
    showSuggestions: boolean;
    suggestions: ReturnType<typeof useAddressAutocomplete>["suggestions"];
    activeIndex: number;
    setActiveIndex: (index: number) => void;
    setIsOpen: (open: boolean) => void;
    onSelect: (index: number) => void;
  }
) {
  if (event.key === "Escape") {
    setIsOpen(false);
    return;
  }

  if (!showSuggestions) return;

  switch (event.key) {
    case "ArrowDown":
      event.preventDefault();
      setActiveIndex((activeIndex + 1) % suggestions.length);
      break;
    case "ArrowUp":
      event.preventDefault();
      setActiveIndex(
        activeIndex <= 0 ? suggestions.length - 1 : activeIndex - 1
      );
      break;
    case "Home":
      event.preventDefault();
      setActiveIndex(0);
      break;
    case "End":
      event.preventDefault();
      setActiveIndex(suggestions.length - 1);
      break;
    case "Enter":
      if (activeIndex >= 0) {
        event.preventDefault();
        onSelect(activeIndex);
      }
      break;
    case "Tab":
      setIsOpen(false);
      break;
    default:
      break;
  }
}

export function AddressAutocompleteCombobox({
  id,
  value,
  onChange,
  onSelectAddress,
  placeholder = "Start typing your address",
  className,
  invalid,
  describedBy,
  onBlur,
}: AddressAutocompleteComboboxProps) {
  const {
    suggestions,
    isSearching,
    isResolving,
    activeIndex,
    setActiveIndex,
    isOpen,
    setIsOpen,
    resolveSuggestion,
  } = useAddressAutocomplete(value);

  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement>(null);

  const showSuggestions = isOpen && suggestions.length > 0;
  const isBusy = isSearching || isResolving;

  const handleSelect = async (index: number) => {
    const suggestion = suggestions[index];
    if (!suggestion) return;

    try {
      onSelectAddress(await resolveSuggestion(suggestion));
    } catch {
      onSelectAddress({
        addressLine1: suggestion.primaryText,
        city: "",
        state: "",
        zipCode: "",
        country: "",
      });
    }
  };

  useEffect(() => {
    if (!isOpen) return;

    const onPointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [isOpen, setIsOpen]);

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) =>
    handleComboboxKeyDown(event, {
      showSuggestions,
      suggestions,
      activeIndex,
      setActiveIndex,
      setIsOpen,
      onSelect: (index) => void handleSelect(index),
    });

  return (
    <>
      <div className="relative" ref={containerRef}>
        <Input
          id={id}
          value={value}
          onChange={(event) => {
            onChange(event.target.value);
            setActiveIndex(-1);
            setIsOpen(true);
          }}
          onBlur={onBlur}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          autoComplete="off"
          spellCheck={false}
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
          role="combobox"
          aria-expanded={showSuggestions}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-invalid={invalid}
          aria-describedby={describedBy}
          aria-activedescendant={
            showSuggestions && activeIndex >= 0
              ? `${listboxId}-option-${activeIndex}`
              : undefined
          }
          className={cn("pr-10", className)}
        />

        {isBusy && (
          <Loader2
            aria-hidden
            className="text-muted-foreground absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin"
          />
        )}

        {showSuggestions && (
          <SuggestionList
            listboxId={listboxId}
            suggestions={suggestions}
            activeIndex={activeIndex}
            setActiveIndex={setActiveIndex}
            onSelect={(index) => void handleSelect(index)}
          />
        )}
      </div>

      {isSearching && !showSuggestions && (
        <p className="text-muted-foreground text-xs">Searching…</p>
      )}
    </>
  );
}
