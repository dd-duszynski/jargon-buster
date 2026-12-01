import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { WorkspaceEmptyState } from "@/components/dashboard/WorkspaceEmptyState";
import type { CollectionEntry } from "@/lib/collections";

export interface CollectionsPanelProps {
  collections: CollectionEntry[];
  isCollectionsLoading: boolean;
  isLoading: boolean;
  newCollectionName: string;
  isCreatingCollection: boolean;
  collectionError: string | null;
  expandedCollectionIds: Record<string, boolean>;
  onNewCollectionNameChange: (value: string) => void;
  onCreateCollection: (event: React.SyntheticEvent<HTMLFormElement>) => void;
  onDeleteCollection: (collectionId: string) => void;
  onDeleteCollectionItem: (collectionId: string, conceptId: string) => void;
  onToggleCollectionExpanded: (collectionId: string) => void;
  onSelectConcept: (displayTerm: string, domain: string) => void;
}

export function CollectionsPanel({
  collections,
  isCollectionsLoading,
  isLoading,
  newCollectionName,
  isCreatingCollection,
  collectionError,
  expandedCollectionIds,
  onNewCollectionNameChange,
  onCreateCollection,
  onDeleteCollection,
  onDeleteCollectionItem,
  onToggleCollectionExpanded,
  onSelectConcept,
}: CollectionsPanelProps) {
  return (
    <section aria-label="Moje kolekcje">
      <Card className="border-border bg-card/80 backdrop-blur-xl">
        <CardHeader>
          <CardTitle className="text-primary text-sm tracking-wide uppercase">Moje kolekcje</CardTitle>
        </CardHeader>

        <CardContent className="space-y-3">
          <form onSubmit={onCreateCollection} className="flex flex-wrap gap-2">
            <Input
              type="text"
              value={newCollectionName}
              onChange={(event) => {
                onNewCollectionNameChange(event.target.value);
              }}
              placeholder="Nazwa nowej kolekcji..."
              maxLength={80}
              aria-label="Nazwa nowej kolekcji"
              className="min-w-0 flex-1"
            />
            <Button type="submit" size="sm" disabled={isCreatingCollection || !newCollectionName.trim()}>
              {isCreatingCollection ? "Tworzenie..." : "Utwórz"}
            </Button>
          </form>

          {collectionError ? (
            <Alert variant="destructive">
              <AlertDescription>{collectionError}</AlertDescription>
            </Alert>
          ) : null}

          {isCollectionsLoading && collections.length === 0 ? (
            <div className="space-y-2" aria-busy="true" aria-label="Ładowanie kolekcji...">
              <Skeleton className="h-10 w-full rounded-xl" />
              <Skeleton className="h-10 w-full rounded-xl" />
              <p className="text-muted-foreground text-sm">Ładowanie kolekcji...</p>
            </div>
          ) : collections.length === 0 ? (
            <WorkspaceEmptyState message="Brak utworzonych kolekcji." />
          ) : (
            <ul className="space-y-2">
              {collections.map((collection) => {
                const isExpanded = expandedCollectionIds[collection.id] ?? false;
                return (
                  <li key={collection.id} className="border-border bg-muted/30 rounded-xl border px-3 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => {
                          onToggleCollectionExpanded(collection.id);
                        }}
                        aria-expanded={isExpanded}
                        className="h-auto min-w-0 flex-1 justify-between gap-2 px-1 py-0.5 text-left font-medium"
                      >
                        <span className="text-foreground truncate">{collection.name}</span>
                        <Badge variant="secondary" className="shrink-0">
                          {collection.items.length}
                        </Badge>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          onDeleteCollection(collection.id);
                        }}
                        aria-label={`Usuń kolekcję ${collection.name}`}
                        className="text-muted-foreground hover:text-destructive h-7 px-2 text-xs"
                      >
                        Usuń
                      </Button>
                    </div>

                    {isExpanded ? (
                      collection.items.length === 0 ? (
                        <WorkspaceEmptyState
                          message="Brak zapisanych pojęć w tej kolekcji."
                          className="mt-2 px-3 py-2 text-xs"
                        />
                      ) : (
                        <ul className="border-border mt-2 space-y-1.5 border-t pt-2">
                          {collection.items.map((item) => (
                            <li
                              key={item.id}
                              className="bg-background/50 flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5"
                            >
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  onSelectConcept(item.displayTerm, item.domain);
                                }}
                                disabled={isLoading}
                                className="h-auto min-w-0 flex-1 justify-between gap-2 px-1 py-0.5 text-left text-xs font-normal"
                              >
                                <span className="text-foreground truncate font-medium">{item.displayTerm}</span>
                                <Badge variant="secondary" className="shrink-0">
                                  {item.domain}
                                </Badge>
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  onDeleteCollectionItem(collection.id, item.conceptId);
                                }}
                                aria-label={`Usuń ${item.displayTerm} z kolekcji ${collection.name}`}
                                className="text-muted-foreground hover:text-destructive h-6 px-2 text-xs"
                              >
                                Usuń
                              </Button>
                            </li>
                          ))}
                        </ul>
                      )
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
