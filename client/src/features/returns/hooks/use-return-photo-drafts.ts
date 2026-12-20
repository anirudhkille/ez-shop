import { useState } from "react";

import { uploadReturnPhoto } from "../api/returns";
import { getReturnErrorMessage } from "../lib/return-errors";
import {
  RETURN_PHOTO_LIMIT,
  RETURN_PHOTO_MAX_BYTES,
  RETURN_PHOTO_TYPES,
  type TReturnPhotoDraft,
} from "../lib/return-photos";

export const useReturnPhotoDrafts = () => {
  const [photos, setPhotos] = useState<TReturnPhotoDraft[]>([]);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const startUpload = async (lineId: string, file: File) => {
    const id = crypto.randomUUID();
    const previewUrl = URL.createObjectURL(file);

    setPhotos((current) => [
      ...current,
      {
        id,
        lineId,
        name: file.name,
        previewUrl,
        progress: 0,
        status: "uploading",
      },
    ]);

    try {
      const result = await uploadReturnPhoto(file, (progress) => {
        setPhotos((current) =>
          current.map((photo) =>
            photo.id === id ? { ...photo, progress } : photo
          )
        );
      });

      setPhotos((current) =>
        current.map((photo) =>
          photo.id === id
            ? { ...photo, status: "done", progress: 100, url: result.data.url }
            : photo
        )
      );
    } catch (error) {
      const message = getReturnErrorMessage(
        error,
        "Photo upload failed. Please try again."
      );

      setPhotos((current) =>
        current.map((photo) =>
          photo.id === id
            ? { ...photo, status: "error", error: message }
            : photo
        )
      );
    }
  };

  const handleFiles = (lineId: string, files: File[]) => {
    setPhotoError(null);

    const slots = RETURN_PHOTO_LIMIT - photos.length;

    if (slots <= 0) {
      setPhotoError(`You can attach up to ${RETURN_PHOTO_LIMIT} photos.`);
      return;
    }

    files.slice(0, slots).forEach((file) => {
      if (!RETURN_PHOTO_TYPES.includes(file.type)) {
        setPhotoError(
          "Use a JPEG, PNG, WebP, AVIF or GIF image. Other file types aren't accepted."
        );
        return;
      }

      if (file.size > RETURN_PHOTO_MAX_BYTES) {
        setPhotoError("Each photo must be 5 MB or smaller.");
        return;
      }

      void startUpload(lineId, file);
    });

    if (files.length > slots) {
      setPhotoError(`You can attach up to ${RETURN_PHOTO_LIMIT} photos.`);
    }
  };

  const removePhoto = (id: string) => {
    setPhotoError(null);
    setPhotos((current) => {
      const target = current.find((photo) => photo.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return current.filter((photo) => photo.id !== id);
    });
  };

  const removeLinePhotos = (lineId: string) => {
    setPhotos((current) => {
      current
        .filter((photo) => photo.lineId === lineId)
        .forEach((photo) => URL.revokeObjectURL(photo.previewUrl));
      return current.filter((photo) => photo.lineId !== lineId);
    });
  };

  return {
    photos,
    photoError,
    uploading: photos.some((photo) => photo.status === "uploading"),
    hasPhotoError: photos.some((photo) => photo.status === "error"),
    handleFiles,
    removePhoto,
    removeLinePhotos,
  };
};
