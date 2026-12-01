import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface WorkspaceEmptyStateProps {
  message: string;
  exampleTerms?: string[];
  onSelectExampleTerm?: (term: string) => void;
  disabled?: boolean;
  className?: string;
}

export function WorkspaceEmptyState({
  message,
  exampleTerms,
  onSelectExampleTerm,
  disabled = false,
  className,
}: WorkspaceEmptyStateProps) {
  return (
    <div
      className={cn(
        "border-border bg-muted/30 text-muted-foreground rounded-xl border border-dashed px-4 py-4 text-sm",
        className,
      )}
    >
      <p>{message}</p>
      {exampleTerms && exampleTerms.length > 0 && onSelectExampleTerm ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-muted-foreground text-xs">Przykładowe pojęcia:</span>
          {exampleTerms.map((exampleTerm) => (
            <Button
              key={exampleTerm}
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled}
              onClick={() => {
                onSelectExampleTerm(exampleTerm);
              }}
              className="rounded-full text-xs"
            >
              {exampleTerm}
            </Button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
