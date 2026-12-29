import type { ClinicalTransport } from '@crosdat/sdk';
import { PassThrough } from 'node:stream';
import { describe, expect, it, vi } from 'vitest';
import {
  ClinicalMcpToolName,
  MCP_PROTOCOL_VERSION,
  SUPPORTED_MCP_PROTOCOL_VERSIONS,
  createClinicalKnowledgeMcpServer,
  handleMcpHttpRequest,
  runMcpStdioServer,
} from '../index.js';

function createStubTransport(includeEvidence = true): ClinicalTransport {
  return {
    createEmbedSession: vi.fn(),
    evaluateDifferentials: vi.fn(async () => ({
      triagePriority: 'EMERGENCY' as const,
      redFlags: [{ code: 'CONVULSIONS', severity: 'CRITICAL' as const, message: 'Active seizure' }],
      differentials: [],
      recommendedInvestigations: [],
      appliedFacilityOverrides: [],
      citations: [{ sourceId: 'who-imci', title: 'WHO IMCI Chart Booklet' }],
    })),
    evaluateDose: vi.fn(async () => ({
      medicationKey: 'artesunate',
      medicationName: 'Artesunate',
      route: 'IV',
      dosePerKg: 3.0,
      doseBasis: 'mg/kg/dose',
      calculatedSingleDose: 36,
      doseUnit: 'mg',
      cappedAtMaxSingleDose: false,
      frequencyLabel: 'At 0, 12, and 24 hours',
      codes: [],
      alerts: [],
      appliedFacilityOverrides: [],
      citations: [{ sourceId: 'who-malaria', title: 'WHO Malaria Guidelines' }],
    })),
    evaluateNeonatalTpn: vi.fn(async () => ({
      engineVersion: '1.0.0',
      parenteralVolumeMlPerDay: 150,
      aqueousRateMlPerHour: 5.7,
      lipidRateMlPerHour: 0.55,
      estimatedOsmolarityMosmPerL: 820,
      deliveredKcalPerKgDay: 88,
      deliveredGirMgKgMin: 6.0,
      compoundingLines: [],
      warnings: [],
      citations: [],
    })),
    evaluateGrowth: vi.fn(async () => ({
      standardUsed: 'WHO_CHILD_GROWTH' as const,
      indicators: [
        {
          indicator: 'WEIGHT_FOR_LENGTH_HEIGHT' as const,
          zScore: -3.4,
          percentile: 0.03,
          classification: 'Severe Acute Malnutrition',
          loincCode: '77607-0',
        },
      ],
      alerts: [],
      citations: [],
    })),
    listCalculators: vi.fn(async () => []),
    evaluateCalculator: vi.fn(async () => ({
      calculatorSlug: 'blantyre-coma-scale',
      title: 'Blantyre Coma Scale',
      score: 2,
      interpretation: 'Unrousable coma (< 3)',
      alerts: [],
      citations: [],
    })),
    searchGuidelines: vi.fn(async () => ({
      hits: [
        {
          slug: 'severe-malaria',
          kind: 'clinicalPlaybook' as const,
          title: 'Severe Malaria in Children',
          excerpt: 'Children weighing < 20 kg receive parenteral artesunate 3.0 mg/kg/dose.',
          codes: [],
          citation: { sourceId: 'who-malaria', title: 'WHO Guidelines for Malaria' },
        },
      ],
    })),
    ...(includeEvidence
      ? {
          askClinicalEvidence: vi.fn(async (input) => ({
            status: 'ANSWERED' as const,
            answerMarkdown: `Parenteral artesunate is recommended for ${input.question} [1].`,
            citations: [
              {
                footnoteIndex: 1,
                passageId: 'who-malaria-p42',
                sourceId: 'who-malaria',
                title: 'WHO Guidelines for Malaria',
                excerpt: 'Parenteral artesunate 3.0 mg/kg for children < 20 kg.',
                pageNumber: 42,
              },
            ],
            deterministicToolResults: [],
            contentVersion: '2026.11.0',
            modelId: 'crosdat-evidence-v1',
            topEvidenceScore: 0.95,
            latencyMs: 120,
          })),
        }
      : {}),
  };
}

