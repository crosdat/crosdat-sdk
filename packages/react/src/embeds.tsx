import { mountClinicalEmbed, type MountedClinicalEmbed } from '@crosdat/embed';
import {
  EmbedModuleKind,
  type AppearanceConfig,
  type ClinicalAiHostOptions,
  type ClinicalFeedbackEvent,
  type ClinicalSafetyAlert,
  type FacilityClinicalOverridesInput,
  type GrowthChartEmbedOptions,
  type PatientClinicalContext,
} from '@crosdat/sdk';
import { useEffect, useRef } from 'react';
import { useCrosdatClinical } from './provider.js';

/**
 * Shared props supported across all crosdat React `<*Embed />` components.
 */
export interface BaseClinicalEmbedProps<TOutput = unknown> {
  /** Optional container CSS class name on the host wrapper `<div>`. */
  className?: string;
  /** Accessible `title` applied to the underlying runtime `<iframe>`. */
  iframeTitle?: string;
  /** Minimum height in pixels prior to first dynamic resize (default `420`). */
  minHeightPx?: number;
  /** Per-embed appearance overrides merged over provider defaults. */
  appearance?: AppearanceConfig;
  /** De-identified patient biological context passed into the module. */
  patientContext?: PatientClinicalContext;
  /** Per-embed facility clinical overrides merged over provider defaults. */
  facilityOverrides?: FacilityClinicalOverridesInput;
  /** Optional host AI integration options (`crosdat-cloud`, `custom-endpoint`, `host-callbacks`, `disabled`). */
  ai?: ClinicalAiHostOptions;
  /** Opt-in flag permitting microphone capture (`allow="microphone"`) inside the embedded iframe for voice or ambient clerking. Defaults to `false`. */
  allowMicrophone?: boolean;
  /** Fired once the runtime module inside the frame is interactive. */
  onReady?: (info: { module: EmbedModuleKind; heightPx: number; loadMs?: number }) => void;
  /** Fired whenever the module emits a clinical calculation or signed output. */
  onOutput?: (output: TOutput) => void;
  /** Fired whenever a clinical danger sign or dosing alert triggers. */
  onSafetyAlert?: (alert: ClinicalSafetyAlert) => void;
  /** Fired whenever a clinician submits PHI-free clinical feedback inside the embed. */
  onFeedback?: (event: ClinicalFeedbackEvent) => void;
  /** Fired when a runtime error occurs inside the embedded module. */
  onError?: (error: { code: string; message: string }) => void;
}

interface InternalModuleEmbedProps<TOutput> extends BaseClinicalEmbedProps<TOutput> {
  module: EmbedModuleKind;
  targetSlug?: string;
  growthOptions?: GrowthChartEmbedOptions;
}

