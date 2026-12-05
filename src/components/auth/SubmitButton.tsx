import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

interface SubmitButtonProps {
  pendingText: string;
  icon: ReactNode;
  children: ReactNode;
  isPending?: boolean;
}

export function SubmitButton({ pendingText, icon, children, isPending = false }: SubmitButtonProps) {
  const { pending: formStatusPending } = useFormStatus();
  const pending = isPending || formStatusPending;

  return (
    <Button type="submit" disabled={pending} aria-busy={pending || undefined} className="w-full active:opacity-90">
      {pending ? (
        <>
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          <span>{pendingText}</span>
        </>
      ) : (
        <>
          <span aria-hidden="true" className="flex items-center">
            {icon}
          </span>
          <span>{children}</span>
        </>
      )}
    </Button>
  );
}
