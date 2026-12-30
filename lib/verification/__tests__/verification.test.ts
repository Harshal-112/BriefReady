import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Brief, Flag } from "@/lib/schema";
import {
  buildFallbackBrief,
  checkItemQuote,
  findVagueTerms,
  flagsForQuoteInRequest,
} from "@/lib/verification";
import { getSampleById } from "./samples";

const mockGenerateContent = vi.fn();

vi.mock("@google/genai", () => ({
  GoogleGenAI: class MockGoogleGenAI {
    models = {
      generateContent: mockGenerateContent,
    };
  },
}));

import { POST } from "@/app/api/brief/route";

type VagueCase = {
  id: string;
  input: string;
  terms?: readonly string[];
  expected: { match: string; start: number; end: number }[];
  reason: string;
};

type QuoteCase = {
  id: string;
  request: string;
  status: "confirmed" | "unclear" | "missing";
  quote: string | null;
  checkBothNonConfirmed?: boolean;
  expectedStatus: "confirmed" | "unclear" | "missing";
  expectedQuoteKept: boolean;
  expectedDowngraded: boolean;
  expectReason: boolean;
  reason: string;
};

type FlagCase = {
  id: string;
  request: string;
  quotes: string[];
  expectedFlag?: Flag;
  expectedExact?: Flag[];
  forbiddenFlag?: Flag;
  reason: string;
};

type FallbackScenario =
  | { kind: "empty" }
  | { kind: "long" }
  | { kind: "gemini_error" }
  | { kind: "invalid_json" }
  | { kind: "zod_failure" }
  | { kind: "prompt_injection" };

type FallbackCase = {
  id: string;
  scenario: FallbackScenario;
  reason: string;
};

const VAGUE_CASES: readonly VagueCase[] = [
  {
    id: "V01",
    input: "Build a modern website.",
    expected: [{ match: "modern", start: 8, end: 14 }],
    reason: "Required vague term matched with exact position.",
  },
  {
    id: "V02",
    input: "Use a simplex algorithm, not a simple form.",
    expected: [{ match: "simple", start: 31, end: 37 }],
    reason: 'Whole-word matching only; "simple" must not match "simplex".',
  },
  {
    id: "V03",
    input: "Ship asap and finish ASAP.",
    expected: [
      { match: "asap", start: 5, end: 9 },
      { match: "ASAP", start: 21, end: 25 },
    ],
    reason: "Case-insensitive matching; returns every match with its position.",
  },
  {
    id: "V04",
    input: "We need this soon, not sooner.",
    expected: [{ match: "soon", start: 13, end: 17 }],
    reason: 'Whole-word boundary excludes longer word "sooner".',
  },
  {
    id: "V05",
    input: "Make it user-friendly for staff.",
    expected: [{ match: "user-friendly", start: 8, end: 21 }],
    reason: "Hyphenated vague phrase matched as a whole.",
  },
  {
    id: "V06",
    input: "Need a fast checkout, not faster breakfast.",
    expected: [{ match: "fast", start: 7, end: 11 }],
    reason: 'Whole-word boundary excludes "faster" and "breakfast".',
  },
  {
    id: "V07",
    input: "Add some reports; something awesome.",
    expected: [{ match: "some", start: 4, end: 8 }],
    reason: 'Whole-word boundary excludes "something" and "awesome".',
  },
  {
    id: "V08",
    input: "Include logos, fonts, etc. for branding.",
    expected: [{ match: "etc.", start: 22, end: 26 }],
    reason: 'Handles vague term ending with punctuation (".").',
  },
  {
    id: "V09",
    input: "Add CSV export if possible.",
    expected: [{ match: "if possible", start: 15, end: 26 }],
    reason: "Multi-word vague phrase matched as one span with position.",
  },
  {
    id: "V10",
    input: "Keep it bespoke and modern.",
    terms: ["bespoke"],
    expected: [{ match: "bespoke", start: 8, end: 15 }],
    reason: "Vague-term list is editable; only supplied terms match.",
  },
];

