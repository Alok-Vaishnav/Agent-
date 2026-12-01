"use client";

import { useEffect } from "react";
import styles from "./Toast.module.css";

export function Toast({ toast, onClose }) {
  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(onClose, 6500);
    return () => window.clearTimeout(timer);
  }, [toast, onClose]);

  if (!toast) return null;

  return (
    <div className={styles.toastPosition} role="alert" aria-live="assertive">
      <div className={styles.toast}>
        <span className={styles.toastIcon} aria-hidden="true">!</span>
        <p>{toast.message}</p>
        <button onClick={onClose} type="button" aria-label="Dismiss notification">×</button>
      </div>
    </div>
  );
}
