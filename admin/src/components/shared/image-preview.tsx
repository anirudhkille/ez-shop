"use client";

import Image from "next/image";

import { Crop, Loader2, Trash2Icon, Wand2 } from "lucide-react";

import { Button } from "@/components/ui/button";

interface ImagePreviewProps {
  src: string;
  index: number;
  busy: boolean;
  disabled: boolean;
  enableEditing: boolean;
  onRemove: (index: number) => void;
  onCrop: (index: number) => void;
  onRemoveBackground: (index: number) => void;
}

export function ImagePreview({
  src,
  index,
  busy,
  disabled,
  enableEditing,
  onRemove,
  onCrop,
  onRemoveBackground,
}: ImagePreviewProps) {
  return (
    <div className="relative w-fit">
      <Image
        src={src}
        alt="Preview"
        height={120}
        width={120}
        className="size-24 rounded-none border bg-muted object-contain"
      />
      {busy ? (
        <div className="absolute inset-0 flex items-center justify-center rounded-none bg-background/70">
          <Loader2 className="size-5 animate-spin text-muted-foreground" />
        </div>
      ) : null}
      <Button
        type="button"
        variant="destructive"
        size="icon"
        className="absolute top-1 right-1 size-6"
        aria-label="Remove image"
        disabled={disabled}
        onClick={() => onRemove(index)}
      >
        <Trash2Icon className="size-4" />
      </Button>
      {enableEditing ? (
        <div className="absolute inset-x-0 bottom-0 flex justify-center gap-1 p-1">
          <Button
            type="button"
            variant="secondary"
            size="icon"
            className="size-6"
            aria-label="Crop image"
            title="Crop image"
            disabled={disabled}
            onClick={() => onCrop(index)}
          >
            <Crop className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="icon"
            className="size-6"
            aria-label="Remove background"
            title="Remove background"
            disabled={disabled}
            onClick={() => onRemoveBackground(index)}
          >
            <Wand2 className="size-3.5" />
          </Button>
        </div>
      ) : null}
    </div>
  );
}
