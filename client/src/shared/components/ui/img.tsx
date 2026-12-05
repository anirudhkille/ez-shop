import type { ImgHTMLAttributes } from "react";

import { cn } from "@/shared/lib/utils";

type ImageProps = {
  src: string;
  alt?: string;
  loading?: "eager" | "lazy";
  className?: string;
} & ImgHTMLAttributes<HTMLImageElement>;

export function Image({
  src,
  alt,
  loading = "lazy",
  decoding = "async",
  className,
  ...props
}: ImageProps) {
  return (
    <img
      {...props}
      src={src}
      alt={alt}
      loading={loading}
      decoding={decoding}
      className={cn("h-full w-full object-cover", className)}
    />
  );
}
