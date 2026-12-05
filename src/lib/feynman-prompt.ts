import type { ConceptKey } from "./concept-key";
import type { LlmPromptRequest } from "./llm-gateway";

export interface PredefinedDomain {
  readonly id: string;
  readonly label: string;
}

export const PREDEFINED_DOMAINS: readonly PredefinedDomain[] = [
  { id: "programowanie-i-it", label: "Programowanie i IT" },
  { id: "sieci-i-infrastruktura", label: "Sieci i Infrastruktura" },
  { id: "ai-i-dane", label: "AI i Dane" },
  { id: "matematyka", label: "Matematyka" },
  { id: "fizyka", label: "Fizyka" },
  { id: "chemia-i-biologia", label: "Chemia i Biologia" },
  { id: "biznes-i-produkt", label: "Biznes i Produkt" },
] as const;

const FEYNMAN_CORE_TEMPERATURE = 0.2;
const ALTERNATIVE_LEVEL1_TEMPERATURE = 0.7;

const FEYNMAN_SYSTEM_INSTRUCTION = [
  "Jesteś ekspertem edukacji technicznej i naukowej stosującym technikę Feynmana.",
  "Wyjaśniaj pojęcia wyłącznie po polsku, precyzyjnie w kontekście wskazanej dziedziny.",
  "Zwróć wyłącznie poprawny obiekt JSON zgodny ze schematem odpowiedzi.",
].join(" ");

/**
 * Builds the Polish Feynman Level I/II + prerequisites prompt for `resolveConcept`.
 */
export function buildFeynmanCorePrompt(key: ConceptKey): LlmPromptRequest {
  const prompt = [
    `Wyjaśnij pojęcie "${key.displayTerm}" w kontekście dziedziny "${key.domain}".`,
    "",
    "Wymagania dotyczące pól odpowiedzi JSON:",
    "- level1 (Poziom I): Codzienna, obrazowa analogia zrozumiała dla 10-latka, bez żargonu technicznego i skrótów.",
    "- level2 (Poziom II): Konkretne zastosowanie inżynierskie lub biznesowe oraz opis, jak to działa w praktyce.",
    "- prerequisites: Tablica od 2 do 4 podstawowych pojęć wstępnych (nazw pojęć), które warto znać przed zrozumieniem tego tematu.",
  ].join("\n");

  return {
    systemInstruction: FEYNMAN_SYSTEM_INSTRUCTION,
    prompt,
    temperature: FEYNMAN_CORE_TEMPERATURE,
  };
}

/**
 * Builds the Polish Feynman Level III (academic formalism) prompt for `resolveConceptLevel3`.
 */
export function buildFeynmanLevel3Prompt(key: ConceptKey): LlmPromptRequest {
  const prompt = [
    `Wyjaśnij pojęcie "${key.displayTerm}" w kontekście dziedziny "${key.domain}" na poziomie akademickim.`,
    "",
    "Wymagania dotyczące pola odpowiedzi JSON:",
    "- level3 (Poziom III): Rygorystyczne, formalne wyjaśnienie akademickie zawierające ścisłą terminologię, definicje formalne, mechanizmy lub modele teoretyczne, ograniczenia oraz niuanse właściwe dla danej dziedziny.",
  ].join("\n");

  return {
    systemInstruction: FEYNMAN_SYSTEM_INSTRUCTION,
    prompt,
    temperature: FEYNMAN_CORE_TEMPERATURE,
  };
}

/**
 * Builds the Polish Feynman Level I alternative-analogy prompt for `generateAlternativeLevel1`.
 */
export function buildAlternativeLevel1Prompt(key: ConceptKey, previousAnalogies: readonly string[]): LlmPromptRequest {
  const cleanedPrevious = previousAnalogies.map((analogy) => analogy.trim()).filter((analogy) => analogy.length > 0);

  const lines = [
    `Wyjaśnij pojęcie "${key.displayTerm}" w kontekście dziedziny "${key.domain}" za pomocą zupełnie nowej, świeżej codziennej analogii (Poziom I).`,
    "",
    "Wymagania dotyczące pola odpowiedzi JSON:",
    "- level1 (Poziom I): Codzienna, obrazowa analogia zrozumiała dla 10-latka, bez żargonu technicznego i skrótów, oparta na zupełnie innym obszarze życia codziennego lub metaforze niż dotychczasowe próby.",
  ];

  if (cleanedPrevious.length > 0) {
    lines.push(
      "",
      "Dotychczasowe analogie, których metafory i porównania należy stanowczo pominąć (wymyśl zupełnie inny przykład):",
    );
    for (const [index, analogy] of cleanedPrevious.entries()) {
      lines.push(`${index + 1}. ${analogy}`);
    }
  }

  return {
    systemInstruction: FEYNMAN_SYSTEM_INSTRUCTION,
    prompt: lines.join("\n"),
    temperature: ALTERNATIVE_LEVEL1_TEMPERATURE,
  };
}
