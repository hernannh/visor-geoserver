"use client";
import { useSyncExternalStore } from "react";
import { IconX, IconCircleCheck, IconAlertTriangle, IconInfoCircle } from "@tabler/icons-react";
import { subscribeToasts, getToasts, dismissToast } from "@/app/lib/ui";

const ICON = { success: IconCircleCheck, error: IconAlertTriangle, info: IconInfoCircle };

export default function ToastHost() {
  const toasts = useSyncExternalStore(subscribeToasts, getToasts, getToasts);
  if (!toasts.length) return null;
  return (
    <div className="toast-host">
      {toasts.map((t) => {
        const Ico = ICON[t.type] || IconInfoCircle;
        return (
          <div key={t.id} className={`toast toast-${t.type}`} role="status">
            <Ico size={18} className="toast-ico" />
            <span className="toast-msg">{t.message}</span>
            <button className="toast-close" onClick={() => dismissToast(t.id)} aria-label="Cerrar">
              <IconX size={15} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