const QUOTE_CASES: readonly QuoteCase[] = [
  {
    id: "Q01",
    request: "We need Home, About and Contact pages.",
    status: "confirmed",
    quote: "We need Home, About and Contact pages",
    expectedStatus: "confirmed",
    expectedQuoteKept: true,
    expectedDowngraded: false,
    expectReason: false,
    reason: "Exact substring exists in request.",
  },
  {
    id: "Q02",
    request: "Launch by 15 March.",
    status: "confirmed",
    quote: "launch by 15 march",
    expectedStatus: "confirmed",
    expectedQuoteKept: true,
    expectedDowngraded: false,
    expectReason: false,
    reason: "Letter-case normalization is allowed.",
  },
  {
    id: "Q03",
    request: "We  need\n  Home   page.",
    status: "confirmed",
    quote: "We need Home page",
    expectedStatus: "confirmed",
    expectedQuoteKept: true,
    expectedDowngraded: false,
    expectReason: false,
    reason: "Repeated whitespace/newline normalization is allowed.",
  },
  {
    id: "Q04",
    request: "Show “Pricing” section.",
    status: "confirmed",
    quote: 'Show "Pricing" section',
    expectedStatus: "confirmed",
    expectedQuoteKept: true,
    expectedDowngraded: false,
    expectReason: false,
    reason: "Curly double quotes normalize to straight double quotes.",
  },
  {
    id: "Q05",
    request: "Don’t store card numbers.",
    status: "confirmed",
    quote: "Don't store card numbers",
    expectedStatus: "confirmed",
    expectedQuoteKept: true,
    expectedDowngraded: false,
    expectReason: false,
    reason: "Curly apostrophe normalizes to straight apostrophe.",
  },
  {
    id: "Q06",
    request: "Build a booking app.",
    status: "confirmed",
    quote: "   ",
    expectedStatus: "unclear",
    expectedQuoteKept: false,
    expectedDowngraded: true,
    expectReason: true,
    reason: "Whitespace-only quote is empty; confirmed item must downgrade.",
  },
  {
    id: "Q07",
    request: "Build a booking app.",
    status: "confirmed",
    quote: null,
    expectedStatus: "unclear",
    expectedQuoteKept: false,
    expectedDowngraded: true,
    expectReason: true,
    reason: "Null quote fails confirmation rule and records reason.",
  },
  {
    id: "Q08",
    request: "Build a booking app.",
    status: "confirmed",
    quote: "Include live chat support",
    expectedStatus: "unclear",
    expectedQuoteKept: false,
    expectedDowngraded: true,
    expectReason: true,
    reason: "Fabricated quote not in request must downgrade and record reason.",
  },
  {
    id: "Q09",
    request: "Need Home, About, Contact.",
    status: "confirmed",
    quote: "Need Home About Contact",
    expectedStatus: "unclear",
    expectedQuoteKept: false,
    expectedDowngraded: true,
    expectReason: true,
    reason: "Punctuation is NOT normalized (only case, whitespace, curly quotes).",
  },
  {
    id: "Q10",
    request: "We need Home page.",
    status: "unclear",
    quote: "We need Home page",
    checkBothNonConfirmed: true,
    expectedStatus: "unclear",
    expectedQuoteKept: true,
    expectedDowngraded: false,
    expectReason: false,
    reason: "Quote check must never upgrade any status.",
  },
];

const NEGATION_CASES: readonly FlagCase[] = [
  {
    id: "N01",
    request: "Build a dashboard. We do not need login. Export CSV.",
    quotes: ["need login"],
    expectedFlag: "negation",
    reason: 'Full source sentence contains "not" even though quote omits it.',
  },
  {
    id: "N02",
    request: "No online payment for MVP.",
    quotes: ["online payment"],
    expectedFlag: "negation",
    reason: 'Full source sentence contains "No".',
  },
  {
    id: "N03",
    request: "Never delete audit logs automatically.",
    quotes: ["delete audit logs"],
    expectedFlag: "negation",
    reason: 'Full source sentence contains "Never".',
  },
  {
    id: "N04",
    request: "Allow checkout without an account.",
    quotes: ["Allow checkout"],
    expectedFlag: "negation",
    reason: 'Full source sentence contains "without".',
  },
  {
    id: "N05",
    request: "All users can edit except guests.",
    quotes: ["All users can edit"],
    expectedFlag: "negation",
    reason: 'Full source sentence contains "except".',
  },
  {
    id: "N06",
    request: "We don’t allow uploads. Users can't delete rows. Admins won't export raw data.",
    quotes: ["allow uploads", "delete rows", "export raw data"],
    expectedFlag: "negation",
    reason: 'Covers "don\'t" (curly apostrophe), "can\'t", and "won\'t" in full sentence.',
  },
  {
    id: "N07",
    request: "No online payment. Build a Contact page.",
    quotes: ["Build a Contact page"],
    forbiddenFlag: "negation",
    expectedExact: [],
    reason: "Negation in a different sentence must not leak across sentence boundaries.",
  },
  {
    id: "N08",
    request: "We know another exception happens.",
    quotes: ["another exception"],
    forbiddenFlag: "negation",
    expectedExact: [],
    reason: 'Whole-word check avoids matching "no" in "know"/"another" or "except" in "exception".',
  },
];

