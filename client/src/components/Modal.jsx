import { useEffect } from "react";

// A pop-up box over the page. Closes on the × button, the Escape key, or a click on the dark backdrop.
export default function Modal({ title, onClose, children }) {
  useEffect(() => {
    function onKey(e) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey); // clean up when the modal closes
  }, [onClose]);

  // Stop the page behind from scrolling (and showing its own scroll bar) while the modal is open
  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
    };
  }, []);

  return (
    // onMouseDown + target check: only a click that starts on the backdrop itself closes it,
    // so dragging to select text inside the box and releasing outside doesn't
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-header">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">×</button>
        </div>
        {children}
      </div>
    </div>
  );
}