describe('@crosdat/mcp clinical knowledge server and composition', () => {
  it('registers all 21 clinical knowledge tools and supports .registerTool(...) composition', async () => {
    const transport = createStubTransport();
    const server = createClinicalKnowledgeMcpServer({ transport });

    const initialTools = server.listTools().map((t) => t.name);
    expect(initialTools).toEqual([
      ClinicalMcpToolName.SEARCH_GUIDELINES,
      ClinicalMcpToolName.ASK_CLINICAL_EVIDENCE,
      ClinicalMcpToolName.EVALUATE_TRIAGE_AND_DIFFERENTIALS,
      ClinicalMcpToolName.CALCULATE_PAEDIATRIC_DOSE,
      ClinicalMcpToolName.CALCULATE_NEONATAL_TPN,
      ClinicalMcpToolName.COMPUTE_GROWTH_ZSCORE,
      ClinicalMcpToolName.RUN_CLINICAL_CALCULATOR,
      ClinicalMcpToolName.EVALUATE_BLOOD_COMPATIBILITY,
      ClinicalMcpToolName.EVALUATE_INVESTIGATION,
      ClinicalMcpToolName.GET_IMMUNISATION_SCHEDULE,
      ClinicalMcpToolName.EVALUATE_EARLY_WARNING,
      ClinicalMcpToolName.EVALUATE_LABOUR_CARE_GUIDE,
      ClinicalMcpToolName.LIST_CALCULATORS,
      ClinicalMcpToolName.LIST_CLERKING_COMPLAINTS,
      ClinicalMcpToolName.LIST_DOSING_MEDICATIONS,
      ClinicalMcpToolName.LIST_INVESTIGATIONS,
      ClinicalMcpToolName.LIST_GUIDELINE_CATALOG,
      ClinicalMcpToolName.CHECK_PRESCRIBING_SAFETY,
      ClinicalMcpToolName.VALIDATE_TERMINOLOGY_CODE,
      ClinicalMcpToolName.NORMALIZE_CLINICAL_TERM,
      ClinicalMcpToolName.GENERATE_CAREGIVER_RETURN_SHEET,
    ]);

    server.registerTool({
      name: 'custom_domain_tool',
      description: 'Composed extension tool.',
      inputSchema: { type: 'object', properties: { ward: { type: 'string' } } },
      handler: async (args) => ({
        content: [{ type: 'text', text: `ward:${String(args.ward)}` }],
      }),
    });

    expect(server.listTools()).toHaveLength(22);
    expect(() =>
      server.registerTool({
        name: 'custom_domain_tool',
        description: 'Duplicate',
        inputSchema: { type: 'object', properties: {} },
        handler: async () => ({ content: [] }),
      }),
    ).toThrow(/Duplicate MCP tool/);

    const doseRes = await server.callTool(ClinicalMcpToolName.CALCULATE_PAEDIATRIC_DOSE, {
      patient: { ageDays: 900, sex: 'FEMALE', weightKg: 12 },
      medicationKey: 'artesunate',
    });
    expect(doseRes.isError).toBeUndefined();
    expect(doseRes.structuredContent).toMatchObject({
      medicationKey: 'artesunate',
      calculatedSingleDose: 36,
    });

    const evidenceRes = await server.callTool(ClinicalMcpToolName.ASK_CLINICAL_EVIDENCE, {
      question: 'severe malaria in a 12 kg child',
      patient: { ageDays: 900, sex: 'FEMALE', weightKg: 12 },
    });
    expect(evidenceRes.isError).toBeUndefined();
    expect(evidenceRes.structuredContent).toMatchObject({
      status: 'ANSWERED',
      contentVersion: '2026.11.0',
    });

    const composedRes = await server.callTool('custom_domain_tool', { ward: 'NICU' });
    expect(composedRes.content[0]?.text).toBe('ward:NICU');

    const growthTool = server
      .listTools()
      .find((t) => t.name === ClinicalMcpToolName.COMPUTE_GROWTH_ZSCORE);
    expect(growthTool?.description).toContain('INTERGROWTH-21st');
    expect(growthTool?.description).toContain('Turner syndrome');
    expect(growthTool?.inputSchema.properties.conditionProfile).toBeDefined();
  });

  it('returns graceful isError when ask_clinical_evidence is called on a transport without it', async () => {
    const server = createClinicalKnowledgeMcpServer({ transport: createStubTransport(false) });
    const res = await server.callTool(ClinicalMcpToolName.ASK_CLINICAL_EVIDENCE, {
      question: 'artesunate dosing',
    });
    expect(res.isError).toBe(true);
    expect(res.content[0]?.text).toContain('not supported');
  });

  it('handles JSON-RPC 2.0 initialize, notifications, tools/list, tools/call, and stdio framing', async () => {
    const server = createClinicalKnowledgeMcpServer({ transport: createStubTransport() });

    const initReply = await server.handleJsonRpc({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: {},
    });
    expect(initReply?.result).toMatchObject({
      protocolVersion: MCP_PROTOCOL_VERSION,
      serverInfo: { name: 'crosdat-clinical-mcp' },
    });
    expect(SUPPORTED_MCP_PROTOCOL_VERSIONS).toEqual([
      '2025-06-18',
      '2025-03-26',
      '2024-11-05',
    ]);

    // Notifications without `id` return null
    const notifReply = await server.handleJsonRpc({
      jsonrpc: '2.0',
      method: 'notifications/initialized',
    });
    expect(notifReply).toBeNull();

    // Unknown tool returns structured isError: true result
    const unknownToolReply = await server.handleJsonRpc({
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: { name: 'nonexistent_tool', arguments: {} },
    });
    expect(unknownToolReply?.result).toMatchObject({ isError: true });

    // Test newline-delimited JSON-RPC over stdio streams
    const input = new PassThrough();
    const output = new PassThrough();
    const chunks: string[] = [];
    output.on('data', (chunk: Buffer) => chunks.push(chunk.toString('utf8')));

    const close = runMcpStdioServer(server, { input, output });
    input.write(
      `${JSON.stringify({
        jsonrpc: '2.0',
        id: 77,
        method: 'tools/call',
        params: {
          name: ClinicalMcpToolName.SEARCH_GUIDELINES,
          arguments: { query: 'artesunate' },
        },
      })}\n`,
    );

    await new Promise((resolve) => setTimeout(resolve, 40));
    close();

    const parsed = JSON.parse(chunks.join('').trim()) as {
      id: number;
      result: { structuredContent: { hits: Array<{ slug: string }> } };
    };
    expect(parsed.id).toBe(77);
    expect(parsed.result.structuredContent.hits[0]?.slug).toBe('severe-malaria');
  });

  it('supports MCP 2025-06-18 Streamable-HTTP, 2024-11-05 negotiation, and params._meta traceparent', async () => {
    const traceEvents: Array<{ traceparent?: string; method: string; toolName?: string }> = [];
    const server = createClinicalKnowledgeMcpServer({
      transport: createStubTransport(),
      onTraceContext: (ctx) => traceEvents.push(ctx),
    });

    const traceparent = '00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01';

    const initLatest = await handleMcpHttpRequest(server, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: {
        jsonrpc: '2.0',
        id: 10,
        method: 'initialize',
        params: { protocolVersion: '2025-06-18' },
      },
    });
    expect(initLatest.status).toBe(200);
    expect(initLatest.headers['MCP-Protocol-Version']).toBe('2025-06-18');
    expect(initLatest.body).toMatchObject({
      jsonrpc: '2.0',
      id: 10,
      result: { protocolVersion: '2025-06-18' },
    });

    const initLegacy = await handleMcpHttpRequest(server, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'MCP-Protocol-Version': '2024-11-05',
      },
      body: {
        jsonrpc: '2.0',
        id: 11,
        method: 'initialize',
        params: { protocolVersion: '2024-11-05' },
      },
    });
    expect(initLegacy.status).toBe(200);
    expect(initLegacy.headers['MCP-Protocol-Version']).toBe('2024-11-05');
    expect(initLegacy.body).toMatchObject({
      result: { protocolVersion: '2024-11-05' },
    });

    const toolCall = await handleMcpHttpRequest(server, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'MCP-Protocol-Version': '2025-06-18',
      },
      body: {
        jsonrpc: '2.0',
        id: 12,
        method: 'tools/call',
        params: {
          name: ClinicalMcpToolName.ASK_CLINICAL_EVIDENCE,
          arguments: { question: 'severe malaria artesunate' },
          _meta: { traceparent },
        },
      },
    });
    expect(toolCall.status).toBe(200);
    expect(toolCall.headers['MCP-Protocol-Version']).toBe('2025-06-18');
    expect(toolCall.headers.traceparent).toBe(traceparent);
    expect(traceEvents).toContainEqual({
      traceparent,
      method: 'tools/call',
      toolName: ClinicalMcpToolName.ASK_CLINICAL_EVIDENCE,
    });

    const notification = await handleMcpHttpRequest(server, {
      method: 'POST',
      headers: { 'MCP-Protocol-Version': '2025-06-18' },
      body: { jsonrpc: '2.0', method: 'notifications/initialized' },
    });
    expect(notification.status).toBe(202);
    expect(notification.body).toBeUndefined();

    const unsupported = await handleMcpHttpRequest(server, {
      method: 'POST',
      headers: { 'MCP-Protocol-Version': '1999-01-01' },
      body: { jsonrpc: '2.0', id: 13, method: 'ping' },
    });
    expect(unsupported.status).toBe(400);
  });

  it('serves MCP resources/list, resources/read, prompts/list, and prompts/get with error guards', async () => {
    const server = createClinicalKnowledgeMcpServer({
      transport: {
        ...createStubTransport(),
        listClerkingComplaints: vi.fn(async () => []),
        listDosingMedications: vi.fn(async () => []),
        listGuidelineCatalog: vi.fn(async () => []),
      },
    });

    const initReply = await server.handleJsonRpc({
      jsonrpc: '2.0',
      id: 20,
      method: 'initialize',
      params: {},
    });
    expect(initReply?.result).toMatchObject({
      capabilities: {
        tools: { listChanged: false },
        resources: { subscribe: false, listChanged: false },
        prompts: { listChanged: false },
      },
    });

    const resourcesReply = await server.handleJsonRpc({
      jsonrpc: '2.0',
      id: 21,
      method: 'resources/list',
      params: {},
    });
    const resourceUris = (
      (resourcesReply?.result as { resources: Array<{ uri: string }> }).resources
    ).map((r) => r.uri);
    expect(resourceUris).toEqual([
      'crosdat://catalog/calculators',
      'crosdat://catalog/complaints',
      'crosdat://catalog/medications',
      'crosdat://catalog/guidelines',
    ]);

    const readCalc = await server.handleJsonRpc({
      jsonrpc: '2.0',
      id: 22,
      method: 'resources/read',
      params: { uri: 'crosdat://catalog/calculators' },
    });
    expect((readCalc?.result as { contents: Array<{ mimeType: string }> }).contents[0]?.mimeType).toBe(
      'application/json',
    );

    const readMissing = await server.handleJsonRpc({
      jsonrpc: '2.0',
      id: 23,
      method: 'resources/read',
      params: { uri: 'crosdat://catalog/unknown' },
    });
    expect(readMissing?.error?.code).toBe(-32602);

    const promptsReply = await server.handleJsonRpc({
      jsonrpc: '2.0',
      id: 24,
      method: 'prompts/list',
      params: {},
    });
    const promptNames = (
      (promptsReply?.result as { prompts: Array<{ name: string }> }).prompts
    ).map((p) => p.name);
    expect(promptNames).toEqual([
      'paediatric_triage_workflow',
      'safe_dose_and_check',
      'evidence_grounded_brief',
      'neonatal_tpn_review',
      'obstetric_labour_check',
    ]);

    const promptGet = await server.handleJsonRpc({
      jsonrpc: '2.0',
      id: 25,
      method: 'prompts/get',
      params: {
        name: 'safe_dose_and_check',
        arguments: { medicationKey: 'amoxicillin', weightKg: '10', ageDays: '365' },
      },
    });
    const messages = (
      promptGet?.result as { messages: Array<{ content: { text: string } }> }
    ).messages;
    expect(messages[0]?.content.text).toContain('check_prescribing_safety');

    const promptMissing = await server.handleJsonRpc({
      jsonrpc: '2.0',
      id: 26,
      method: 'prompts/get',
      params: { name: 'missing_prompt' },
    });
    expect(promptMissing?.error?.code).toBe(-32602);

    for (const uri of resourceUris) {
      const reply = await server.handleJsonRpc({
        jsonrpc: '2.0',
        id: `res-${uri}`,
        method: 'resources/read',
        params: { uri },
      });
      expect(reply?.error).toBeUndefined();
      expect((reply?.result as { contents: Array<{ uri: string }> }).contents[0]?.uri).toBe(uri);
    }

    const promptArgs: Record<string, Record<string, string>> = {
      paediatric_triage_workflow: { complaints: 'fever', ageDays: '365', weightKg: '10' },
      safe_dose_and_check: { medicationKey: 'amoxicillin', weightKg: '10', ageDays: '365' },
      evidence_grounded_brief: { question: 'severe malaria artesunate' },
      neonatal_tpn_review: { weightKg: '1.2', dayOfLife: '2' },
      obstetric_labour_check: { gestationalAgeWeeks: '39' },
    };
    for (const name of promptNames) {
      const reply = await server.handleJsonRpc({
        jsonrpc: '2.0',
        id: `prompt-${name}`,
        method: 'prompts/get',
        params: { name, arguments: promptArgs[name] ?? {} },
      });
      expect(reply?.error).toBeUndefined();
      expect((reply?.result as { messages: unknown[] }).messages.length).toBeGreaterThan(0);
    }
  });

  it('executes tools/list and all 14 expanded clinical parity, discovery, and intelligence tools via tools/call', async () => {
    const transport: ClinicalTransport = {
      ...createStubTransport(),
      listClerkingComplaints: vi.fn(async () => []),
      listDosingMedications: vi.fn(async () => []),
      listInvestigations: vi.fn(async () => []),
      listGuidelineCatalog: vi.fn(async () => []),
      evaluateBloodCompatibility: vi.fn(async () => ({
        verdict: 'COMPATIBLE' as const,
        emergencyReleasable: false,
        crossmatchRequired: true,
        alerts: [],
        citations: [],
      })),
      evaluateInvestigation: vi.fn(async () => ({
        investigationKey: 'FBC',
        title: 'Full Blood Count',
        results: [],
        alerts: [],
        citations: [],
      })),
      getImmunisationSchedule: vi.fn(async () => ({
        entries: [],
        citations: [],
      })),
      evaluateEarlyWarning: vi.fn(async () => ({
        scale: 'PEWS' as const,
        score: 2,
        componentBreakdown: { respiratoryRate: 1 },
        riskTier: 'LOW_MEDIUM' as const,
        escalationGuidance: 'Repeat observations.',
        alerts: [],
        contentVersion: '2026.12',
        citations: [],
      })),
      evaluateLabourCareGuide: vi.fn(async () => ({
        alerts: [],
        formattedLabels: [],
        urgentFlags: [],
        dilationStallDetected: false,
        summary: {},
        contentVersion: '2026.12',
        citations: [],
      })),
      checkPrescribingSafety: vi.fn(async () => ({
        safeToProceed: true,
        alerts: [],
        appliedFacilityOverrides: [],
        contentVersion: '2026.12',
        citations: [],
      })),
      validateTerminologyCode: vi.fn(async () => ({
        system: 'snomed' as const,
        code: '386661006',
        normalizedCode: '386661006',
        licensedForExport: true,
        validSyntax: true,
        inActiveBundle: true,
        snomedAttributionRequired: true,
        contentVersion: '2026.12',
      })),
      normalizeClinicalTerm: vi.fn(async () => ({
        query: 'PCM',
        candidates: [],
        confidence: 0.9,
        requiresHumanReview: false,
        contentVersion: '2026.12',
      })),
      generateCaregiverReturnSheet: vi.fn(async () => ({
        playbookSlug: 'paediatric-pneumonia',
        conditionTitle: 'Paediatric Pneumonia',
        ageGroup: 'CHILD' as const,
        requestedLanguage: 'en' as const,
        resolvedLanguage: 'en' as const,
        translationStatus: 'CLINICALLY_REVIEWED_SOURCE' as const,
        sections: [],
        followUpSummary: 'Return in 2 days.',
        immunisationCheckRequired: false,
        html: '<article></article>',
        markdown: '# Return Sheet',
        sourceCitations: [],
        contentVersion: '2026.12',
        governanceDisclaimer: 'Clinician review required.',
      })),
    };
    const server = createClinicalKnowledgeMcpServer({ transport });

    const listReply = await server.handleJsonRpc({
      jsonrpc: '2.0',
      id: 30,
      method: 'tools/list',
      params: {},
    });
    const toolNames = ((listReply?.result as { tools: Array<{ name: string }> }).tools).map((t) => t.name);
    expect(toolNames).toHaveLength(21);

    const calls: Array<{ name: string; args: Record<string, unknown> }> = [
      {
        name: ClinicalMcpToolName.EVALUATE_BLOOD_COMPATIBILITY,
        args: { component: 'RED_CELLS', donorGroup: 'O_NEGATIVE', recipientGroup: 'A_POSITIVE' },
      },
      {
        name: ClinicalMcpToolName.EVALUATE_INVESTIGATION,
        args: { investigationKey: 'FBC', values: { hb: 11 }, patient: { ageDays: 365 } },
      },
      { name: ClinicalMcpToolName.GET_IMMUNISATION_SCHEDULE, args: {} },
      { name: ClinicalMcpToolName.EVALUATE_EARLY_WARNING, args: { scale: 'PEWS', vitals: { respiratoryRate: 28 } } },
      { name: ClinicalMcpToolName.EVALUATE_LABOUR_CARE_GUIDE, args: { observations: [] } },
      { name: ClinicalMcpToolName.LIST_CALCULATORS, args: {} },
      { name: ClinicalMcpToolName.LIST_CLERKING_COMPLAINTS, args: {} },
      { name: ClinicalMcpToolName.LIST_DOSING_MEDICATIONS, args: {} },
      { name: ClinicalMcpToolName.LIST_INVESTIGATIONS, args: {} },
      { name: ClinicalMcpToolName.LIST_GUIDELINE_CATALOG, args: {} },
      { name: ClinicalMcpToolName.CHECK_PRESCRIBING_SAFETY, args: { orders: [], patient: {} } },
      {
        name: ClinicalMcpToolName.VALIDATE_TERMINOLOGY_CODE,
        args: { system: 'awareCategory', code: 'ACCESS' },
      },
      { name: ClinicalMcpToolName.NORMALIZE_CLINICAL_TERM, args: { term: 'PCM' } },
      {
        name: ClinicalMcpToolName.GENERATE_CAREGIVER_RETURN_SHEET,
        args: { conditionKey: 'paediatric-pneumonia', language: 'en' },
      },
    ];

    for (const [idx, call] of calls.entries()) {
      const reply = await server.handleJsonRpc({
        jsonrpc: '2.0',
        id: 100 + idx,
        method: 'tools/call',
        params: { name: call.name, arguments: call.args },
      });
      expect(reply?.error).toBeUndefined();
      expect((reply?.result as { isError?: boolean }).isError).not.toBe(true);
    }
    expect(transport.generateCaregiverReturnSheet).toHaveBeenCalledWith({
      conditionKey: 'paediatric-pneumonia',
      language: 'en',
    });

    const missingKeyReply = await server.handleJsonRpc({
      jsonrpc: '2.0',
      id: 200,
      method: 'tools/call',
      params: { name: ClinicalMcpToolName.GENERATE_CAREGIVER_RETURN_SHEET, arguments: {} },
    });
    expect((missingKeyReply?.result as { isError?: boolean }).isError).toBe(true);
  });

  it('reports clientInfo via onClientInfo during initialize', async () => {
    const onClientInfo = vi.fn();
    const server = createClinicalKnowledgeMcpServer({
      transport: createStubTransport(),
      onClientInfo,
    });
    await server.handleJsonRpc({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: '2025-06-18',
        clientInfo: { name: 'claude-desktop', version: '1.2.3' },
      },
    });
    expect(onClientInfo).toHaveBeenCalledWith({ name: 'claude-desktop', version: '1.2.3' });
  });
});
