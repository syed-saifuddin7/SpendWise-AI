"use client";

import { Loader2 } from "lucide-react";
import { useRef, useState } from "react";
import { useFormStatus } from "react-dom";

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

/**
 * Reusable confirmation box. Replaces window.confirm so destructive actions
 * match the rest of the app, work on mobile, and stay keyboard accessible.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Delete",
  cancelLabel = "Cancel",
  destructive = true,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>
            {cancelLabel}
          </DialogClose>
          <Button
            variant={destructive ? "destructive" : "default"}
            onClick={() => {
              onConfirm();
              onOpenChange(false);
            }}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * A destructive form submit with a confirmation step. The trigger stays inside
 * the form so useFormStatus can show a pending spinner; confirming calls
 * requestSubmit so the Server Action still owns the mutation.
 */
export function ConfirmSubmitForm({
  action,
  fields,
  label,
  icon,
  title,
  description,
  confirmLabel = "Delete",
  className = "hover:text-[var(--danger)]",
}: {
  action: (formData: FormData) => void | Promise<void>;
  fields: Record<string, string | number>;
  label: string;
  icon: React.ReactNode;
  title: string;
  description: string;
  confirmLabel?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const { pending } = useFormStatus();

  return (
    <form ref={formRef} action={action} className="inline-flex">
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={String(value)} />
      ))}

      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={pending}
        aria-label={label}
        title={label}
        className={`grid size-8 place-items-center rounded-lg transition hover:bg-black/5 disabled:opacity-50 dark:hover:bg-white/10 ${className}`}
      >
        {pending ? <Loader2 size={15} className="animate-spin" /> : icon}
      </button>

      <button
        type="submit"
        aria-hidden="true"
        tabIndex={-1}
        className="hidden"
      />

      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={title}
        description={description}
        confirmLabel={confirmLabel}
        onConfirm={() => formRef.current?.requestSubmit()}
      />
    </form>
  );
}
