import { useEffect, useRef, useState } from "react";

/**
 * Creates and automatically revokes an object URL for a File or Blob.
 *
 * @param {File | Blob | null | undefined} source
 * @returns {string}
 */
export function useObjectUrl(source) {
  const [objectUrl, setObjectUrl] = useState("");
  const latestUrlRef = useRef("");

  useEffect(() => {
    if (latestUrlRef.current) {
      URL.revokeObjectURL(latestUrlRef.current);
      latestUrlRef.current = "";
    }

    if (!source || !(source instanceof Blob)) {
      setObjectUrl("");
      return undefined;
    }

    const nextUrl = URL.createObjectURL(source);
    latestUrlRef.current = nextUrl;
    setObjectUrl(nextUrl);

    return () => {
      if (latestUrlRef.current === nextUrl) {
        URL.revokeObjectURL(nextUrl);
        latestUrlRef.current = "";
      }
    };
  }, [source]);

  return objectUrl;
}