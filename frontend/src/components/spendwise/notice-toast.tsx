"use client";

import { useEffect, useRef } from "react";

import { notifyError, notifySuccess } from "@/services";

/**
 * Server Actions report results through a redirect + notice string. Keep the
 * inline notice for context, and raise the same message as a toast once.
 */
export function NoticeToast({
  type,
  message,
}: {
  type: "success" | "error";
  message: string;
}) {
  const lastMessage = useRef<string | null>(null);

  useEffect(() => {
    if (!message || lastMessage.current === message) return;
    lastMessage.current = message;

    if (type === "error") notifyError(message);
    else notifySuccess(message);
  }, [type, message]);

  return null;
}
