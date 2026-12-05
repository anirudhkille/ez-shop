"use client";

import { useCallback, useState } from "react";

import { toast } from "sonner";

import { useDropzone } from "react-dropzone";

import { UploadIcon } from "lucide-react";

import { uploadImage } from "@/lib/upload";

import { Label } from "../ui/label";
import { ImageCropDialog } from "./image-crop-dialog";
import { ImagePreview } from "./image-preview";
import { useImageEditing } from "./image-upload-editing";

interface ImageUploadProps {
  onUploadSuccess: (urls: string[]) => void;
  initialImages?: string[];
  folder?: string;
  enableEditing?: boolean;
}

function UploadDropzone({
  onDrop,
}: {
  onDrop: (acceptedFiles: File[]) => void;
}) {
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "image/jpeg": [".jpg", ".jpeg"],
      "image/png": [".png"],
      "image/webp": [".webp"],
      "image/avif": [".avif"],
    },
    multiple: true,
  });

  return (
    <div
      {...getRootProps()}
      className="cursor-pointer rounded-none border-2 border-dashed p-6 text-center"
    >
      <input {...getInputProps()} />
      {isDragActive ? (
        <div className="flex flex-col items-center justify-center space-y-3">
          <div className="rounded-full border p-3">
            <UploadIcon
              className="size-7 text-muted-foreground"
              aria-hidden="true"
            />
          </div>
          <p className="text-gray-600">Drop the images here...</p>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center space-y-3">
          <div className="rounded-full border p-3">
            <UploadIcon
              className="size-7 text-muted-foreground"
              aria-hidden="true"
            />
          </div>
          <p className="text-gray-500">
            Drag & drop images here, or click to select
          </p>
        </div>
      )}
    </div>
  );
}

export function ImageUpload({
  onUploadSuccess,
  initialImages = [],
  folder = "products",
  enableEditing = false,
}: ImageUploadProps) {
  const [previews, setPreviews] = useState<string[]>(initialImages);

  const onDrop = useCallback(
    async (acceptedFiles: File[]) => {
      const uploadPromises = acceptedFiles.map(async (file) => {
        try {
          return await uploadImage(file, {
            folder,
            filename: file.name,
          });
        } catch (error) {
          toast.error(
            error instanceof Error ? error.message : "Image upload failed"
          );
          return null;
        }
      });

      const uploadedUrls = (await Promise.all(uploadPromises)).filter(
        Boolean
      ) as string[];

      if (uploadedUrls.length > 0) {
        const newPreviews = [...previews, ...uploadedUrls];
        setPreviews(newPreviews);
        onUploadSuccess(newPreviews);
      }
    },
    [previews, onUploadSuccess, folder]
  );

  const replaceImage = (index: number, url: string) => {
    const updated = previews.map((image, i) => (i === index ? url : image));
    setPreviews(updated);
    onUploadSuccess(updated);
  };

  const removeImage = (index: number) => {
    const updated = previews.filter((_, i) => i !== index);
    setPreviews(updated);
    onUploadSuccess(updated);
  };

  const { busy, cropIndex, setCropIndex, handleRemoveBackground, handleCrop } =
    useImageEditing({ previews, folder, replaceImage });

  return (
    <div className="w-full space-y-3">
      <Label>Images</Label>

      <UploadDropzone onDrop={onDrop} />

      {previews.length > 0 ? (
        <div className="flex flex-wrap gap-3">
          {previews.map((src, index) => (
            <ImagePreview
              key={`${src}-${index}`}
              src={src}
              index={index}
              busy={busy?.index === index}
              disabled={busy !== null}
              enableEditing={enableEditing}
              onRemove={removeImage}
              onCrop={setCropIndex}
              onRemoveBackground={handleRemoveBackground}
            />
          ))}
        </div>
      ) : null}

      {enableEditing && cropIndex !== null ? (
        <ImageCropDialog
          key={previews[cropIndex]}
          open
          image={previews[cropIndex]}
          busy={busy?.action === "crop"}
          onOpenChange={(open) => {
            if (!open) setCropIndex(null);
          }}
          onCropped={handleCrop}
        />
      ) : null}
    </div>
  );
}
