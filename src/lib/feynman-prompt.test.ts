import { describe, expect, it } from "vitest";
import { buildConceptKey } from "./concept-key";
import {
  buildAlternativeLevel1Prompt,
  buildFeynmanCorePrompt,
  buildFeynmanLevel3Prompt,
  PREDEFINED_DOMAINS,
  type PredefinedDomain,
} from "./feynman-prompt";

describe("PREDEFINED_DOMAINS", () => {
  it("contains all 7 canonical domains with non-empty ids and labels", () => {
    const expectedLabels = [
      "Programowanie i IT",
      "Sieci i Infrastruktura",
      "AI i Dane",
      "Matematyka",
      "Fizyka",
      "Chemia i Biologia",
      "Biznes i Produkt",
    ];

    expect(PREDEFINED_DOMAINS).toHaveLength(7);
    expect(PREDEFINED_DOMAINS.map((domain: PredefinedDomain) => domain.label)).toEqual(expectedLabels);

    for (const domain of PREDEFINED_DOMAINS) {
      expect(domain.id.trim().length).toBeGreaterThan(0);
      expect(domain.label.trim().length).toBeGreaterThan(0);
    }
  });
});

describe("buildFeynmanCorePrompt", () => {
  it("returns a Polish Feynman prompt with temperature 0.2, term, domain, Level I/II, and 2-4 prerequisites", () => {
    const key = buildConceptKey("Indeksowanie B-drzew", "Programowanie i IT");
    const request = buildFeynmanCorePrompt(key);

    expect(request.temperature).toBe(0.2);
    expect(request.systemInstruction).toBeDefined();
    expect(request.systemInstruction).toContain("Feynmana");

    expect(request.prompt).toContain(key.displayTerm);
    expect(request.prompt).toContain(key.domain);
    expect(request.prompt).toContain("level1");
    expect(request.prompt).toContain("10-latka");
    expect(request.prompt).toContain("level2");
    expect(request.prompt).toContain("prerequisites");
    expect(request.prompt).toContain("2 do 4");
  });
});

describe("buildFeynmanLevel3Prompt", () => {
  it("returns a Polish academic-level prompt with temperature 0.2, term, domain, and level3 formalism instructions", () => {
    const key = buildConceptKey("Indeksowanie B-drzew", "Programowanie i IT");
    const request = buildFeynmanLevel3Prompt(key);

    expect(request.temperature).toBe(0.2);
    expect(request.systemInstruction).toBeDefined();
    expect(request.systemInstruction).toContain("Feynmana");

    expect(request.prompt).toContain(key.displayTerm);
    expect(request.prompt).toContain(key.domain);
    expect(request.prompt).toContain("level3");
    expect(request.prompt).toContain("akademickie");
    expect(request.prompt).toContain("formalne");
  });
});

describe("buildAlternativeLevel1Prompt", () => {
  it("returns a Polish prompt with temperature 0.7, term, domain, and avoided previous analogies", () => {
    const key = buildConceptKey("Port", "Sieci i Infrastruktura");
    const previous = ["Port jest jak numer mieszkania w bloku.", "Port działa jak okienko na poczcie.", "   "];
    const request = buildAlternativeLevel1Prompt(key, previous);

    expect(request.temperature).toBe(0.7);
    expect(request.systemInstruction).toContain("Feynmana");
    expect(request.prompt).toContain(key.displayTerm);
    expect(request.prompt).toContain(key.domain);
    expect(request.prompt).toContain("level1");
    expect(request.prompt).toContain("10-latka");
    expect(request.prompt).toContain("1. Port jest jak numer mieszkania w bloku.");
    expect(request.prompt).toContain("2. Port działa jak okienko na poczcie.");
    expect(request.prompt).not.toContain("3.");
  });

  it("omits the exclusion list when previousAnalogies is empty", () => {
    const key = buildConceptKey("Rekurencja", "Programowanie i IT");
    const request = buildAlternativeLevel1Prompt(key, []);

    expect(request.temperature).toBe(0.7);
    expect(request.prompt).toContain(key.displayTerm);
    expect(request.prompt).toContain(key.domain);
    expect(request.prompt).toContain("level1");
    expect(request.prompt).not.toContain("Dotychczasowe analogie");
  });
});