function ClinicalModuleEmbedFrame<TOutput>({
  module,
  targetSlug,
  growthOptions,
  className,
  iframeTitle,
  minHeightPx,
  appearance,
  patientContext,
  facilityOverrides,
  ai,
  allowMicrophone,
  onReady,
  onOutput,
  onSafetyAlert,
  onFeedback,
  onError,
}: InternalModuleEmbedProps<TOutput>) {
  const ctx = useCrosdatClinical();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mountedRef = useRef<MountedClinicalEmbed | null>(null);

  const mergedAppearance: AppearanceConfig | undefined =
    ctx.appearance || appearance
      ? {
          ...ctx.appearance,
          ...appearance,
          variables: { ...ctx.appearance?.variables, ...appearance?.variables },
          elements: { ...ctx.appearance?.elements, ...appearance?.elements },
          labels: { ...ctx.appearance?.labels, ...appearance?.labels },
        }
      : undefined;

  const effectiveOverrides = facilityOverrides ?? ctx.facilityOverrides;
  const aiSerialized = ai ? JSON.stringify(ai) : undefined;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;

    const handle = mountClinicalEmbed(el, {
      embedBaseUrl: ctx.embedBaseUrl,
      apiBaseUrl: ctx.apiBaseUrl,
      module,
      sessionToken: ctx.sessionToken,
      targetSlug,
      ai,
      allowMicrophone,
      appearance: mergedAppearance,
      patientContext,
      facilityOverrides: effectiveOverrides,
      growthOptions,
      iframeTitle,
      minHeightPx,
      onReady,
      onClinicalOutput: (payload) => onOutput?.(payload as TOutput),
      onSafetyAlert,
      onAnalyticsEvent: ctx.onAnalyticsEvent,
      onFeedback,
      onError,
    });
    mountedRef.current = handle;
    lastAppearanceJsonRef.current = mergedAppearance ? JSON.stringify(mergedAppearance) : undefined;
    lastContextJsonRef.current = patientContext ? JSON.stringify(patientContext) : undefined;
    lastOverridesJsonRef.current = effectiveOverrides ? JSON.stringify(effectiveOverrides) : undefined;
    lastGrowthOptionsJsonRef.current = growthOptions ? JSON.stringify(growthOptions) : undefined;

    return () => {
      handle.unmount();
      mountedRef.current = null;
      lastAppearanceJsonRef.current = undefined;
      lastContextJsonRef.current = undefined;
      lastOverridesJsonRef.current = undefined;
      lastGrowthOptionsJsonRef.current = undefined;
    };
  }, [ctx.embedBaseUrl, ctx.apiBaseUrl, ctx.sessionToken, module, targetSlug, aiSerialized, allowMicrophone]);

  const lastAppearanceJsonRef = useRef<string | undefined>(undefined);
  const lastContextJsonRef = useRef<string | undefined>(undefined);
  const lastOverridesJsonRef = useRef<string | undefined>(undefined);
  const lastGrowthOptionsJsonRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (!mountedRef.current || !mergedAppearance) return;
    const serialized = JSON.stringify(mergedAppearance);
    if (serialized === lastAppearanceJsonRef.current) return;
    lastAppearanceJsonRef.current = serialized;
    mountedRef.current.updateAppearance(mergedAppearance);
  }, [mergedAppearance]);

  useEffect(() => {
    if (!mountedRef.current || !patientContext) return;
    const serialized = JSON.stringify(patientContext);
    if (serialized === lastContextJsonRef.current) return;
    lastContextJsonRef.current = serialized;
    mountedRef.current.updatePatientContext(patientContext);
  }, [patientContext]);

  useEffect(() => {
    if (!mountedRef.current || !effectiveOverrides) return;
    const serialized = JSON.stringify(effectiveOverrides);
    if (serialized === lastOverridesJsonRef.current) return;
    lastOverridesJsonRef.current = serialized;
    mountedRef.current.updateFacilityOverrides(effectiveOverrides);
  }, [effectiveOverrides]);

  useEffect(() => {
    if (!mountedRef.current || !growthOptions) return;
    const serialized = JSON.stringify(growthOptions);
    if (serialized === lastGrowthOptionsJsonRef.current) return;
    lastGrowthOptionsJsonRef.current = serialized;
    mountedRef.current.updateGrowthOptions(growthOptions);
  }, [growthOptions]);

  return <div ref={containerRef} className={className} data-crosdat-embed={module} />;
}

/**
 * Embedded structured paediatric & neonatal clerking wizard.
 *
 * @param props - Patient context, appearance customisation, and output callbacks.
 * @returns Runtime clerking embed frame.
 */
export function ClerkingEmbed(props: BaseClinicalEmbedProps) {
  return <ClinicalModuleEmbedFrame {...props} module={EmbedModuleKind.CLERKING} />;
}

/**
 * Props for {@link GrowthChartEmbed}, adding optional growth-chart display and export configuration.
 */
export interface GrowthChartEmbedProps extends BaseClinicalEmbedProps {
  /** Optional growth-chart display, unit, scale, age-mode, and export options. */
  growthOptions?: GrowthChartEmbedOptions;
}

/**
 * Embedded interactive growth chart viewer supporting WHO (0–19y), CDC (0–20y),
 * Fenton (22–50w), INTERGROWTH-21st, Down syndrome, and Turner syndrome references.
 *
 * @param props - Patient anthropometry, growth chart options, appearance customisation, and callbacks.
 * @returns Runtime growth chart embed frame.
 */
export function GrowthChartEmbed(props: GrowthChartEmbedProps) {
  return <ClinicalModuleEmbedFrame {...props} module={EmbedModuleKind.GROWTH_CHART} />;
}

/**
 * Props for {@link ClinicalCalculatorsEmbed}, allowing an optional pinned `calculatorSlug`.
 */
export interface ClinicalCalculatorsEmbedProps extends BaseClinicalEmbedProps {
  /** Optional calculator slug to pin a single calculator instead of the full workbench. */
  calculatorSlug?: string;
}

/**
 * Embedded bedside clinical calculators workbench (or single pinned calculator).
 *
 * @param props - Calculator selection, patient context, appearance, and callbacks.
 * @returns Runtime clinical calculators embed frame.
 */
