import { describe, expect, it, vi } from 'vitest';
import { CrosdatApiError, createCrosdatClient, verifyDpopProof } from '../index.js';
import type { ClinicalTransport } from '../types.js';

describe('CrosdatClient and HttpClinicalTransport', () => {
  it('attaches RFC 9449 DPoP headers, rotates DPoP-Nonce, and unwraps { data } envelopes', async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const fetchFn: typeof fetch = vi.fn(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      calls.push({ url, init });
      return new Response(
        JSON.stringify({
          data: {
            medicationKey: 'gentamicin',
            medicationName: 'Gentamicin',
            route: 'IV',
            dosePerKg: 7.5,
            doseBasis: 'mg/kg/dose',
            calculatedSingleDose: 30,
            doseUnit: 'mg',
            cappedAtMaxSingleDose: false,
            frequencyLabel: 'Every 24 hours',
            codes: [],
            alerts: [],
            appliedFacilityOverrides: [],
            citations: [{ sourceId: 'who-pb', title: 'WHO Pocket Book' }],
          },
        }),
        {
          status: 200,
          headers: {
            'Content-Type': 'application/json',
            'DPoP-Nonce': 'next_nonce_99',
          },
        },
      );
    });

    const client = createCrosdatClient({
      baseUrl: 'https://api.crosdat.com/api/v1/',
      sessionToken: 'sess_tok_live',
      fetchFn,
    });

    const first = await client.evaluateDose({
      patient: { ageDays: 120, sex: 'FEMALE', weightKg: 4.0 },
      medicationKey: 'gentamicin',
      route: 'IV',
    });
    expect(first.calculatedSingleDose).toBe(30);

    await client.listCalculators();
    expect(calls).toHaveLength(2);

    const firstHeaders = calls[0]!.init?.headers as Record<string, string>;
    expect(firstHeaders.Authorization).toBe('DPoP sess_tok_live');
    const verifiedFirst = await verifyDpopProof(firstHeaders.DPoP!);
    expect(verifiedFirst.nonce).toBeUndefined();

    const secondHeaders = calls[1]!.init?.headers as Record<string, string>;
    const verifiedSecond = await verifyDpopProof(secondHeaders.DPoP!);
    expect(verifiedSecond.nonce).toBe('next_nonce_99');
  });

  it('retries transient 503 responses and parses structured CrosdatApiError on 429', async () => {
    let count = 0;
    const fetchFn: typeof fetch = vi.fn(async () => {
      count += 1;
      if (count === 1) {
        return new Response('Service Unavailable', { status: 503 });
      }
      return new Response(
        JSON.stringify({
          error: {
            code: 'QUOTA_EXCEEDED',
            message: 'Monthly clinical evaluation quota reached.',
            details: { limit: 10000 },
          },
        }),
        {
          status: 429,
          headers: { 'X-Request-ID': 'req_abc_429' },
        },
      );
    });

    const client = createCrosdatClient({
      baseUrl: 'https://api.crosdat.com/api/v1',
      apiKey: 'ck_test_123',
      enableDpop: false,
      maxRetries: 1,
      fetchFn,
    });

    await expect(
      client.searchGuidelines({ query: 'neonatal hypoglycaemia', limit: 3 }),
    ).rejects.toMatchObject({
      name: 'CrosdatApiError',
      status: 429,
      code: 'QUOTA_EXCEEDED',
      requestId: 'req_abc_429',
      details: { limit: 10000 },
    } satisfies Partial<CrosdatApiError>);
    expect(count).toBe(2);
  });

  it('supports injecting a custom ClinicalTransport across all client methods', async () => {
    const customTransport: ClinicalTransport = {
      createEmbedSession: vi.fn(),
      evaluateDifferentials: vi.fn(),
      evaluateDose: vi.fn(),
      evaluateNeonatalTpn: vi.fn(),
      evaluateGrowth: vi.fn(async () => ({
        standardUsed: 'WHO_CHILD_GROWTH' as const,
        indicators: [
          {
            indicator: 'WEIGHT_FOR_AGE' as const,
            zScore: -1.2,
            percentile: 11.5,
            classification: 'Normal weight',
            loincCode: '77606-2',
          },
        ],
        alerts: [],
        citations: [],
      })),
      listCalculators: vi.fn(async () => []),
      evaluateCalculator: vi.fn(),
      searchGuidelines: vi.fn(),
    };

    const client = createCrosdatClient({ transport: customTransport });
    const growth = await client.evaluateGrowth({
      sex: 'MALE',
      measurements: [{ ageDays: 180, weightKg: 7.2 }],
    });
    expect(growth.standardUsed).toBe('WHO_CHILD_GROWTH');
    expect(customTransport.evaluateGrowth).toHaveBeenCalledTimes(1);
  });

  it('submits PHI-free clinical feedback to POST /v1/feedback with DPoP and unwraps { data }', async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const fetchFn: typeof fetch = vi.fn(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      calls.push({ url, init });
      return new Response(
        JSON.stringify({
          data: {
            accepted: true,
            ticketRef: 'FBK-2026-0042',
          },
        }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        },
      );
    });

    const client = createCrosdatClient({
      baseUrl: 'https://api.crosdat.com/api/v1/',
      sessionToken: 'sess_tok_feedback',
      fetchFn,
    });

    const result = await client.submitFeedback({
      category: 'CLINICAL_ACCURACY',
      reasonCode: 'FORMULARY_MISMATCH',
      surfaceKey: 'dose-prescriber',
      targetKey: 'amoxicillin',
      message: 'Local hospital stocks 125 mg / 5 mL suspension only.',
      idempotencyKey: 'idem-feedback-1',
      contextMetadata: { bundleVersion: '2026.11' },
    });

    expect(result).toEqual({ accepted: true, ticketRef: 'FBK-2026-0042' });
    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toBe('https://api.crosdat.com/api/v1/feedback');
    expect(calls[0]!.init?.method).toBe('POST');
    expect(JSON.parse(calls[0]!.init?.body as string)).toEqual({
      category: 'CLINICAL_ACCURACY',
      reasonCode: 'FORMULARY_MISMATCH',
      surfaceKey: 'dose-prescriber',
      targetKey: 'amoxicillin',
      message: 'Local hospital stocks 125 mg / 5 mL suspension only.',
      idempotencyKey: 'idem-feedback-1',
      contextMetadata: { bundleVersion: '2026.11' },
    });

    const headers = calls[0]!.init?.headers as Record<string, string>;
    expect(headers.Authorization).toBe('DPoP sess_tok_feedback');
    const verified = await verifyDpopProof(headers.DPoP!);
    expect(verified.httpMethod).toBe('POST');
    expect(verified.httpUrl).toBe('https://api.crosdat.com/api/v1/feedback');
  });

  it('requests /growth/standards with optional keys query parameter and evaluates longitudinal growthSeries', async () => {
    const urls: string[] = [];
    const fetchFn: typeof fetch = vi.fn(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      urls.push(url);
      if (url.includes('/growth/standards')) {
        return new Response(
          JSON.stringify({
            data: {
              WHO_WEIGHT_FOR_AGE_BOYS_0_5Y: {
                standardKey: 'WHO_WEIGHT_FOR_AGE_BOYS_0_5Y',
                axes: ['ageMonths', 'L', 'M', 'S'],
                data: [],
              },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(
        JSON.stringify({
          data: {
            standardUsed: 'WHO_CHILD_GROWTH',
            standardFamily: 'DOWN_SYNDROME',
            indicators: [],
            alerts: [],
            citations: [],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });

    const client = createCrosdatClient({
      baseUrl: 'https://api.crosdat.com/api/v1',
      apiKey: 'ck_test_growth',
      enableDpop: false,
      fetchFn,
    });

    await client.listGrowthStandards();
    const filtered = await client.listGrowthStandards(['WHO_WEIGHT_FOR_AGE_BOYS_0_5Y']);
    expect(filtered.WHO_WEIGHT_FOR_AGE_BOYS_0_5Y?.standardKey).toBe('WHO_WEIGHT_FOR_AGE_BOYS_0_5Y');

    const evalRes = await client.evaluateGrowth({
      sex: 'MALE',
      conditionProfile: 'DOWN_SYNDROME',
      measurements: [
        {
          ageDays: 365,
          weightKg: 8.6,
          heightCm: 72.1,
          headCircumferenceCm: 43.8,
          muacCm: 13.8,
          recordedAt: '2026-01-15T10:00:00Z',
          label: '12-month follow-up',
        },
      ],
    });
    expect(evalRes.standardFamily).toBe('DOWN_SYNDROME');
    expect(urls).toEqual([
      'https://api.crosdat.com/api/v1/growth/standards',
      'https://api.crosdat.com/api/v1/growth/standards?keys=WHO_WEIGHT_FOR_AGE_BOYS_0_5Y',
      'https://api.crosdat.com/api/v1/growth/evaluate',
    ]);
  });

  it('posts citation-locked evidence queries to POST /evidence/ask with DPoP and Bearer auth', async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const sampleResponse = {
      status: 'ANSWERED' as const,
      answerMarkdown: 'Initial parenteral artesunate dose is 3.0 mg/kg for children < 20 kg [1].',
      citations: [
        {
          footnoteIndex: 1,
          passageId: 'who-malaria-p42',
          sourceId: 'who-malaria',
          title: 'WHO Guidelines for Malaria',
          excerpt: 'Children weighing < 20 kg should receive 3.0 mg/kg parenteral artesunate.',
          pageNumber: 42,
          sectionHeading: 'Severe Malaria Dosing',
        },
      ],
      deterministicToolResults: [
        {
          toolName: 'calculate_paediatric_dose',
          summary: 'Artesunate 36 mg IV at 0, 12, and 24 hours',
          payload: { calculatedSingleDose: 36, doseUnit: 'mg' },
        },
      ],
      contentVersion: '2026.11.0',
      modelId: 'crosdat-evidence-v1',
      topEvidenceScore: 0.94,
      latencyMs: 185,
    };

    const fetchFn: typeof fetch = vi.fn(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      calls.push({ url, init });
      return new Response(JSON.stringify({ data: sampleResponse }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    const dpopClient = createCrosdatClient({
      baseUrl: 'https://api.crosdat.com/api/v1',
      sessionToken: 'sess_tok_evidence',
      fetchFn,
    });

    const dpopResult = await dpopClient.askClinicalEvidence({
      question: 'What is the IV artesunate dose for a 12 kg child with severe malaria?',
      patient: { ageDays: 900, sex: 'FEMALE', weightKg: 12 },
      contextSlugs: ['severe-malaria'],
      maxCitations: 3,
    });

    expect(dpopResult).toEqual(sampleResponse);
    expect(calls[0]!.url).toBe('https://api.crosdat.com/api/v1/evidence/ask');
    expect(calls[0]!.init?.method).toBe('POST');
    const dpopHeaders = calls[0]!.init?.headers as Record<string, string>;
    expect(dpopHeaders.Authorization).toBe('DPoP sess_tok_evidence');
    const verified = await verifyDpopProof(dpopHeaders.DPoP!);
    expect(verified.httpMethod).toBe('POST');
    expect(verified.httpUrl).toBe('https://api.crosdat.com/api/v1/evidence/ask');

    const bearerClient = createCrosdatClient({
      baseUrl: 'https://api.crosdat.com/api/v1',
      apiKey: 'ck_test_evidence',
      enableDpop: false,
      fetchFn,
    });
    await bearerClient.askClinicalEvidence({
      question: 'When is parenteral artesunate de-escalated to oral ACT?',
    });
    const bearerHeaders = calls[1]!.init?.headers as Record<string, string>;
    expect(bearerHeaders.Authorization).toBe('Bearer ck_test_evidence');
    expect(bearerHeaders.DPoP).toBeUndefined();
  });

  it('defaults baseUrl to https://api.crosdat.com/api/v1 when omitted', async () => {
    const urls: string[] = [];
    const fetchFn: typeof fetch = vi.fn(async (input) => {
      urls.push(typeof input === 'string' ? input : input.toString());
      return new Response(JSON.stringify({ data: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    const client = createCrosdatClient({
      apiKey: 'ck_test_default',
      enableDpop: false,
      fetchFn,
    });
    await client.listCalculators();
    expect(urls[0]).toBe('https://api.crosdat.com/api/v1/calculators');
  });

  it('lists gradable tests, grades values, and reads the vaccine schedule', async () => {
    const calls: Array<{ url: string; method?: string }> = [];
    const fetchFn: typeof fetch = vi.fn(async (input, init) => {
      calls.push({ url: typeof input === 'string' ? input : input.toString(), method: init?.method });
      return new Response(JSON.stringify({ data: {} }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });
    const client = createCrosdatClient({ apiKey: 'ck_test_lab', enableDpop: false, fetchFn });

    await client.listInvestigations();
    await client.evaluateInvestigation({ investigationKey: 'FULL_BLOOD_COUNT', values: { HB: 12 }, patient: {} });
    await client.getImmunisationSchedule();

    expect(calls).toEqual([
      { url: 'https://api.crosdat.com/api/v1/investigations', method: 'GET' },
      { url: 'https://api.crosdat.com/api/v1/investigations/FULL_BLOOD_COUNT/evaluate', method: 'POST' },
      { url: 'https://api.crosdat.com/api/v1/immunisations/schedule', method: 'GET' },
    ]);
  });

  it('evaluates ABO/RhD blood compatibility via POST /blood/compatibility', async () => {
    const calls: Array<{ url: string; method?: string; body?: unknown }> = [];
    const fetchFn: typeof fetch = vi.fn(async (input, init) => {
      calls.push({
        url: typeof input === 'string' ? input : input.toString(),
        method: init?.method,
        body: init?.body ? JSON.parse(String(init.body)) : undefined,
      });
      return new Response(
        JSON.stringify({
          data: {
            component: 'RED_CELLS',
            donorGroup: 'O_NEGATIVE',
            verdict: 'COMPATIBLE',
            isEmergencyReleasable: true,
            needsCrossmatch: true,
            alerts: [],
            citations: [],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });
    const client = createCrosdatClient({ apiKey: 'ck_test_blood', enableDpop: false, fetchFn });

    const res = await client.evaluateBloodCompatibility({
      component: 'RED_CELLS',
      donorGroup: 'O_NEGATIVE',
      recipientGroup: 'A_POSITIVE',
      motherGroup: 'O_POSITIVE',
    });

    expect(res.verdict).toBe('COMPATIBLE');
    expect(res.isEmergencyReleasable).toBe(true);
    expect(calls).toEqual([
      {
        url: 'https://api.crosdat.com/api/v1/blood/compatibility',
        method: 'POST',
        body: {
          component: 'RED_CELLS',
          donorGroup: 'O_NEGATIVE',
          recipientGroup: 'A_POSITIVE',
          motherGroup: 'O_POSITIVE',
        },
      },
    ]);
  });

  it('routes commercial clinical intelligence, FHIR, terminology, envelope, and origin-root CDS Hooks endpoints', async () => {
    const calls: Array<{ url: string; method: string; body: string | undefined }> = [];
    const fetchFn: typeof fetch = vi.fn(async (input, init) => {
      calls.push({
        url: typeof input === 'string' ? input : input.toString(),
        method: init?.method ?? 'GET',
        body: typeof init?.body === 'string' ? init.body : undefined,
      });
      return new Response(JSON.stringify({ data: { ok: true, cards: [] } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    const client = createCrosdatClient({
      baseUrl: 'https://api.crosdat.com/api/v1',
      apiKey: 'ck_test_intel',
      enableDpop: false,
      fetchFn,
    });

    await client.listClerkingComplaints();
    await client.listDosingMedications();
    await client.listGuidelineCatalog();
    await client.evaluateEarlyWarning({ scale: 'PEWS', vitals: { respiratoryRate: 30 } });
    await client.evaluateLabourCareGuide({ observations: [] });
    await client.checkPrescribingSafety({ orders: [], patient: {} });
    await client.validateTerminologyCode({ system: 'snomed', code: '386661006' });
    await client.lookupTerminologyCode({ system: 'loinc', code: '29463-7' });
    await client.translateTerminologyCode({ sourceSystem: 'snomed', code: '386661006' });
    await client.normalizeClinicalTerm({ term: 'PCV' });
    await client.evaluateFhirBundle({ resourceType: 'Bundle', type: 'collection', entry: [] });
    await client.generateCaregiverReturnSheet({ conditionKey: 'paediatric-pneumonia' });
    await client.requestBundleEnvelope();
    const cds = await client.invokeCdsHook('crosdat-paediatric-triage', { hook: 'patient-view', context: {} });

    expect(calls.map((c) => c.url)).toEqual([
      'https://api.crosdat.com/api/v1/clerking/complaints',
      'https://api.crosdat.com/api/v1/dosing/medications',
      'https://api.crosdat.com/api/v1/guidelines/catalog',
      'https://api.crosdat.com/api/v1/early-warning/evaluate',
      'https://api.crosdat.com/api/v1/labour-care-guide/evaluate',
      'https://api.crosdat.com/api/v1/prescribing/check-safety',
      'https://api.crosdat.com/api/v1/terminology/validate-code',
      'https://api.crosdat.com/api/v1/terminology/lookup',
      'https://api.crosdat.com/api/v1/terminology/translate',
      'https://api.crosdat.com/api/v1/terminology/normalize',
      'https://api.crosdat.com/api/v1/fhir/$evaluate',
      'https://api.crosdat.com/api/v1/caregiver-sheet/generate',
      'https://api.crosdat.com/api/v1/bundle/envelope',
      'https://api.crosdat.com/cds-services/crosdat-paediatric-triage',
    ]);
    expect(calls[0]?.method).toBe('GET');
    expect(calls[11]?.method).toBe('POST');
    expect(JSON.parse(calls[11]?.body ?? '{}')).toEqual({ conditionKey: 'paediatric-pneumonia' });
    expect(cds).toEqual({ data: { ok: true, cards: [] } });
  });

  it('retries invokeCdsHook on 503, rotates DPoP-Nonce, and parses structured JSON error responses', async () => {
    let attempts = 0;
    const fetchFn: typeof fetch = vi.fn(async () => {
      attempts += 1;
      if (attempts === 1) {
        return new Response(JSON.stringify({ error: { code: 'TEMPORARILY_UNAVAILABLE', message: 'retry' } }), {
          status: 503,
          headers: { 'Content-Type': 'application/json', 'DPoP-Nonce': 'nonce-cds-2' },
        });
      }
      return new Response(JSON.stringify({ cards: [{ summary: 'Urgent triage' }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    const client = createCrosdatClient({
      baseUrl: 'https://api.crosdat.com/api/v1',
      apiKey: 'ck_test_cds',
      enableDpop: false,
      maxRetries: 1,
      fetchFn,
    });

    const ok = await client.invokeCdsHook('crosdat-paediatric-triage', { hook: 'patient-view', context: {} });
    expect(attempts).toBe(2);
    expect(ok.cards).toHaveLength(1);

    const errClient = createCrosdatClient({
      baseUrl: 'https://api.crosdat.com/api/v1',
      apiKey: 'ck_test_cds',
      enableDpop: false,
      maxRetries: 0,
      fetchFn: vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              error: { code: 'CDS_SERVICE_NOT_FOUND', message: 'Unknown CDS hook service.' },
            }),
            {
              status: 404,
              headers: { 'Content-Type': 'application/json', 'X-Request-ID': 'req-cds-404' },
            },
          ),
      ),
    });

    await expect(
      errClient.invokeCdsHook('missing-hook', { hook: 'patient-view', context: {} }),
    ).rejects.toMatchObject({
      status: 404,
      code: 'CDS_SERVICE_NOT_FOUND',
      message: 'Unknown CDS hook service.',
      requestId: 'req-cds-404',
    });
  });

  it('sends X-Crosdat-SDK attribution header and posts embed telemetry beacons', async () => {
    const calls: Array<{ url: string; headers: Record<string, string>; body?: string }> = [];
    const fetchFn: typeof fetch = vi.fn(async (input, init) => {
      calls.push({
        url: typeof input === 'string' ? input : input.toString(),
        headers: (init?.headers ?? {}) as Record<string, string>,
        body: init?.body as string | undefined,
      });
      return new Response(JSON.stringify({ data: { accepted: true } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    const client = createCrosdatClient({
      baseUrl: 'https://api.crosdat.com/api/v1',
      sessionToken: 'sess_tok_embed',
      enableDpop: false,
      clientName: '@crosdat/mcp',
      clientVersion: '0.1.0',
      fetchFn,
    });

    const res = await client.sendEmbedTelemetry({
      eventKind: 'embed_mounted',
      module: 'dose-prescriber',
      loadMs: 142,
      contentKind: 'drug',
      contentKey: 'AMOXICILLIN',
    });
    expect(res).toEqual({ accepted: true });
    expect(calls[0]?.url).toBe('https://api.crosdat.com/api/v1/embeds/telemetry');
    expect(calls[0]?.headers['X-Crosdat-SDK']).toBe('@crosdat/mcp/0.1.0');
    expect(JSON.parse(calls[0]?.body ?? '{}')).toMatchObject({
      eventKind: 'embed_mounted',
      module: 'dose-prescriber',
      loadMs: 142,
      contentKind: 'drug',
      contentKey: 'AMOXICILLIN',
    });
  });
});
