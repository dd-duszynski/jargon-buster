import { CircleAlert } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface ServerErrorProps {
  message?: string | null;
}

export function ServerError({ message }: ServerErrorProps) {
  if (!message) return null;

  return (
    <Alert variant="destructive" className="border-destructive/40 bg-destructive/15">
      <CircleAlert className="size-4" aria-hidden="true" />
      <AlertDescription className="text-destructive-foreground">{message}</AlertDescription>
    </Alert>
  );
}
