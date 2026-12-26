"use client";
import React, { useState } from "react";
import Image, { ImageProps } from "next/image";
import Skeleton from "./Skeleton";
import { normalizeImageSrc } from "@/lib/image-url";

interface ImageWithSkeletonProps extends ImageProps {
  skeletonClassName?: string;
}

const ImageWithSkeleton = ({ skeletonClassName, className, src, ...props }: ImageWithSkeletonProps) => {
  const isPriority = Boolean(props.priority || props.preload || props.fetchPriority === "high");
  const [isLoaded, setIsLoaded] = useState(isPriority);
  const normalizedSrc = typeof src === "string" ? normalizeImageSrc(src) : src;

  return (
    <>
      {!isPriority && !isLoaded && (
        <div className={`absolute inset-0 z-0 ${skeletonClassName || ""}`}>
          <Skeleton className="w-full h-full" />
        </div>
      )}
      <Image
        {...props}
        src={normalizedSrc}
        className={`${className || ""} ${isPriority ? "" : !isLoaded ? "opacity-0" : "opacity-100 transition-opacity duration-300"}`.trim()}
        onLoad={(e) => {
          if (!isLoaded) setIsLoaded(true);
          if (props.onLoad) props.onLoad(e);
        }}
      />
    </>
  );
};

export default ImageWithSkeleton;
