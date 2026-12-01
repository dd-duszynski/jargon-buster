import { cn } from "@/lib/utils";

export interface WorkspaceEmptyStateProps {
  message: string;
  className?: string;
}

export function WorkspaceEmptyState({ message, className }: WorkspaceEmptyStateProps) {
  return (
    <p
      className={cn(
        "border-border bg-muted/30 text-muted-foreground rounded-xl border border-dashed px-4 py-3 text-sm",
        className,
      )}
    >
      {message}
    </p>
  );
}
