import { useId } from "react";

import { ImagePlus, X } from "lucide-react";

import { Image } from "@/shared/components/ui/img";

import {
  RETURN_PHOTO_LIMIT,
  RETURN_PHOTO_TYPES,
  type TReturnPhotoDraft,
} from "../lib/return-photos";

type ReturnPhotoUploadProps = {
  photos: TReturnPhotoDraft[];
  canAdd: boolean;
  disabled?: boolean;
  error?: string | null;
  onFiles: (files: File[]) => void;
  onRemove: (id: string) => void;
};

export function ReturnPhotoUpload({
  photos,
  canAdd,
  disabled = false,
  error,
  onFiles,
  onRemove,
}: ReturnPhotoUploadProps) {
  const inputId = useId();

  return (
    <div className="mt-3">
      <div className="flex flex-wrap items-center gap-2">
        {photos.map((photo) => (
          <div
            key={photo.id}
            className="border-brand-border bg-brand-surface-raised relative size-16 overflow-hidden rounded-lg border"
          >
            <Image
              src={photo.previewUrl}
              alt={photo.name || "Return photo"}
              className="object-cover"
            />

            {photo.status === "uploading" ? (
              <div className="bg-foreground/50 absolute inset-0 flex items-end">
                <progress
                  aria-label={`Uploading ${photo.name}`}
                  value={photo.progress}
                  max={100}
                  className="accent-brand-orange h-1 w-full"
                />
              </div>
            ) : null}

            {photo.status === "error" ? (
              <div className="bg-destructive/80 absolute inset-0 flex items-center justify-center p-1 text-center">
                <span className="font-body text-[9px] leading-tight text-white">
                  Upload failed
                </span>
              </div>
            ) : null}

            <button
              type="button"
              onClick={() => onRemove(photo.id)}
              aria-label={`Remove ${photo.name || "photo"}`}
              className="bg-foreground/70 hover:bg-foreground absolute top-0.5 right-0.5 flex size-5 items-center justify-center rounded-full text-white transition-colors"
            >
              <X size={11} aria-hidden />
            </button>
          </div>
        ))}

        {canAdd ? (
          <label
            htmlFor={inputId}
            className={`border-brand-border text-muted-foreground hover:border-brand-orange/50 hover:text-brand-orange font-body inline-flex size-16 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed text-[10px] font-semibold transition-colors ${
              disabled ? "pointer-events-none opacity-50" : ""
            }`}
          >
            <ImagePlus size={16} aria-hidden />
            Add photo
            <input
              id={inputId}
              type="file"
              multiple
              accept={RETURN_PHOTO_TYPES.join(",")}
              className="sr-only"
              disabled={disabled}
              onChange={(event) => {
                onFiles(Array.from(event.target.files ?? []));
                event.target.value = "";
              }}
            />
          </label>
        ) : null}
      </div>

      <p className="font-body text-muted-foreground mt-2 text-[11px]">
        Up to {RETURN_PHOTO_LIMIT} photos for the whole return · 5 MB each.
        JPEG, PNG, WebP, AVIF or GIF.
      </p>

      {photos.some((photo) => photo.status === "error") ? (
        <p role="alert" className="font-body text-destructive mt-1 text-xs">
          {photos.find((photo) => photo.status === "error")?.error ??
            "A photo failed to upload. Remove it and try again."}
        </p>
      ) : null}

      {error ? (
        <p role="alert" className="font-body text-destructive mt-1 text-xs">
          {error}
        </p>
      ) : null}
    </div>
  );
}
