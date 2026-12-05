"use client";

import Image from "next/image";
import { useState } from "react";
import { Compass } from "lucide-react";

interface DestinationImageProps {
  src: string;
  alt: string;
  className?: string;
  sizes: string;
  priority?: boolean;
  position?: "absolute" | "relative";
}

export function DestinationImage({
  src,
  alt,
  className = "",
  sizes,
  priority = false,
  position = "relative",
}: DestinationImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  return (
    <div
      className={`${position === "absolute" ? "absolute inset-0" : "relative"} overflow-hidden bg-slate-200 ${className}`}
    >
      {failedSrc === src ? (
        <div
          className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-teal-100 via-sky-100 to-amber-100"
          role="img"
          aria-label={`${alt} image unavailable`}
        >
          <Compass className="h-10 w-10 text-teal-700/50" aria-hidden="true" />
        </div>
      ) : (
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          onError={() => setFailedSrc(src)}
          className="object-cover"
        />
      )}
    </div>
  );
}