export function ClinicalCalculatorsEmbed({
  calculatorSlug,
  ...rest
}: ClinicalCalculatorsEmbedProps) {
  return (
    <ClinicalModuleEmbedFrame
      {...rest}
      module={EmbedModuleKind.CLINICAL_CALCULATORS}
      targetSlug={calculatorSlug}
    />
  );
}

/**
 * Props for {@link DosePrescriberEmbed}, allowing an optional initial `medicationKey`.
 */
export interface DosePrescriberEmbedProps extends BaseClinicalEmbedProps {
  /** Optional medication key or slug to open directly in the prescriber. */
  medicationKey?: string;
}

/**
 * Embedded paediatric/neonatal weight-based dose & continuous IV infusion prescriber.
 *
 * @param props - Medication selection, patient weight/age, appearance, and callbacks.
 * @returns Runtime dose prescriber embed frame.
 */
export function DosePrescriberEmbed({ medicationKey, ...rest }: DosePrescriberEmbedProps) {
  return (
    <ClinicalModuleEmbedFrame
      {...rest}
      module={EmbedModuleKind.DOSE_PRESCRIBER}
      targetSlug={medicationKey}
    />
  );
}

/**
 * Embedded neonatal Total Parenteral Nutrition (TPN) compounding & safety workbench.
 *
 * @param props - Neonatal patient context, appearance customisation, and callbacks.
 * @returns Runtime neonatal TPN embed frame.
 */
export function NeonatalTpnEmbed(props: BaseClinicalEmbedProps) {
  return <ClinicalModuleEmbedFrame {...props} module={EmbedModuleKind.NEONATAL_TPN} />;
}

/**
 * Props for {@link ClinicalGuideEmbed}, specifying an optional `playbookSlug`.
 */
export interface ClinicalGuideEmbedProps extends BaseClinicalEmbedProps {
  /** Playbook or guideline slug to display on open. */
  playbookSlug?: string;
}

/**
 * Embedded clinical playbook, guideline citation, and 6-vocabulary code drawer.
 *
 * @param props - Playbook slug, appearance customisation, and callbacks.
 * @returns Runtime clinical guide embed frame.
 */
export function ClinicalGuideEmbed({ playbookSlug, ...rest }: ClinicalGuideEmbedProps) {
  return (
    <ClinicalModuleEmbedFrame
      {...rest}
      module={EmbedModuleKind.CLINICAL_GUIDE}
      targetSlug={playbookSlug}
    />
  );
}

/**
 * Props for {@link ClinicalEvidenceAskEmbed}, specifying an optional initial
 * `contextSlug` to bias curated guideline retrieval.
 */
export interface ClinicalEvidenceAskEmbedProps extends BaseClinicalEmbedProps {
  /** Optional presenting complaint or playbook slug used to scope initial evidence lookup. */
  contextSlug?: string;
}

/**
 * Embedded citation-locked clinical reference evidence explorer (`evidence-ask`).
 *
 * @param props - Optional context slug, host AI options, appearance, and callbacks.
 * @returns Runtime clinical evidence Q&A embed frame.
 */
export function ClinicalEvidenceAskEmbed({
  contextSlug,
  ...rest
}: ClinicalEvidenceAskEmbedProps) {
  return (
    <ClinicalModuleEmbedFrame
      {...rest}
      module={EmbedModuleKind.EVIDENCE_ASK}
      targetSlug={contextSlug}
    />
  );
}

/**
 * Embedded WHO Labour Care Guide chart and observation form. Pass the readings
 * in `patientContext.labourObservations`; each saved reading is returned through `onOutput`.
 *
 * @param props - Patient context, appearance customisation, and callbacks.
 * @returns Runtime labour care guide embed frame.
 */
export function LabourCareGuideEmbed(props: BaseClinicalEmbedProps) {
  return <ClinicalModuleEmbedFrame {...props} module={EmbedModuleKind.LABOUR_CARE_GUIDE} />;
}

/**
 * Props for {@link ImagingReportEmbed}, allowing a fixed report `templateId`.
 */
export interface ImagingReportEmbedProps extends BaseClinicalEmbedProps {
  /** `CHEST_XRAY`, `ABDOMINAL_ULTRASOUND`, or `OBSTETRIC_ULTRASOUND`. Leave out to choose inside the frame. */
  templateId?: string;
}

/**
 * Embedded structured chest X-ray and ultrasound report forms. The finished
 * report is returned through `onOutput` and nothing is stored.
 *
 * @param props - Report template, appearance customisation, and callbacks.
 * @returns Runtime imaging report embed frame.
 */
