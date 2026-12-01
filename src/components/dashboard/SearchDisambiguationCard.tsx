import type { RefObject } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";

export interface SearchDisambiguationCardProps {
  term: string;
  trimmedTerm: string;
  isDisambiguating: boolean;
  suggestedDomains: string[];
  isSuggestingDomains: boolean;
  selectedDomainKey: string | null;
  isCustomSelected: boolean;
  customDomain: string;
  customDomainInputRef: RefObject<HTMLInputElement | null>;
  canGenerate: boolean;
  isLoading: boolean;
  hasError?: boolean;
  errorDescribedBy?: string;
  onTermChange: (value: string) => void;
  onCustomDomainChange: (value: string) => void;
  onStepOneSubmit: (event: React.SyntheticEvent<HTMLFormElement>) => void;
  onSelectPredefinedDomain: (label: string) => void;
  onSelectCustomDomain: () => void;
  onGenerateSubmit: (event: React.SyntheticEvent<HTMLFormElement>) => void;
}

export function SearchDisambiguationCard({
  term,
  trimmedTerm,
  isDisambiguating,
  suggestedDomains,
  isSuggestingDomains,
  selectedDomainKey,
  isCustomSelected,
  customDomain,
  customDomainInputRef,
  canGenerate,
  isLoading,
  hasError = false,
  errorDescribedBy,
  onTermChange,
  onCustomDomainChange,
  onStepOneSubmit,
  onSelectPredefinedDomain,
  onSelectCustomDomain,
  onGenerateSubmit,
}: SearchDisambiguationCardProps) {
  return (
    <Card className="border-border bg-card/80 backdrop-blur-xl">
      <CardContent className="space-y-6">
        {/* Step 1: Concept term input */}
        <form onSubmit={onStepOneSubmit} className="space-y-3">
          <Label htmlFor="feynman-term-input" className="text-foreground">
            Pojęcie do wyjaśnienia
          </Label>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Input
              id="feynman-term-input"
              type="text"
              value={term}
              onChange={(event) => {
                onTermChange(event.target.value);
              }}
              placeholder="Np. Port, Kontener, Rekurencja..."
              maxLength={80}
              disabled={isLoading}
              aria-invalid={hasError ? true : undefined}
              aria-describedby={hasError ? errorDescribedBy : undefined}
              className="h-10 flex-1"
            />
            <Button type="submit" disabled={trimmedTerm.length === 0 || isLoading} className="h-10">
              Wyjaśnij
            </Button>
          </div>
        </form>

        {/* Step 2: Inline domain disambiguation */}
        {isDisambiguating ? (
          <form onSubmit={onGenerateSubmit} className="border-border space-y-4 border-t pt-5">
            <div>
              <p className="text-foreground text-sm font-medium">W jakim kontekście chcesz zrozumieć to pojęcie?</p>
              <p className="text-muted-foreground mt-1 text-xs">
                Wybierz jedną z dziedzin lub wpisz własną, aby odblokować generowanie.
              </p>
            </div>

            <div
              className="flex flex-wrap gap-2"
              role="group"
              aria-label="Wybór dziedziny"
              aria-busy={isSuggestingDomains}
            >
              {isSuggestingDomains
                ? Array.from({ length: 4 }, (_, index) => (
                    <Skeleton key={`domain-skeleton-${index}`} aria-hidden="true" className="h-8 w-24 rounded-full" />
                  ))
                : suggestedDomains.map((domainLabel) => {
                    const isSelected = selectedDomainKey === domainLabel;
                    return (
                      <Button
                        key={domainLabel}
                        type="button"
                        size="sm"
                        variant={isSelected ? "default" : "outline"}
                        disabled={isLoading}
                        onClick={() => {
                          onSelectPredefinedDomain(domainLabel);
                        }}
                        aria-pressed={isSelected}
                        className="rounded-full"
                      >
                        {domainLabel}
                      </Button>
                    );
                  })}

              <Button
                type="button"
                size="sm"
                variant={isCustomSelected ? "secondary" : "outline"}
                disabled={isLoading}
                onClick={onSelectCustomDomain}
                aria-pressed={isCustomSelected}
                className="rounded-full"
              >
                Inna dziedzina
              </Button>
            </div>

            {isCustomSelected ? (
              <div className="space-y-1.5">
                <Label htmlFor="feynman-custom-domain" className="text-muted-foreground text-xs">
                  Własna dziedzina
                </Label>
                <Input
                  ref={customDomainInputRef}
                  id="feynman-custom-domain"
                  type="text"
                  value={customDomain}
                  onChange={(event) => {
                    onCustomDomainChange(event.target.value);
                  }}
                  placeholder="Np. Astronomia, Prawo podatkowe..."
                  maxLength={80}
                  disabled={isLoading}
                  aria-invalid={hasError ? true : undefined}
                  aria-describedby={hasError ? errorDescribedBy : undefined}
                  className="h-10"
                />
              </div>
            ) : null}

            <div className="flex justify-end">
              <Button
                type="submit"
                disabled={!canGenerate}
                className="bg-success text-success-foreground hover:bg-success/90"
              >
                {isLoading ? "Generowanie..." : "Generuj wyjaśnienie"}
              </Button>
            </div>
          </form>
        ) : null}
      </CardContent>
    </Card>
  );
}
