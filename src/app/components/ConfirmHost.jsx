"use client";
import { useSyncExternalStore } from "react";
import { IconAlertTriangle } from "@tabler/icons-react";
import { subscribeConfirm, getConfirm } from "@/app/lib/ui";

export default function ConfirmHost() {
  const c = useSyncExternalStore(subscribeConfirm, getConfirm, getConfirm);
  if (!c) return null;
  return (
    <div className="modal-backdrop" onClick={() => c.resolve(false)}>
      <div className="modal" onClick={(e) => e.stopPropagation()} style={{ width: "min(420px, 100%)" }}>
        <h3 style={{ display: "flex", alignItems: "center", gap: 8, color: c.danger ? "#d93025" : "#202124" }}>
          <IconAlertTriangle size={20} /> {c.title}
        </h3>
        {c.message && <p className="sub">{c.message}</p>}
        <div className="actions">
          <button className="btn" onClick={() => c.resolve(false)}>{c.cancelText}</button>
          <button className={`btn ${c.danger ? "btn-danger" : "btn-primary"}`} onClick={() => c.resolve(true)}>
            {c.confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
