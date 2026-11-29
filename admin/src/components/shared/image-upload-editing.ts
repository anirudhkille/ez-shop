"use client";

import { useState } from "react";

import { toast } from "sonner";

import { cropImage, removeImageBackground } from "@/lib/image-editing";
import { uploadImage } from "@/lib/upload";

type BusyAction = "crop" | "background";

interface BusyState {
  index: number;
  action: BusyAction;
}

export function useImageEditing({
  previews,
  folder,
  replaceImage,
}: {
  previews: string[];
  folder: string;
  replaceImage: (index: number, url: string) => void;
}) {
  const [busy, setBusy] = useState<BusyState | null>(null);
  const [cropIndex, setCropIndex] = useState<number | null>(null);

  const handleRemoveBackground = async (index: number) => {
    setBusy({ index, action: "background" });
    const toastId = toast.loading(
      "Removing background... the first run downloads the model"
    );

    try {
      const blob = await removeImageBackground(previews[index]);
      const url = await uploadImage(blob, {
        folder,
        filename: "background-removed.png",
      });
      replaceImage(index, url);
      toast.success("Background removed", { id: toastId });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not remove background",
        { id: toastId }
      );
    } finally {
      setBusy(null);
    }
  };

  const handleCrop = async (area: {
    x: number;
    y: number;
    width: number;
    height: number;
  }) => {
    if (cropIndex === null) return;

    const index = cropIndex;
    setBusy({ index, action: "crop" });

    try {
      const blob = await cropImage(previews[index], area);
      const url = await uploadImage(blob, {
        folder,
        filename: "cropped.png",
      });
      replaceImage(index, url);
      setCropIndex(null);
      toast.success("Image cropped");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not crop the image"
      );
    } finally {
      setBusy(null);
    }
  };

  return {
    busy,
    cropIndex,
    setCropIndex,
    handleRemoveBackground,
    handleCrop,
  };
}
