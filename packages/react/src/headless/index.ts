import type {
  AskClinicalEvidenceInput,
  AskClinicalEvidenceResult,
  BloodCompatibilityEvaluationInput,
  BloodCompatibilityEvaluationResult,
  CalculatorEvaluationInput,
  CalculatorEvaluationResult,
  CalculatorSummary,
  CaregiverReturnSheetInput,
  CaregiverReturnSheetResult,
  ClerkingComplaintSummary,
  DifferentialEvaluationResult,
  DoseEvaluationInput,
  DoseEvaluationResult,
  DosingMedicationSummary,
  EarlyWarningEvaluationInput,
  EarlyWarningEvaluationResult,
  EvaluateDifferentialsInput,
  GrowthEvaluationInput,
  GrowthEvaluationResult,
  GuidelineCatalogEntry,
  GuidelineSearchInput,
  GuidelineSearchResult,
  ImmunisationSchedule,
  InvestigationEvaluationInput,
  InvestigationEvaluationResult,
  InvestigationSummary,
  LabourCareGuideEvaluationInput,
  LabourCareGuideEvaluationResult,
  NeonatalTpnEvaluationInput,
  NeonatalTpnEvaluationResult,
  PrescribingSafetyCheckInput,
  PrescribingSafetyCheckResult,
  TerminologyNormalizeInput,
  TerminologyNormalizeResult,
  TerminologyValidateCodeInput,
  TerminologyValidateCodeResult,
} from '@crosdat/sdk';
import { useCallback, useState } from 'react';
import { useCrosdatClinical } from '../provider.js';

/**
 * Standard async state envelope returned by every headless clinical hook.
 */
export interface HeadlessAsyncState<TResult> {
  /** Latest successful evaluation result, or `null` before first run. */
  data: TResult | null;
  /** True while an evaluation request is in flight. */
  isLoading: boolean;
  /** Latest error thrown by the transport, or `null` when clean. */
  error: Error | null;
  /** Resets `data` and `error` back to `null`. */
  reset(): void;
}

/**
 * Supported catalog resource kinds loaded by {@link useClinicalCatalog}.
 */
export type ClinicalCatalogKind =
  | 'calculators'
  | 'complaints'
  | 'medications'
  | 'investigations'
  | 'guidelines';

/**
 * Discriminated result shape mapped by {@link ClinicalCatalogKind}.
 */
export interface ClinicalCatalogDataMap {
  calculators: CalculatorSummary[];
  complaints: ClerkingComplaintSummary[];
  medications: DosingMedicationSummary[];
  investigations: InvestigationSummary[];
  guidelines: GuidelineCatalogEntry[];
}

function useAsyncAction<TInput, TResult>(
  runner: (input: TInput) => Promise<TResult>,
): HeadlessAsyncState<TResult> & { evaluate: (input: TInput) => Promise<TResult> } {
  const [data, setData] = useState<TResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const evaluate = useCallback(
    async (input: TInput): Promise<TResult> => {
      setIsLoading(true);
      setError(null);
      try {
        const res = await runner(input);
        setData(res);
        return res;
      } catch (err) {
        const normalized = err instanceof Error ? err : new Error(String(err));
        setError(normalized);
        throw normalized;
      } finally {
        setIsLoading(false);
      }
    },
    [runner],
  );

  const reset = useCallback(() => {
    setData(null);
    setError(null);
  }, []);

  return { data, isLoading, error, evaluate, reset };
}

/**
 * Zero-DOM headless hook for driving custom clerking & differential UIs with
 * thin-slice crosdat evaluations.
 *
 * @returns Reactive state (`data`, `isLoading`, `error`) and `evaluate(input)`.
 */
export function useClerkingSession() {
  const { client, facilityOverrides } = useCrosdatClinical();
  const runner = useCallback(
    (input: EvaluateDifferentialsInput): Promise<DifferentialEvaluationResult> =>
      client.evaluateDifferentials({
        ...input,
        facilityOverrides: input.facilityOverrides ?? facilityOverrides,
      }),
    [client, facilityOverrides],
  );
  return useAsyncAction(runner);
}

/**
 * Zero-DOM headless hook for building custom paediatric/neonatal prescribing UIs
 * backed by crosdat's weight-based dose & continuous infusion engine.
 *
 * @returns Reactive state (`data`, `isLoading`, `error`) and `evaluate(input)`.
 */
export function useDosePrescriber() {
  const { client, facilityOverrides } = useCrosdatClinical();
  const runner = useCallback(
    (input: DoseEvaluationInput): Promise<DoseEvaluationResult> =>
      client.evaluateDose({
        ...input,
        facilityOverrides: input.facilityOverrides ?? facilityOverrides,
      }),
    [client, facilityOverrides],
  );
  return useAsyncAction(runner);
}