export function ImagingReportEmbed({ templateId, ...rest }: ImagingReportEmbedProps) {
  return (
    <ClinicalModuleEmbedFrame
      {...rest}
      module={EmbedModuleKind.IMAGING_REPORT}
      targetSlug={templateId}
    />
  );
}

/**
 * Props for {@link LabResultCheckEmbed}, allowing an initial `investigationKey`.
 */
export interface LabResultCheckEmbedProps extends BaseClinicalEmbedProps {
  /** Test to open with. */
  investigationKey?: string;
}

/**
 * Embedded laboratory result checking by age, sex, and pregnancy.
 *
 * @param props - Test selection, patient context, appearance, and callbacks.
 * @returns Runtime lab result check embed frame.
 */
export function LabResultCheckEmbed({ investigationKey, ...rest }: LabResultCheckEmbedProps) {
  return (
    <ClinicalModuleEmbedFrame
      {...rest}
      module={EmbedModuleKind.LAB_RESULT_CHECK}
      targetSlug={investigationKey}
    />
  );
}

/**
 * Embedded routine vaccine schedule showing overdue, due, upcoming, and given
 * doses from `patientContext.ageDays` and `patientContext.immunisations`.
 *
 * @param props - Patient context, appearance customisation, and callbacks.
 * @returns Runtime vaccine schedule embed frame.
 */
export function VaccineScheduleEmbed(props: BaseClinicalEmbedProps) {
  return <ClinicalModuleEmbedFrame {...props} module={EmbedModuleKind.VACCINE_SCHEDULE} />;
}

/**
 * Embedded NEWS2 and obstetric early-warning (MEOWS) score calculator.
 *
 * @param props - Patient context with optional `vitalSigns`, appearance, and callbacks.
 * @returns Runtime early-warning embed frame.
 */
export function EarlyWarningEmbed(props: BaseClinicalEmbedProps) {
  return <ClinicalModuleEmbedFrame {...props} module={EmbedModuleKind.EARLY_WARNING} />;
}

/**
 * Props for {@link BloodCompatibilityEmbed}, allowing an optional preselected component slug.
 */
export interface BloodCompatibilityEmbedProps extends BaseClinicalEmbedProps {
  /** Initial blood component code (`RED_CELLS`, `WHOLE_BLOOD`, `PLASMA`, `PLATELETS`, or `CRYOPRECIPITATE`). */
  component?: string;
}

/**
 * Embedded ABO and RhD blood component compatibility checker with neonatal dual-group
 * rules and emergency-release guidance.
 *
 * @param props - Component selection, appearance customisation, and callbacks.
 * @returns Runtime blood compatibility embed frame.
 */
export function BloodCompatibilityEmbed({ component, ...rest }: BloodCompatibilityEmbedProps) {
  return (
    <ClinicalModuleEmbedFrame
      {...rest}
      module={EmbedModuleKind.BLOOD_COMPATIBILITY}
      targetSlug={component}
    />
  );
}

/**
 * Props for {@link ScanViewerEmbed}, allowing an optional DICOM modality hint.
 */
export interface ScanViewerEmbedProps extends BaseClinicalEmbedProps {
  /** DICOM modality code (for example `CT`, `CR`, `DX`, or `US`). */
  modality?: string;
}

/**
 * Embedded client-side DICOM scan viewer for local or host-loaded studies without server upload.
 *
 * @param props - Modality hint, appearance customisation, and callbacks.
 * @returns Runtime scan viewer embed frame.
 */
export function ScanViewerEmbed({ modality, ...rest }: ScanViewerEmbedProps) {
  return (
    <ClinicalModuleEmbedFrame
      {...rest}
      module={EmbedModuleKind.SCAN_VIEWER}
      targetSlug={modality}
    />
  );
}

/**
 * Props for {@link CaregiverReturnSheetEmbed}, allowing an optional initial `playbookSlug`.
 */
export interface CaregiverReturnSheetEmbedProps extends BaseClinicalEmbedProps {
  /** Optional clinical playbook slug pre-selected inside the urgent-return sheet. */
  playbookSlug?: string;
}

/**
 * Embedded guideline-anchored caregiver discharge urgent-return sheet.
 *
 * @param props - Optional playbook slug, appearance customisation, and output callbacks.
 * @returns Runtime caregiver return sheet embed frame.
 */
export function CaregiverReturnSheetEmbed({
  playbookSlug,
  ...rest
}: CaregiverReturnSheetEmbedProps) {
  return (
    <ClinicalModuleEmbedFrame
      {...rest}
      module={EmbedModuleKind.CAREGIVER_RETURN_SHEET}
      targetSlug={playbookSlug}
    />
  );
}

