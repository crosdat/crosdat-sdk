import { CROSDAT_EMBED_CHANNEL, FrameToHostMessageKind, consumeBootstrapFragment } from '@crosdat/embed';
import { EmbedModuleKind, createCrosdatClient, type ClinicalTransport } from '@crosdat/sdk';
import { act, cleanup, render, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  useClerkingSession,
  useClinicalCalculator,
  useClinicalEvidenceAsk,
  useDosePrescriber,
  useGrowthChart,
  useNeonatalTpn,
} from '../headless/index.js';
import {
  BloodCompatibilityEmbed,
  ClerkingEmbed,
  ClinicalCalculatorsEmbed,
  ClinicalEvidenceAskEmbed,
  ClinicalGuideEmbed,
  CrosdatClinicalProvider,
  DosePrescriberEmbed,
  EarlyWarningEmbed,
  ImagingReportEmbed,
  LabResultCheckEmbed,
  LabourCareGuideEmbed,
  ScanViewerEmbed,
  VaccineScheduleEmbed,
  GrowthChartEmbed,
  NeonatalTpnEmbed,
} from '../index.js';

afterEach(() => {
  cleanup();
});

function createMockTransport(): ClinicalTransport {
  return {
    createEmbedSession: vi.fn(),
    evaluateDifferentials: vi.fn(async () => ({
      triagePriority: 'PRIORITY' as const,
      redFlags: [],
      differentials: [],
      recommendedInvestigations: [],
      appliedFacilityOverrides: [],
      citations: [],
    })),
    evaluateDose: vi.fn(async (input) => ({
      medicationKey: input.medicationKey,
      medicationName: 'Amoxicillin',
      route: 'ORAL',
      dosePerKg: 40,
      doseBasis: 'mg/kg/dose',
      calculatedSingleDose: 400,
      doseUnit: 'mg',
      cappedAtMaxSingleDose: false,
      frequencyLabel: 'Every 12 hours',
      codes: [],
      alerts: [],
      appliedFacilityOverrides: input.facilityOverrides
        ? [
            {
              kind: 'FORMULARY' as const,
              targetKey: input.medicationKey,
              summary: 'Stocked suspension selected',
            },
          ]
        : [],
      citations: [],
    })),
    evaluateNeonatalTpn: vi.fn(async () => ({
      engineVersion: '1.0.0',
      parenteralVolumeMlPerDay: 180,
      aqueousRateMlPerHour: 6.8,
      lipidRateMlPerHour: 0.7,
      estimatedOsmolarityMosmPerL: 780,
      deliveredKcalPerKgDay: 92,
      deliveredGirMgKgMin: 6.5,
      compoundingLines: [],
      warnings: [],
      citations: [],
    })),
    evaluateGrowth: vi.fn(async () => ({
      standardUsed: 'FENTON_PRETERM' as const,
      indicators: [],
      alerts: [],
      citations: [],
    })),
    listCalculators: vi.fn(async () => []),
    evaluateCalculator: vi.fn(async (input) => ({
      calculatorSlug: input.calculatorSlug,
      title: 'Apgar Score',
      score: 9,
      interpretation: 'Reassuring newborn transition',
      alerts: [],
      citations: [],
    })),
    searchGuidelines: vi.fn(async () => ({ hits: [] })),
    askClinicalEvidence: vi.fn(async (input) => ({
      status: 'ANSWERED' as const,
      answerMarkdown: `Cited answer for ${input.question} [1].`,
      citations: [
        {
          footnoteIndex: 1,
          passageId: 'who-pb-sepsis-1',
          sourceId: 'who-pb',
          title: 'WHO Pocket Book',
          excerpt: 'Administer IV ampicillin and gentamicin promptly.',
        },
      ],
      deterministicToolResults: [],
      contentVersion: '2026.11.0',
      modelId: 'crosdat-evidence-v1',
      topEvidenceScore: 0.92,
      latencyMs: 140,
    })),
  };
}