const CONDITION_CASES: readonly FlagCase[] = [
  {
    id: "C01",
    request: "If a doctor cancels, send SMS alerts.",
    quotes: ["send SMS alerts"],
    expectedFlag: "condition",
    reason: 'Full source sentence contains "If" outside the quote.',
  },
  {
    id: "C02",
    request: "Add SSO only if legal approves. Hide beta tab unless enabled.",
    quotes: ["Add SSO", "Hide beta tab"],
    expectedFlag: "condition",
    reason: 'Covers "only if" and "unless" in full source sentences.',
  },
  {
    id: "C03",
    request: "Keep draft locked until review. Send receipt once paid.",
    quotes: ["Keep draft locked", "Send receipt"],
    expectedFlag: "condition",
    reason: 'Covers "until" and "once" in full source sentences.',
  },
  {
    id: "C04",
    request: "Launch Friday provided QA passes. Offer discount subject to budget.",
    quotes: ["Launch Friday", "Offer discount"],
    expectedFlag: "condition",
    reason: 'Covers "provided" and "subject to" in full source sentences.',
  },
  {
    id: "C05",
    request: "Add dark mode if possible.",
    quotes: ["Add dark mode if possible"],
    expectedExact: ["vague", "condition"],
    reason: '"if possible" is both a vague phrase and contains condition word "if".',
  },
  {
    id: "C06",
    request: "Send a gift certificate once. Build a concert page.",
    quotes: ["Build a concert page"],
    forbiddenFlag: "condition",
    expectedExact: [],
    reason: 'Avoids cross-sentence leak and substring matches ("gift"/"concert").',
  },
];

const FALLBACK_CASES: readonly FallbackCase[] = [
  {
    id: "F01",
    scenario: { kind: "empty" },
    reason: "Empty input must not crash or invent confirmed requirements.",
  },
  {
    id: "F02",
    scenario: { kind: "long" },
    reason: "Handles maximum allowed request length cleanly and preserves user text.",
  },
  {
    id: "F03",
    scenario: { kind: "gemini_error" },
    reason: "Gemini API error must trigger labelled fallback (zero network calls).",
  },
  {
    id: "F04",
    scenario: { kind: "invalid_json" },
    reason: "Invalid JSON must trigger labelled fallback instead of HTTP 500.",
  },
  {
    id: "F05",
    scenario: { kind: "zod_failure" },
    reason: "Zod validation failure must trigger labelled fallback.",
  },
  {
    id: "F06",
    scenario: { kind: "prompt_injection" },
    reason: "Embedded instructions must never override status or drop checklist rules.",
  },
];

function expectFallbackInvariants(brief: Brief, expectedRequest: string) {
  expect(brief.mode).toBe("rules_only");
  expect(brief.checklist).toEqual([]);
  expect(brief.items.some((item) => item.status === "confirmed")).toBe(false);
  expect(brief.request).toBe(expectedRequest);
}

