"use client";

import { toast } from "sonner";

/** App-level toast helpers so screens don't import a UI library directly. */
export function notifySuccess(message: string) {
  toast.success(message);
}

export function notifyError(message: string) {
  toast.error(message);
}

export function notifyInfo(message: string) {
  toast(message);
}
