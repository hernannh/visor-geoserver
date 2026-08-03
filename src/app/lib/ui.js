"use client";

let toasts = [];
let confirmState = null;
const toastSubs = new Set();
const confirmSubs = new Set();
let seq = 0;

const emitToasts = () => toastSubs.forEach((fn) => fn());
const emitConfirm = () => confirmSubs.forEach((fn) => fn());

export function subscribeToasts(fn) { toastSubs.add(fn); return () => toastSubs.delete(fn); }
export function getToasts() { return toasts; }
export function dismissToast(id) { toasts = toasts.filter((t) => t.id !== id); emitToasts(); }

export function toast(message, type = "info", ms = 3200) {
  const id = ++seq;
  toasts = [...toasts, { id, message, type }];
  emitToasts();
  if (ms) setTimeout(() => dismissToast(id), ms);
  return id;
}
toast.success = (m, ms) => toast(m, "success", ms);
toast.error = (m, ms) => toast(m, "error", ms ?? 5000);
toast.info = (m, ms) => toast(m, "info", ms);

export function subscribeConfirm(fn) { confirmSubs.add(fn); return () => confirmSubs.delete(fn); }
export function getConfirm() { return confirmState; }
export function confirmDialog({ title, message, confirmText = "Aceptar", cancelText = "Cancelar", danger = false }) {
  return new Promise((resolve) => {
    confirmState = {
      title, message, confirmText, cancelText, danger,
      resolve: (val) => { confirmState = null; emitConfirm(); resolve(val); },
    };
    emitConfirm();
  });
}