/**
 * Zero-DOM headless hook for computing WHO and Fenton anthropometric z-scores
 * inside custom charting or EHR vitals forms.
 *
 * @returns Reactive state (`data`, `isLoading`, `error`) and `evaluate(input)`.
 */
export function useGrowthChart() {
  const { client } = useCrosdatClinical();
  const runner = useCallback(
    (input: GrowthEvaluationInput): Promise<GrowthEvaluationResult> => client.evaluateGrowth(input),
    [client],
  );
  return useAsyncAction(runner);
}

/**
 * Zero-DOM headless hook for running bedside clinical calculators from custom form controls.
 *
 * @returns Reactive state (`data`, `isLoading`, `error`) and `evaluate(input)`.
 */
export function useClinicalCalculator() {
  const { client } = useCrosdatClinical();
  const runner = useCallback(
    (input: CalculatorEvaluationInput): Promise<CalculatorEvaluationResult> =>
      client.evaluateCalculator(input),
    [client],
  );
  return useAsyncAction(runner);
}

/**
 * Zero-DOM headless hook for neonatal Total Parenteral Nutrition (TPN) bag
 * calculations and osmolarity / precipitation warnings.
 *
 * @returns Reactive state (`data`, `isLoading`, `error`) and `evaluate(input)`.
 */
export function useNeonatalTpn() {
  const { client } = useCrosdatClinical();
  const runner = useCallback(
    (input: NeonatalTpnEvaluationInput): Promise<NeonatalTpnEvaluationResult> =>
      client.evaluateNeonatalTpn(input),
    [client],
  );
  return useAsyncAction(runner);
}

/**
 * Zero-DOM headless hook for asking citation-locked questions against the
 * curated clinical reference evidence bundle (`POST /evidence/ask`).
 *
 * @returns Reactive state (`data`, `isLoading`, `error`) and `evaluate(input)`.
 */
export function useClinicalEvidenceAsk() {
  const { client, facilityOverrides } = useCrosdatClinical();
  const runner = useCallback(
    (input: AskClinicalEvidenceInput): Promise<AskClinicalEvidenceResult> =>
      client.askClinicalEvidence({
        ...input,
        facilityOverrides: input.facilityOverrides ?? facilityOverrides,
      }),
    [client, facilityOverrides],
  );
  return useAsyncAction(runner);
}

/**
 * Zero-DOM headless hook for grading laboratory investigation results by age, sex, and pregnancy.
 *
 * @returns Reactive state (`data`, `isLoading`, `error`) and `evaluate(input)`.
 */
export function useInvestigationCheck() {
  const { client } = useCrosdatClinical();
  const runner = useCallback(
    (input: InvestigationEvaluationInput): Promise<InvestigationEvaluationResult> =>
      client.evaluateInvestigation(input),
    [client],
  );
  return useAsyncAction(runner);
}

/**
 * Zero-DOM headless hook for evaluating ABO/RhD blood component compatibility.
 *
 * @returns Reactive state (`data`, `isLoading`, `error`) and `evaluate(input)`.
 */
export function useBloodCompatibility() {
  const { client } = useCrosdatClinical();
  const runner = useCallback(
    (input: BloodCompatibilityEvaluationInput): Promise<BloodCompatibilityEvaluationResult> =>
      client.evaluateBloodCompatibility(input),
    [client],
  );
  return useAsyncAction(runner);
}

/**
 * Zero-DOM headless hook for loading the routine vaccine schedule.
 *
 * @returns Reactive state (`data`, `isLoading`, `error`) and `evaluate()`.
 */
export function useImmunisationSchedule() {
  const { client } = useCrosdatClinical();
  const runner = useCallback(
    (_input?: void): Promise<ImmunisationSchedule> => client.getImmunisationSchedule(),
    [client],
  );
  return useAsyncAction(runner);
}

/**
 * Zero-DOM headless hook for searching curated clinical guidelines within fair-use excerpt limits.
 *
 * @returns Reactive state (`data`, `isLoading`, `error`) and `evaluate(input)`.
 */
export function useGuidelineSearch() {
  const { client } = useCrosdatClinical();
  const runner = useCallback(
    (input: GuidelineSearchInput): Promise<GuidelineSearchResult> => client.searchGuidelines(input),
    [client],
  );
  return useAsyncAction(runner);
}

/**
 * Zero-DOM headless hook for evaluating PEWS, NEWS2, or MEOWS early-warning scores.
 *
 * @returns Reactive state (`data`, `isLoading`, `error`) and `evaluate(input)`.
 */
