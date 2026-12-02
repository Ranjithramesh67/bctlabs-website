"use client";

import { useEffect, useState } from "react";

/**
 * Content-list thumbnail with a click-to-enlarge lightbox. Keeps the compact
 * 54px cell from the list while letting editors inspect the full image.
 */
export function ContentThumbnail({
  src,
  alt,
}: {
  src: string | null;
  alt: string;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!src) {
    return (
      <span className="content-thumb-empty" aria-hidden="true">
        <i className="fas fa-image"></i>
      </span>
    );
  }

  return (
    <>
      <button
        type="button"
        className="content-thumb-btn"
        onClick={() => setOpen(true)}
        aria-label={`View image: ${alt}`}
        title="View image"
      >
        <img
          src={src}
          alt={alt}
          className="content-thumb"
          width={54}
          height={54}
          loading="lazy"
        />
      </button>
      {open ? (
        <div
          className="content-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={alt}
          onClick={() => setOpen(false)}
        >
          <button
            type="button"
            className="content-lightbox-close"
            onClick={() => setOpen(false)}
            aria-label="Close image preview"
          >
            <i className="fas fa-times"></i>
          </button>
          <img
            src={src}
            alt={alt}
            onClick={(event) => event.stopPropagation()}
          />
        </div>
      ) : null}
    </>
  );
}