describe('@crosdat/react components and headless clinical hooks', () => {
  it('mounts all twelve <*Embed /> components inside CrosdatClinicalProvider', () => {
    const transport = createMockTransport();
    const client = createCrosdatClient({ transport });

    const { container } = render(
      <CrosdatClinicalProvider
        client={client}
        embedBaseUrl="https://embed.crosdat.com"
        sessionToken="tok_react_1"
        appearance={{ theme: 'neutral-clinical', hideBranding: true }}
      >
        <ClerkingEmbed />
        <GrowthChartEmbed />
        <ClinicalCalculatorsEmbed calculatorSlug="apgar" />
        <DosePrescriberEmbed medicationKey="amoxicillin" />
        <NeonatalTpnEmbed />
        <ClinicalGuideEmbed playbookSlug="severe-malaria" />
        <ClinicalEvidenceAskEmbed
          contextSlug="severe-malaria"
          ai={{ mode: 'crosdat-cloud', voiceEnabled: true }}
        />
        <LabourCareGuideEmbed />
        <ImagingReportEmbed templateId="CHEST_XRAY" />
        <LabResultCheckEmbed />
        <VaccineScheduleEmbed />
        <EarlyWarningEmbed />
      </CrosdatClinicalProvider>,
    );

    const iframes = container.querySelectorAll('iframe');
    expect(iframes).toHaveLength(12);
    expect(iframes[0]?.src).toContain('/embed/clerking#crosdat=');
    expect(iframes[1]?.src).toContain('/embed/growth-chart#crosdat=');
    expect(iframes[2]?.src).toContain('/embed/clinical-calculators#crosdat=');
    expect(iframes[3]?.src).toContain('/embed/dose-prescriber#crosdat=');
    expect(iframes[4]?.src).toContain('/embed/neonatal-tpn#crosdat=');
    expect(iframes[5]?.src).toContain('/embed/clinical-guide#crosdat=');
    expect(iframes[6]?.src).toContain('/embed/evidence-ask#crosdat=');
    expect(iframes[7]?.src).toContain('/embed/labour-care-guide#crosdat=');
    expect(iframes[8]?.src).toContain('/embed/imaging-report#crosdat=');
    expect(iframes[9]?.src).toContain('/embed/lab-result-check#crosdat=');
    expect(iframes[10]?.src).toContain('/embed/vaccine-schedule#crosdat=');
    expect(iframes[11]?.src).toContain('/embed/early-warning#crosdat=');

    const evidenceHash = iframes[6]!.src.slice(iframes[6]!.src.indexOf('#crosdat='));
    window.history.replaceState(null, '', `/embed/evidence-ask${evidenceHash}`);
    const decodedEvidence = consumeBootstrapFragment(window);
    expect(decodedEvidence?.targetSlug).toBe('severe-malaria');
    expect(decodedEvidence?.ai).toEqual({ mode: 'crosdat-cloud', voiceEnabled: true });
  });

  it('forwards onFeedback and appearance.hideFeedback to mounted embed frames', () => {
    const transport = createMockTransport();
    const client = createCrosdatClient({ transport });
    const onFeedback = vi.fn();

    const { container } = render(
      <CrosdatClinicalProvider
        client={client}
        embedBaseUrl="https://embed.crosdat.com"
        sessionToken="tok_react_fb"
        appearance={{ theme: 'neutral-clinical', hideFeedback: true }}
      >
        <DosePrescriberEmbed medicationKey="amoxicillin" onFeedback={onFeedback} />
      </CrosdatClinicalProvider>,
    );

    const iframe = container.querySelector('iframe');
    expect(iframe).not.toBeNull();
    const hashPart = iframe!.src.slice(iframe!.src.indexOf('#crosdat='));
    window.history.replaceState(null, '', `/embed/dose-prescriber${hashPart}`);
    const decoded = consumeBootstrapFragment(window);
    expect(decoded?.appearance?.hideFeedback).toBe(true);

    const feedbackEvent = {
      module: EmbedModuleKind.DOSE_PRESCRIBER,
      category: 'CLINICAL_ACCURACY',
      reasonCode: 'DOSE_CAP',
      surfaceKey: 'dose-prescriber',
      targetKey: 'amoxicillin',
      ticketRef: 'FBK-REACT-1',
    };
    window.dispatchEvent(
      new MessageEvent('message', {
        origin: 'https://embed.crosdat.com',
        data: {
          channel: CROSDAT_EMBED_CHANNEL,
          channelNonce: decoded!.channelNonce,
          kind: FrameToHostMessageKind.FEEDBACK,
          event: feedbackEvent,
        },
      }),
    );

    expect(onFeedback).toHaveBeenCalledWith(feedbackEvent);
  });

  it('passes growthSeries and growthOptions into GrowthChartEmbed and pushes updates without remounting', () => {
    const transport = createMockTransport();
    const client = createCrosdatClient({ transport });

    const patientContext = {
      ageDays: 910,
      sex: 'FEMALE' as const,
      weightKg: 13.4,
      heightCm: 92,
      muacCm: 15.3,
      motherHeightCm: 164,
      fatherHeightCm: 178,
      growthSeries: [
        {
          ageDays: 365,
          weightKg: 8.9,
          heightCm: 74,
          recordedAt: '2025-05-20T09:30:00Z',
          label: '12m visit',
        },
        {
          ageDays: 910,
          weightKg: 13.4,
          heightCm: 92,
          muacCm: 15.3,
          recordedAt: '2026-11-16T14:20:00Z',
          label: '30m visit',
        },
      ],
    };

    const { container, rerender } = render(
      <CrosdatClinicalProvider
        client={client}
        embedBaseUrl="https://embed.crosdat.com"
        sessionToken="tok_growth_opts"
      >
        <GrowthChartEmbed
          patientContext={patientContext}
          growthOptions={{ allowExports: true, curveScale: 'centile' }}
        />
      </CrosdatClinicalProvider>,
    );

    const iframe = container.querySelector('iframe');
    expect(iframe).not.toBeNull();
    const hashPart = iframe!.src.slice(iframe!.src.indexOf('#crosdat='));
    window.history.replaceState(null, '', `/embed/growth-chart${hashPart}`);
    const decoded = consumeBootstrapFragment(window);
    expect(decoded?.patientContext?.growthSeries).toHaveLength(2);
    expect(decoded?.growthOptions).toEqual({ allowExports: true, curveScale: 'centile' });

    const postSpy = vi.spyOn(iframe!.contentWindow!, 'postMessage');
    window.dispatchEvent(
      new MessageEvent('message', {
        origin: 'https://embed.crosdat.com',
        data: {
          channel: CROSDAT_EMBED_CHANNEL,
          channelNonce: decoded!.channelNonce,
          kind: FrameToHostMessageKind.READY,
          module: EmbedModuleKind.GROWTH_CHART,
          heightPx: 540,
        },
      }),
    );

    rerender(
      <CrosdatClinicalProvider
        client={client}
        embedBaseUrl="https://embed.crosdat.com"
        sessionToken="tok_growth_opts"
      >
        <GrowthChartEmbed
          patientContext={patientContext}
          growthOptions={{ allowExports: true, curveScale: 'sd', caregiverMode: true }}
        />
      </CrosdatClinicalProvider>,
    );

    expect(container.querySelector('iframe')).toBe(iframe);
    expect(postSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        channel: CROSDAT_EMBED_CHANNEL,
        channelNonce: decoded!.channelNonce,
        kind: 'UPDATE_GROWTH_OPTIONS',
        growthOptions: { allowExports: true, curveScale: 'sd', caregiverMode: true },
      }),
      'https://embed.crosdat.com',
    );
  });

  it('executes all headless hooks and inherits provider facilityOverrides automatically', async () => {
    const transport = createMockTransport();
    const client = createCrosdatClient({ transport });

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <CrosdatClinicalProvider
        client={client}
        embedBaseUrl="https://embed.crosdat.com"
        sessionToken="tok_headless"
        facilityOverrides={{
          facilityId: 'fac_1',
          formulary: { amoxicillin: { inStock: true } },
        }}
      >
        {children}
      </CrosdatClinicalProvider>
    );

    const doseHook = renderHook(() => useDosePrescriber(), { wrapper });
    await act(async () => {
      await doseHook.result.current.evaluate({
        patient: { ageDays: 730, sex: 'FEMALE', weightKg: 10 },
        medicationKey: 'amoxicillin',
      });
    });
    expect(doseHook.result.current.data?.calculatedSingleDose).toBe(400);
    expect(doseHook.result.current.data?.appliedFacilityOverrides).toHaveLength(1);

    const clerkingHook = renderHook(() => useClerkingSession(), { wrapper });
    await act(async () => {
      await clerkingHook.result.current.evaluate({
        patient: { ageDays: 400, sex: 'MALE' },
        complaintSlugs: ['paediatric-fever'],
        presentKeys: ['FEVER'],
      });
    });
    expect(clerkingHook.result.current.data?.triagePriority).toBe('PRIORITY');

    const growthHook = renderHook(() => useGrowthChart(), { wrapper });
    await act(async () => {
      await growthHook.result.current.evaluate({
        sex: 'FEMALE',
        gestationalAgeDays: 210,
        measurements: [{ ageDays: 7, weightKg: 1.3 }],
      });
    });
    expect(growthHook.result.current.data?.standardUsed).toBe('FENTON_PRETERM');

    const calcHook = renderHook(() => useClinicalCalculator(), { wrapper });
    await act(async () => {
      await calcHook.result.current.evaluate({
        calculatorSlug: 'apgar',
        inputs: { appearance: 2, pulse: 2, grimace: 1, activity: 2, respiration: 2 },
      });
    });
    expect(calcHook.result.current.data?.score).toBe(9);

    const tpnHook = renderHook(() => useNeonatalTpn(), { wrapper });
    await act(async () => {
      await tpnHook.result.current.evaluate({
        patient: { ageDays: 4, sex: 'MALE', weightKg: 1.5 },
        accessRoute: 'CENTRAL',
        totalFluidMlPerKgDay: 120,
        aminoAcidsGPerKgDay: 3.0,
        lipidsGPerKgDay: 2.5,
        targetGirMgKgMin: 6.5,
      });
    });
    expect(tpnHook.result.current.data?.estimatedOsmolarityMosmPerL).toBe(780);

    const evidenceHook = renderHook(() => useClinicalEvidenceAsk(), { wrapper });
    await act(async () => {
      await evidenceHook.result.current.evaluate({
        question: 'First-line antibiotics for neonatal sepsis?',
        patient: { ageDays: 3, sex: 'MALE', weightKg: 3.1 },
      });
    });
    expect(evidenceHook.result.current.data?.status).toBe('ANSWERED');
    expect(evidenceHook.result.current.data?.citations).toHaveLength(1);
    expect(transport.askClinicalEvidence).toHaveBeenCalledWith({
      question: 'First-line antibiotics for neonatal sepsis?',
      patient: { ageDays: 3, sex: 'MALE', weightKg: 3.1 },
      facilityOverrides: {
        facilityId: 'fac_1',
        formulary: { amoxicillin: { inStock: true } },
      },
    });
  });

  it('renders BloodCompatibilityEmbed and ScanViewerEmbed with module paths and slugs', () => {
    const transport = createMockTransport();
    const client = createCrosdatClient({ transport });

    const { container } = render(
      <CrosdatClinicalProvider
        client={client}
        embedBaseUrl="https://embed.crosdat.com"
        sessionToken="tok_remaining_embeds"
      >
        <BloodCompatibilityEmbed component="RED_CELLS" />
        <ScanViewerEmbed modality="CT" />
      </CrosdatClinicalProvider>,
    );

    const iframes = container.querySelectorAll('iframe');
    expect(iframes).toHaveLength(2);
    expect(iframes[0]!.src).toContain('https://embed.crosdat.com/embed/blood-compatibility#crosdat=');
    expect(iframes[1]!.src).toContain('https://embed.crosdat.com/embed/scan-viewer#crosdat=');
  });

  it('renders CaregiverReturnSheetEmbed and executes all expanded headless hooks', async () => {
    const {
      CaregiverReturnSheetEmbed,
    } = await import('../index.js');
    const {
      useBloodCompatibility,
      useCaregiverReturnSheet,
      useClinicalCatalog,
      useEarlyWarning,
      useGuidelineSearch,
      useImmunisationSchedule,
      useInvestigationCheck,
      useLabourCareGuide,
      usePrescribingSafetyCheck,
      useTerminologyNormalize,
      useTerminologyValidation,
    } = await import('../headless/index.js');

    const transport: ClinicalTransport = {
      ...createMockTransport(),
      evaluateInvestigation: vi.fn(async () => ({
        investigationKey: 'FBC',
        name: 'FBC',
        values: [],
        isCritical: false,
        alerts: [],
        citations: [],
      })),
      evaluateBloodCompatibility: vi.fn(async () => ({
        component: 'RED_CELLS' as const,
        donorGroup: 'O_NEGATIVE' as const,
        verdict: 'COMPATIBLE' as const,
        isEmergencyReleasable: true,
        needsCrossmatch: false,
        alerts: [],
        citations: [],
      })),
      getImmunisationSchedule: vi.fn(async () => ({ entries: [], citations: [] })),
      evaluateEarlyWarning: vi.fn(async () => ({
        scale: 'PEWS' as const,
        score: 2,
        componentBreakdown: {},
        riskTier: 'LOW' as const,
        escalationGuidance: 'Routine monitoring',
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
      listCalculators: vi.fn(async () => [{ slug: 'pews', displayName: 'PEWS', category: 'scoring', version: '1' }]),
      listClerkingComplaints: vi.fn(async () => []),
      listDosingMedications: vi.fn(async () => [{ key: 'amoxicillin', name: 'Amoxicillin', defaultRoutes: ['PO'] }]),
      listInvestigations: vi.fn(async () => [{ key: 'FBC', title: 'Full Blood Count', fields: [] }]),
      listGuidelineCatalog: vi.fn(async () => [{ slug: 'paediatric-pneumonia', title: 'Paediatric Pneumonia' }]),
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
    const client = createCrosdatClient({ transport });
    const providerOverrides = { facilityId: 'fac-provider-1', formulary: [] };
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <CrosdatClinicalProvider
        client={client}
        embedBaseUrl="https://embed.crosdat.com"
        sessionToken="tok_all_hooks"
        facilityOverrides={providerOverrides}
      >
        {children}
      </CrosdatClinicalProvider>
    );

    const { container } = render(<CaregiverReturnSheetEmbed playbookSlug="paediatric-pneumonia" />, {
      wrapper,
    });
    expect(container.querySelector('iframe')?.src).toContain('/caregiver-return-sheet#crosdat=');

    const inv = renderHook(() => useInvestigationCheck(), { wrapper });
    await act(async () => {
      await inv.result.current.evaluate({ investigationKey: 'FBC', values: { hb: 11 }, patient: {} });
    });
    expect(inv.result.current.data?.investigationKey).toBe('FBC');

    const blood = renderHook(() => useBloodCompatibility(), { wrapper });
    await act(async () => {
      await blood.result.current.evaluate({
        component: 'RED_CELLS',
        donorGroup: 'O_NEGATIVE',
        recipientGroup: 'A_POSITIVE',
      });
    });
    expect(blood.result.current.data?.verdict).toBe('COMPATIBLE');

    const imm = renderHook(() => useImmunisationSchedule(), { wrapper });
    await act(async () => {
      await imm.result.current.evaluate();
    });
    expect(imm.result.current.data?.entries).toEqual([]);

    const gs = renderHook(() => useGuidelineSearch(), { wrapper });
    await act(async () => {
      await gs.result.current.evaluate({ query: 'pneumonia' });
    });
    expect(gs.result.current.data?.hits).toEqual([]);

    const ews = renderHook(() => useEarlyWarning(), { wrapper });
    await act(async () => {
      await ews.result.current.evaluate({ scale: 'PEWS', vitals: { respiratoryRate: 28 } });
    });
    expect(ews.result.current.data?.scale).toBe('PEWS');

    const lcg = renderHook(() => useLabourCareGuide(), { wrapper });
    await act(async () => {
      await lcg.result.current.evaluate({ observations: [] });
    });
    expect(lcg.result.current.data?.dilationStallDetected).toBe(false);

    for (const kind of ['calculators', 'complaints', 'medications', 'investigations', 'guidelines'] as const) {
      const cat = renderHook(() => useClinicalCatalog(kind), { wrapper });
      await act(async () => {
        await cat.result.current.evaluate();
      });
      expect(Array.isArray(cat.result.current.data)).toBe(true);
    }

    const rx = renderHook(() => usePrescribingSafetyCheck(), { wrapper });
    await act(async () => {
      await rx.result.current.evaluate({ orders: [], patient: {} });
    });
    expect(rx.result.current.data?.safeToProceed).toBe(true);
    expect(transport.checkPrescribingSafety).toHaveBeenCalledWith(
      expect.objectContaining({ facilityOverrides: providerOverrides }),
    );

    const val = renderHook(() => useTerminologyValidation(), { wrapper });
    await act(async () => {
      await val.result.current.evaluate({ system: 'snomed', code: '386661006' });
    });
    expect(val.result.current.data?.validSyntax).toBe(true);

    const norm = renderHook(() => useTerminologyNormalize(), { wrapper });
    await act(async () => {
      await norm.result.current.evaluate({ term: 'PCM' });
    });
    expect(norm.result.current.data?.confidence).toBe(0.9);

    const sheet = renderHook(() => useCaregiverReturnSheet(), { wrapper });
    await act(async () => {
      await sheet.result.current.evaluate({ playbookSlug: 'paediatric-pneumonia' });
    });
    expect(sheet.result.current.data?.resolvedLanguage).toBe('en');
  });

  it('forwards opt-in allowMicrophone prop onto the ClerkingEmbed iframe', () => {
    const client = createCrosdatClient({ transport: {} as never });
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <CrosdatClinicalProvider
        client={client}
        embedBaseUrl="https://embed.crosdat.com"
        sessionToken="tok_mic_react"
      >
        {children}
      </CrosdatClinicalProvider>
    );

    const { container, rerender } = render(<ClerkingEmbed />, { wrapper });
    expect(container.querySelector('iframe')?.getAttribute('allow')).toBeNull();

    rerender(<ClerkingEmbed allowMicrophone />);
    expect(container.querySelector('iframe')?.getAttribute('allow')).toBe('microphone');
  });
});
