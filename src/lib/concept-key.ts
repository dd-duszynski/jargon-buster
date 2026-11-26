export const MAX_TERM_LENGTH = 80;
export const MAX_TERM_WORDS = 6;
export const MAX_DOMAIN_LENGTH = 64;

export type ConceptValidationErrorCode =
  "EMPTY_TERM" | "TERM_TOO_LONG" | "TERM_TOO_MANY_WORDS" | "EMPTY_DOMAIN" | "INVALID_DOMAIN";

export class ConceptValidationError extends Error {
  readonly code: ConceptValidationErrorCode;

  constructor(code: ConceptValidationErrorCode, message: string) {
    super(message);
    this.name = "ConceptValidationError";
    this.code = code;
  }
}

export interface NormalizedTerm {
  normalizedTerm: string;
  displayTerm: string;
}

export interface ConceptKey {
  normalizedTerm: string;
  displayTerm: string;
  domain: string;
}

const OUTER_SENTENCE_PUNCTUATION_REGEX = /^(?:[?!.,:;]\s*)+|(?:\s*[?!.,:;])+$/g;
const DOMAIN_ALLOWED_REGEX = /^[\p{L}\p{N}]+(?:[ _/-][\p{L}\p{N}]+)*$/u;

const EMPTY_TERM_MESSAGE = "Concept term must not be empty.";
const TERM_TOO_LONG_MESSAGE = `Concept term must not exceed ${MAX_TERM_LENGTH} characters.`;
const TERM_TOO_MANY_WORDS_MESSAGE = `Concept term must not exceed ${MAX_TERM_WORDS} words.`;
const EMPTY_DOMAIN_MESSAGE = "Concept domain must not be empty.";
const INVALID_DOMAIN_MESSAGE = `Concept domain must be 1..${MAX_DOMAIN_LENGTH} valid characters.`;

export function normalizeTerm(rawTerm: string): NormalizedTerm {
  const nfcTerm = rawTerm.normalize("NFC");
  const collapsed = nfcTerm.replace(/\s+/g, " ").trim();
  const displayTerm = collapsed.replace(OUTER_SENTENCE_PUNCTUATION_REGEX, "").trim();

  if (displayTerm.length === 0) {
    throw new ConceptValidationError("EMPTY_TERM", EMPTY_TERM_MESSAGE);
  }

  const normalizedTerm = displayTerm.toLocaleLowerCase("pl").normalize("NFC");

  if (displayTerm.length > MAX_TERM_LENGTH || normalizedTerm.length > MAX_TERM_LENGTH) {
    throw new ConceptValidationError("TERM_TOO_LONG", TERM_TOO_LONG_MESSAGE);
  }

  const wordCount = displayTerm.split(" ").length;
  if (wordCount > MAX_TERM_WORDS) {
    throw new ConceptValidationError("TERM_TOO_MANY_WORDS", TERM_TOO_MANY_WORDS_MESSAGE);
  }

  return {
    normalizedTerm,
    displayTerm,
  };
}

export function normalizeDomain(rawDomain: string): string {
  const nfcDomain = rawDomain.normalize("NFC");
  const collapsed = nfcDomain.replace(/\s+/g, " ").trim();
  const domain = collapsed.toLocaleLowerCase("pl").normalize("NFC");

  if (domain.length === 0) {
    throw new ConceptValidationError("EMPTY_DOMAIN", EMPTY_DOMAIN_MESSAGE);
  }

  if (domain.length > MAX_DOMAIN_LENGTH || !DOMAIN_ALLOWED_REGEX.test(domain)) {
    throw new ConceptValidationError("INVALID_DOMAIN", INVALID_DOMAIN_MESSAGE);
  }

  return domain;
}

export function buildConceptKey(rawTerm: string, rawDomain: string): ConceptKey {
  const { normalizedTerm, displayTerm } = normalizeTerm(rawTerm);
  const domain = normalizeDomain(rawDomain);

  return {
    normalizedTerm,
    displayTerm,
    domain,
  };
}
