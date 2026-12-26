import { useEffect } from "react";

/**
 * Closes a popover/dropdown on outside click or Escape.
 *
 * @param {boolean} isOpen
 * @param {() => void} onClose
 * @param {React.RefObject<HTMLElement | null> | Array<React.RefObject<HTMLElement | null>>} refs
 * @param {{ escapeKey?: boolean; eventName?: "mousedown" | "pointerdown" }} [options]
 */
export function useDismissablePopover(isOpen, onClose, refs, options = {}) {
  const { escapeKey = true, eventName = "mousedown" } = options;

  useEffect(() => {
    if (!isOpen || typeof onClose !== "function") return undefined;

    const refList = Array.isArray(refs) ? refs : [refs];

    const handleOutside = (event) => {
      const target = event.target;
      const clickedInside = refList.some(
        (ref) => ref?.current && ref.current.contains(target)
      );
      if (!clickedInside) {
        onClose();
      }
    };

    const handleKeyDown = (event) => {
      if (escapeKey && event.key === "Escape") {
        onClose();
      }
    };

    document.addEventListener(eventName, handleOutside);
    if (escapeKey) {
      document.addEventListener("keydown", handleKeyDown);
    }

    return () => {
      document.removeEventListener(eventName, handleOutside);
      if (escapeKey) {
        document.removeEventListener("keydown", handleKeyDown);
      }
    };
  }, [isOpen, onClose, refs, escapeKey, eventName]);
}