export function useEarlyWarning() {
  const { client } = useCrosdatClinical();
  const runner = useCallback(
    (input: EarlyWarningEvaluationInput): Promise<EarlyWarningEvaluationResult> =>
      client.evaluateEarlyWarning(input),
    [client],
  );
  return useAsyncAction(runner);
}

/**
 * Zero-DOM headless hook for evaluating WHO Labour Care Guide alerts and PPH risk.
 *
 * @returns Reactive state (`data`, `isLoading`, `error`) and `evaluate(input)`.
 */
export function useLabourCareGuide() {
  const { client } = useCrosdatClinical();
  const runner = useCallback(
    (input: LabourCareGuideEvaluationInput): Promise<LabourCareGuideEvaluationResult> =>
      client.evaluateLabourCareGuide(input),
    [client],
  );
  return useAsyncAction(runner);
}

/**
 * Zero-DOM headless hook for fetching read-only reference clinical catalogs
 * (`calculators`, `complaints`, `medications`, `investigations`, or `guidelines`).
 *
 * @param kind - Target catalog identifier.
 * @returns Reactive state (`data`, `isLoading`, `error`) and `evaluate()` loader.
 */
export function useClinicalCatalog<K extends ClinicalCatalogKind>(kind: K) {
  const { client } = useCrosdatClinical();
  const runner = useCallback(async (): Promise<ClinicalCatalogDataMap[K]> => {
    switch (kind) {
      case 'calculators':
        return (await client.listCalculators()) as ClinicalCatalogDataMap[K];
      case 'complaints':
        return (await client.listClerkingComplaints()) as ClinicalCatalogDataMap[K];
      case 'medications':
        return (await client.listDosingMedications()) as ClinicalCatalogDataMap[K];
      case 'investigations':
        return (await client.listInvestigations()) as ClinicalCatalogDataMap[K];
      case 'guidelines':
        return (await client.listGuidelineCatalog()) as ClinicalCatalogDataMap[K];
    }
  }, [client, kind]);
  return useAsyncAction<void, ClinicalCatalogDataMap[K]>(runner);
}

/**
 * Zero-DOM headless hook for checking proposed medication orders against
 * prescribing safety guardrails (`POST /v1/prescribing/check-safety`).
 *
 * @returns Reactive state (`data`, `isLoading`, `error`) and `evaluate(input)`.
 */
export function usePrescribingSafetyCheck() {
  const { client, facilityOverrides } = useCrosdatClinical();
  const runner = useCallback(
    (input: PrescribingSafetyCheckInput): Promise<PrescribingSafetyCheckResult> =>
      client.checkPrescribingSafety({
        ...input,
        facilityOverrides: input.facilityOverrides ?? facilityOverrides,
      }),
    [client, facilityOverrides],
  );
  return useAsyncAction(runner);
}

/**
 * Zero-DOM headless hook for deterministic clinical terminology code validation
 * (`POST /v1/terminology/validate-code`).
 *
 * @returns Reactive state (`data`, `isLoading`, `error`) and `evaluate(input)`.
 */
export function useTerminologyValidation() {
  const { client } = useCrosdatClinical();
  const runner = useCallback(
    (input: TerminologyValidateCodeInput): Promise<TerminologyValidateCodeResult> =>
      client.validateTerminologyCode(input),
    [client],
  );
  return useAsyncAction(runner);
}

/**
 * Zero-DOM headless hook for normalizing free-text local clinical labels into
 * ontology-verified codes (`POST /v1/terminology/normalize`).
 *
 * @returns Reactive state (`data`, `isLoading`, `error`) and `evaluate(input)`.
 */
export function useTerminologyNormalize() {
  const { client } = useCrosdatClinical();
  const runner = useCallback(
    (input: TerminologyNormalizeInput): Promise<TerminologyNormalizeResult> =>
      client.normalizeClinicalTerm(input),
    [client],
  );
  return useAsyncAction(runner);
}

/**
 * Zero-DOM headless hook for generating guideline-anchored caregiver urgent-return
 * sheets (`POST /v1/caregiver-sheet/generate`).
 *
 * @returns Reactive state (`data`, `isLoading`, `error`) and `evaluate(input)`.
 */
export function useCaregiverReturnSheet() {
  const { client } = useCrosdatClinical();
  const runner = useCallback(
    (input: CaregiverReturnSheetInput): Promise<CaregiverReturnSheetResult> =>
      client.generateCaregiverReturnSheet(input),
    [client],
  );
  return useAsyncAction(runner);
}
