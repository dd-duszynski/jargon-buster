import { describe, expect, it } from "vitest";
import {
  buildConceptKey,
  ConceptValidationError,
  MAX_DOMAIN_LENGTH,
  MAX_TERM_LENGTH,
  MAX_TERM_WORDS,
  normalizeDomain,
  normalizeTerm,
} from "@/lib/concept-key";

function captureValidationError(action: () => unknown): ConceptValidationError {
  try {
    action();
  } catch (error: unknown) {
    expect(error).toBeInstanceOf(ConceptValidationError);
    return error as ConceptValidationError;
  }
  throw new Error("Expected ConceptValidationError to be thrown.");
}

describe("concept-key normalization and validation", () => {
  it("preserves Polish diacritics and distinguishes them from ASCII equivalents", () => {
    const zolc = normalizeTerm("Żółć");
    const asciiZolc = normalizeTerm("zolc");
    const luk = normalizeTerm("Łuk elektryczny");
    const allPolish = normalizeTerm("ĄĆĘŁŃÓŚŹŻ");

    expect(zolc).toEqual({
      normalizedTerm: "żółć",
      displayTerm: "Żółć",
    });
    expect(zolc.normalizedTerm).not.toBe(asciiZolc.normalizedTerm);
    expect(luk).toEqual({
      normalizedTerm: "łuk elektryczny",
      displayTerm: "Łuk elektryczny",
    });
    expect(allPolish.normalizedTerm).toBe("ąćęłńóśźż");
  });

  it("collapses whitespace runs, strips outer sentence punctuation, and keeps display casing", () => {
    expect(normalizeTerm("  Port\t sieciowy? ")).toEqual({
      normalizedTerm: "port sieciowy",
      displayTerm: "Port sieciowy",
    });

    expect(normalizeTerm("  Port\t  sieciowy?! ")).toEqual({
      normalizedTerm: "port sieciowy",
      displayTerm: "Port sieciowy",
    });

    expect(normalizeTerm("...Node.js?!")).toEqual({
      normalizedTerm: "node.js",
      displayTerm: "Node.js",
    });

    expect(normalizeTerm("  TCP/IP ")).toEqual({
      normalizedTerm: "tcp/ip",
      displayTerm: "TCP/IP",
    });
  });

  it("normalizes decomposed NFD and precomposed NFC inputs to identical keys", () => {
    const nfcKey = buildConceptKey("Żółć".normalize("NFC"), "Żegluga śródlądowa".normalize("NFC"));
    const nfdKey = buildConceptKey("Żółć".normalize("NFD"), "Żegluga śródlądowa".normalize("NFD"));

    expect(nfdKey).toEqual(nfcKey);
    expect(nfdKey).toEqual({
      normalizedTerm: "żółć",
      displayTerm: "Żółć",
      domain: "żegluga śródlądowa",
    });
  });

  it("rejects empty or punctuation-only terms with EMPTY_TERM", () => {
    expect(captureValidationError(() => normalizeTerm("")).code).toBe("EMPTY_TERM");
    expect(captureValidationError(() => normalizeTerm("   \t\n  ")).code).toBe("EMPTY_TERM");
    expect(captureValidationError(() => normalizeTerm("  ?!.,:;  ")).code).toBe("EMPTY_TERM");
  });

  it("enforces MAX_TERM_LENGTH (80 chars) with TERM_TOO_LONG", () => {
    const maxTerm = "a".repeat(MAX_TERM_LENGTH);
    const overLimitTerm = "a".repeat(MAX_TERM_LENGTH + 1);

    expect(normalizeTerm(maxTerm).normalizedTerm).toHaveLength(MAX_TERM_LENGTH);
    expect(captureValidationError(() => normalizeTerm(overLimitTerm)).code).toBe("TERM_TOO_LONG");
  });

  it("enforces MAX_TERM_WORDS (6 words) and rejects chat-sentence prompts", () => {
    const sixWords = "protokół kontroli transmisji w sieciach komputerowych";
    const chatPrompt = "Wyjaśnij mi proszę bardzo dokładnie czym jest port sieciowy";

    expect(sixWords.split(" ")).toHaveLength(MAX_TERM_WORDS);
    expect(normalizeTerm(sixWords).normalizedTerm).toBe(sixWords);
    expect(captureValidationError(() => normalizeTerm(chatPrompt)).code).toBe("TERM_TOO_MANY_WORDS");
  });

  it("normalizes valid domain identifiers and Polish category labels", () => {
    expect(normalizeDomain("  Sieci-Komputerowe ")).toBe("sieci-komputerowe");
    expect(normalizeDomain("  Fizyka\t Kwantowa ")).toBe("fizyka kwantowa");
    expect(normalizeDomain("Inżynieria_Oprogramowania")).toBe("inżynieria_oprogramowania");
    expect(normalizeDomain("TCP/IP")).toBe("tcp/ip");
  });

  it("rejects empty, overlong, or noisy domains with EMPTY_DOMAIN or INVALID_DOMAIN", () => {
    const maxDomain = "a".repeat(MAX_DOMAIN_LENGTH);
    const overLimitDomain = "a".repeat(MAX_DOMAIN_LENGTH + 1);

    expect(normalizeDomain(maxDomain)).toHaveLength(MAX_DOMAIN_LENGTH);
    expect(captureValidationError(() => normalizeDomain("")).code).toBe("EMPTY_DOMAIN");
    expect(captureValidationError(() => normalizeDomain("   \t ")).code).toBe("EMPTY_DOMAIN");
    expect(captureValidationError(() => normalizeDomain(overLimitDomain)).code).toBe("INVALID_DOMAIN");
    expect(captureValidationError(() => normalizeDomain("fizyka\u0000kwantowa")).code).toBe("INVALID_DOMAIN");
    expect(captureValidationError(() => normalizeDomain("fizyka?!")).code).toBe("INVALID_DOMAIN");
    expect(captureValidationError(() => normalizeDomain("sieci--komputerowe")).code).toBe("INVALID_DOMAIN");
    expect(captureValidationError(() => normalizeDomain("-sieci")).code).toBe("INVALID_DOMAIN");
  });

  it("builds a canonical ConceptKey from raw term and domain", () => {
    const key = buildConceptKey("  Port\t sieciowy? ", " Sieci-Komputerowe ");

    expect(key).toEqual({
      normalizedTerm: "port sieciowy",
      displayTerm: "Port sieciowy",
      domain: "sieci-komputerowe",
    });
  });
});