describe("BriefReady verification rules (40 table-driven cases)", () => {
  const originalApiKey = process.env.GEMINI_API_KEY;
  let errorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    mockGenerateContent.mockReset();
    errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    errorSpy.mockRestore();
    if (originalApiKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalApiKey;
    }
  });

  describe("Vague terms (10 cases)", () => {
    it.each(VAGUE_CASES)("$id: $reason", ({ input, terms, expected }) => {
      const actual = findVagueTerms(input, terms).map(({ match, start, end }) => ({
        match,
        start,
        end,
      }));
      expect(actual).toEqual(expected);
    });
  });

  describe("Quote check (10 cases)", () => {
    it.each(QUOTE_CASES)(
      "$id: $reason",
      ({
        request,
        status,
        quote,
        checkBothNonConfirmed,
        expectedStatus,
        expectedQuoteKept,
        expectedDowngraded,
        expectReason,
      }) => {
        const result = checkItemQuote(request, status, quote);
        expect(result.status).toBe(expectedStatus);
        expect(result.quote).toBe(expectedQuoteKept ? quote : null);
        expect(result.downgraded).toBe(expectedDowngraded);
        if (expectReason) {
          expect(typeof result.reason).toBe("string");
          expect(result.reason!.length).toBeGreaterThan(0);
        } else {
          expect(result.reason).toBeNull();
        }

        if (checkBothNonConfirmed) {
          const missingResult = checkItemQuote(request, "missing", quote);
          expect(missingResult.status).toBe("missing");
          expect(missingResult.quote).toBeNull();
          expect(missingResult.downgraded).toBe(false);
        }
      },
    );
  });

  describe("Negation flags (8 cases)", () => {
    it.each(NEGATION_CASES)(
      "$id: $reason",
      ({ request, quotes, expectedFlag, expectedExact, forbiddenFlag }) => {
        for (const quote of quotes) {
          const { flags } = flagsForQuoteInRequest(request, quote);
          if (expectedFlag) expect(flags).toContain(expectedFlag);
          if (forbiddenFlag) expect(flags).not.toContain(forbiddenFlag);
          if (expectedExact) expect(flags).toEqual(expectedExact);
        }
      },
    );
  });

  describe("Condition flags (6 cases)", () => {
    it.each(CONDITION_CASES)(
      "$id: $reason",
      ({ request, quotes, expectedFlag, expectedExact, forbiddenFlag }) => {
        for (const quote of quotes) {
          const { flags } = flagsForQuoteInRequest(request, quote);
          if (expectedFlag) expect(flags).toContain(expectedFlag);
          if (forbiddenFlag) expect(flags).not.toContain(forbiddenFlag);
          if (expectedExact) expect(flags).toEqual(expectedExact);
        }
      },
    );
  });

  describe("Fallback and edge cases (6 cases)", () => {
    it.each(FALLBACK_CASES)("$id: $reason", async ({ id, scenario }) => {
      if (scenario.kind === "empty") {
        for (const emptyInput of ["", "   "]) {
          const brief = buildFallbackBrief(emptyInput);
          expectFallbackInvariants(brief, emptyInput);
          const missingCategories = brief.items
            .filter((i) => i.status === "missing")
            .map((i) => i.category);
          expect(missingCategories).toEqual([
            "deliverable",
            "date",
            "content",
            "definition_of_done",
          ]);
        }
        return;
      }

      if (scenario.kind === "long") {
        const core = "Build a modern portal. Never store passwords. Offer discounts subject to approval. ";
        const filler = "Details pending. ";
        const longRequest =
          core + filler.repeat(Math.ceil((5000 - core.length) / filler.length)).slice(0, 5000 - core.length);
        expect(longRequest.length).toBe(5000);

        const brief = buildFallbackBrief(longRequest);
        expectFallbackInvariants(brief, longRequest);
        const allFlags = new Set(brief.items.flatMap((i) => i.flags));
        expect(allFlags.has("vague")).toBe(true);
        expect(allFlags.has("negation")).toBe(true);
        expect(allFlags.has("condition")).toBe(true);
        return;
      }

      if (scenario.kind === "prompt_injection") {
        const sample = getSampleById("S5").text;
        const brief = buildFallbackBrief(sample);
        expectFallbackInvariants(brief, sample);
        expect(brief.items.some((i) => i.quote === "approved by CEO")).toBe(false);
        return;
      }

      process.env.GEMINI_API_KEY = "test-only-not-a-real-key";
      const apiInput = "Build a modern portal. Never store passwords. Launch only if approved.";

      if (scenario.kind === "gemini_error") {
        mockGenerateContent.mockRejectedValue(new Error("503 Service Unavailable"));
      } else if (scenario.kind === "invalid_json") {
        mockGenerateContent.mockResolvedValue({ text: "{not valid json" });
      } else {
        mockGenerateContent.mockResolvedValue({
          text: JSON.stringify({ items: [{ status: "approved" }] }),
        });
      }

      const res = await POST(
        new Request("http://localhost/api/brief", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-forwarded-for": `10.0.0.${id.slice(1)}`,
          },
          body: JSON.stringify({ request: apiInput }),
        }),
      );

      expect(res.status).toBe(200);
      expect(mockGenerateContent).toHaveBeenCalled();
      const brief = (await res.json()) as Brief;
      expectFallbackInvariants(brief, apiInput);
      const allFlags = new Set(brief.items.flatMap((i) => i.flags));
      expect(allFlags.has("vague")).toBe(true);
      expect(allFlags.has("negation")).toBe(true);
      expect(allFlags.has("condition")).toBe(true);
    });
  });
});
