export const RETURN_PHOTO_LIMIT = 3;
export const RETURN_PHOTO_MAX_BYTES = 5 * 1024 * 1024;

export const RETURN_PHOTO_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
];

export type TReturnPhotoDraft = {
  id: string;
  lineId: string;
  name: string;
  previewUrl: string;
  url?: string;
  progress: number;
  status: "uploading" | "done" | "error";
  error?: string;
};
