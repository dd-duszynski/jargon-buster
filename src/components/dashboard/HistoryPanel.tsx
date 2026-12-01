import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { WorkspaceEmptyState } from "@/components/dashboard/WorkspaceEmptyState";
import type { SearchHistoryEntry } from "@/lib/search-history";

export interface HistoryPanelProps {
  historyEntries: SearchHistoryEntry[];
  isHistoryLoading: boolean;
  isLoading: boolean;
  onSelectEntry: (entry: SearchHistoryEntry) => void;
  onDeleteEntry: (id: string) => void;
  onClearHistory: () => void;
}

export function HistoryPanel({
  historyEntries,
  isHistoryLoading,
  isLoading,
  onSelectEntry,
  onDeleteEntry,
  onClearHistory,
}: HistoryPanelProps) {
  return (
    <section aria-label="Historia wyszukiwań">
      <Card className="border-border bg-card/80 backdrop-blur-xl">
        <CardHeader className="items-center">
          <CardTitle className="text-primary text-sm tracking-wide uppercase">Historia wyszukiwań</CardTitle>
          {historyEntries.length > 0 ? (
            <CardAction>
              <Button type="button" variant="outline" size="sm" onClick={onClearHistory}>
                Wyczyść historię
              </Button>
            </CardAction>
          ) : null}
        </CardHeader>

        <CardContent>
          {isHistoryLoading && historyEntries.length === 0 ? (
            <div className="space-y-2" aria-busy="true" aria-label="Ładowanie historii...">
              <Skeleton className="h-10 w-full rounded-xl" />
              <Skeleton className="h-10 w-full rounded-xl" />
              <p className="text-muted-foreground text-sm">Ładowanie historii...</p>
            </div>
          ) : historyEntries.length === 0 ? (
            <WorkspaceEmptyState message="Brak zapisanych wyszukiwań." />
          ) : (
            <ul className="space-y-2">
              {historyEntries.map((entry) => (
                <li
                  key={entry.id}
                  className="border-border bg-muted/30 flex items-center justify-between gap-3 rounded-xl border px-3 py-2"
                >
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      onSelectEntry(entry);
                    }}
                    disabled={isLoading}
                    className="h-auto min-w-0 flex-1 justify-between gap-2 px-1 py-0.5 text-left font-normal"
                  >
                    <span className="text-foreground truncate font-medium">{entry.displayTerm}</span>
                    <Badge variant="secondary" className="shrink-0">
                      {entry.domain}
                    </Badge>
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      onDeleteEntry(entry.id);
                    }}
                    aria-label={`Usuń ${entry.displayTerm} z historii`}
                    className="text-muted-foreground hover:text-destructive h-7 px-2 text-xs"
                  >
                    Usuń
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
