import {
  createDpopKeyPair,
  getOrCreateSessionDpopKeyPair,
  signDpopProof,
  type DpopKeyMaterial,
} from './dpop.js';
import { CrosdatApiError } from './errors.js';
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
  CdsHookRequestInput,
  CdsHookResponseResult,
  ClerkingComplaintSummary,
  ClinicalTransport,
  CreateEmbedSessionInput,
  DifferentialEvaluationResult,
  DoseEvaluationInput,
  DoseEvaluationResult,
  DosingMedicationSummary,
  EarlyWarningEvaluationInput,
  EarlyWarningEvaluationResult,
  EmbedSessionCredentials,
  EvaluateDifferentialsInput,
  FhirEvaluateInput,
  FhirEvaluateResult,
  GrowthEvaluationInput,
  GrowthEvaluationResult,
  GrowthStandardsMap,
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
  SignedBundleEnvelopeResult,
  SubmitEmbedFeedbackInput,
  SubmitEmbedFeedbackResult,
  TerminologyLookupInput,
  TerminologyLookupResult,
  TerminologyNormalizeInput,
  TerminologyNormalizeResult,
  TerminologyTranslateInput,
  TerminologyTranslateResult,
  TerminologyValidateCodeInput,
  TerminologyValidateCodeResult,
} from './types.js';

/**
 * Public commercial REST API gateway base URL for crosdat Clinical Intelligence.
 */
export const DEFAULT_API_BASE_URL = 'https://api.crosdat.com/api/v1' as const;

/**
 * Semantic version of `@crosdat/sdk` sent in `X-Crosdat-SDK` request headers.
 */
export const CROSDAT_SDK_VERSION = '0.1.0' as const;

/**
 * Input payload for `POST /v1/embeds/telemetry` runtime embed telemetry beacons.
 */
export interface EmbedTelemetryInput {
  /** Lifecycle or interaction event kind reported by the embed frame. */
  eventKind: 'embed_mounted' | 'embed_error' | 'embed_interaction';
  /** Embedded clinical module slug (for example `'dose-prescriber'`). */
  module: string;
  /** Optional mount-to-ready duration in milliseconds. */
  loadMs?: number;
  /** Optional stable non-PHI error code when `eventKind === 'embed_error'`. */
  errorCode?: string;
  /** Optional medical-content category (`complaint`, `playbook`, `drug`, `investigation`, `calculator`). */
  contentKind?: string;
  /** Optional canonical medical-content key or slug. */
  contentKey?: string;
  /** Optional interaction verb when `eventKind === 'embed_interaction'`. */
  action?: string;
}

/**
 * Configuration options for {@link HttpClinicalTransport} and {@link createCrosdatClient}.
 */
export interface HttpClinicalTransportOptions {
  /**
   * Base URL of the crosdat Clinical API gateway (defaults to
   * `https://api.crosdat.com/api/v1`). Trailing slashes are stripped automatically.
   */
  baseUrl?: string;
  /**
   * Server-to-server licensee API key (`ck_live_*` or `ck_test_*`).
   * Never embed long-lived `ck_live_*` secret keys in public browser bundles;
   * mint short-lived DPoP-bound `sessionToken`s from your backend instead.
   */
  apiKey?: string;
  /**
   * Short-lived browser session bearer token minted via `createEmbedSession`.
   */
  sessionToken?: string;
  /**
   * Optional pre-generated WebCrypto DPoP keypair. When `enableDpop` is true
   * and no keypair is supplied, one is generated lazily on first request.
   */
  dpopKeyMaterial?: DpopKeyMaterial;
  /**
   * Enables automatic RFC 9449 `DPoP` proof header signing on every HTTP request.
   * Defaults to `true` when authenticating with a browser `sessionToken`.
   */
  enableDpop?: boolean;
  /**
   * Custom `fetch` implementation for testing, proxies, or edge runtimes.
   */
  fetchFn?: typeof fetch;
  /**
   * Maximum retry attempts on transient `429` / `502` / `503` / `504` responses.
   * Defaults to `2`.
   */
  maxRetries?: number;
  /**
   * Preferred BCP-47 content locale sent in `Accept-Language` (defaults to `'en'`).
   */
  locale?: string;
  /**
   * Optional client package or integration name sent in `X-Crosdat-SDK`
   * (defaults to `'@crosdat/sdk'`).
   */
  clientName?: string;
  /**
   * Optional client package version sent in `X-Crosdat-SDK`
   * (defaults to {@link CROSDAT_SDK_VERSION}).
   */
  clientVersion?: string;
}

const RETRYABLE_STATUSES = new Set([429, 502, 503, 504]);

/**
 * Default HTTPS + RFC 9449 DPoP implementation of {@link ClinicalTransport}.
 */
export class HttpClinicalTransport implements ClinicalTransport {
  private readonly baseUrl: string;
  private readonly apiKey?: string;
  private sessionToken?: string;
  private dpopKeyPromise?: Promise<DpopKeyMaterial>;
  private readonly enableDpop: boolean;
  private readonly fetchFn: typeof fetch;
  private readonly maxRetries: number;
  private readonly locale: string;
  private clientSdkHeader: string;
  private dpopNonce?: string;

  /**
   * Creates an HTTP transport targeting a crosdat Clinical Intelligence gateway.
   *
   * @param options - Gateway URL, credentials, DPoP settings, and retry policy.
   */
  constructor(options: HttpClinicalTransportOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_API_BASE_URL).replace(/\/+$/g, '');
    this.apiKey = options.apiKey;
    this.sessionToken = options.sessionToken;
    this.enableDpop = options.enableDpop ?? Boolean(options.sessionToken);
    if (options.dpopKeyMaterial) {
      this.dpopKeyPromise = Promise.resolve(options.dpopKeyMaterial);
    }
    this.fetchFn = options.fetchFn ?? globalThis.fetch.bind(globalThis);
    this.maxRetries = options.maxRetries ?? 2;
    this.locale = options.locale ?? 'en';
    const name = options.clientName?.trim() || '@crosdat/sdk';
    const version = options.clientVersion?.trim() || CROSDAT_SDK_VERSION;
    this.clientSdkHeader = `${name}/${version}`;
  }

  /**
   * Updates the `X-Crosdat-SDK` attribution header sent on outgoing requests.
   *
   * @param clientName - Client identifier (for example `'@crosdat/mcp'` or `'my-app'`).
   * @param clientVersion - Client semantic version string.
   */
  public setClientInfo(clientName: string, clientVersion: string): void {
    const cleanName = clientName.trim();
    const cleanVersion = clientVersion.trim();
    if (cleanName && cleanVersion) {
      this.clientSdkHeader = `${cleanName}/${cleanVersion}`;
    }
  }

  /**
   * Updates the active short-lived session bearer token used for subsequent requests.
   *
   * @param token - Fresh JWT bearer token returned by session renewal.
   */
  public setSessionToken(token: string): void {
    if (this.sessionToken !== token) {
      this.dpopKeyPromise = undefined;
    }
    this.sessionToken = token;
  }

  /**
   * Returns the active WebCrypto DPoP key material, generating or reusing a
   * session-scoped keypair if needed.
   *
   * @returns Non-extractable ECDSA P-256 keypair and RFC 7638 thumbprint.
   */
  public getOrCreateDpopKeyMaterial(): Promise<DpopKeyMaterial> {
    if (!this.dpopKeyPromise) {
      this.dpopKeyPromise = this.sessionToken
        ? getOrCreateSessionDpopKeyPair(this.sessionToken)
        : createDpopKeyPair();
    }
    return this.dpopKeyPromise;
  }

  private request<TResponse>(
    method: 'GET' | 'POST',
    path: string,
    body?: unknown,
  ): Promise<TResponse> {
    const url = `${this.baseUrl}${path.startsWith('/') ? path : `/${path}`}`;
    return this.requestUrl<TResponse>(method, url, body, true);
  }

  private async requestUrl<TResponse>(
    method: 'GET' | 'POST',
    url: string,
    body?: unknown,
    unwrapData = true,
  ): Promise<TResponse> {
    const bearer = this.sessionToken ?? this.apiKey;

    for (let attempt = 0; ; attempt += 1) {
      const headers: Record<string, string> = {
        Accept: 'application/json',
        'Accept-Language': this.locale,
        'X-Crosdat-SDK': this.clientSdkHeader,
        'X-Request-ID': globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${attempt}`,
      };
      if (body !== undefined) {
        headers['Content-Type'] = 'application/json';
      }

      if (this.enableDpop) {
        const keyMaterial = await this.getOrCreateDpopKeyMaterial();
        if (bearer) {
          headers.Authorization = `DPoP ${bearer}`;
        }
        headers.DPoP = await signDpopProof({
          keyMaterial,
          httpMethod: method,
          httpUrl: url,
          accessToken: bearer,
          nonce: this.dpopNonce,
        });
      } else if (bearer) {
        headers.Authorization = `Bearer ${bearer}`;
      }

      const response = await this.fetchFn(url, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });

      const nextNonce = response.headers.get('DPoP-Nonce');
      if (nextNonce) {
        this.dpopNonce = nextNonce;
      }

      if (response.ok) {
        const raw = (await response.json()) as { data?: TResponse } | TResponse;
        if (unwrapData && raw && typeof raw === 'object' && 'data' in raw && raw.data !== undefined) {
          return raw.data;
        }
        return raw as TResponse;
      }

      if (RETRYABLE_STATUSES.has(response.status) && attempt < this.maxRetries) {
        const delayMs = 200 * 2 ** attempt;
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }

      let errorCode = `HTTP_${response.status}`;
      let errorMessage = `crosdat API request failed with status ${response.status}`;
      let details: Record<string, unknown> | undefined;

      try {
        const errJson = (await response.json()) as {
          error?: { code?: string; message?: string; details?: Record<string, unknown> };
          code?: string;
          message?: string;
        };
        errorCode = errJson.error?.code ?? errJson.code ?? errorCode;
        errorMessage = errJson.error?.message ?? errJson.message ?? errorMessage;
        details = errJson.error?.details;
      } catch {
        // Non-JSON error body; retain status fallback message.
      }

      throw new CrosdatApiError({
        status: response.status,
        code: errorCode,
        message: errorMessage,
        requestId:
          response.headers.get('X-Request-ID') ?? response.headers.get('X-Trace-Id') ?? undefined,
        details,
      });
    }
  }

  /** @inheritdoc */
  public async createEmbedSession(input: CreateEmbedSessionInput): Promise<EmbedSessionCredentials> {
    let payload = input;
    if (this.enableDpop && !input.dpopJwkThumbprint) {
      const keyMaterial = await this.getOrCreateDpopKeyMaterial();
      payload = { ...input, dpopJwkThumbprint: keyMaterial.thumbprint };
    }
    return this.request<EmbedSessionCredentials>('POST', '/sessions', payload);
  }

  /** @inheritdoc */
  public evaluateDifferentials(
    input: EvaluateDifferentialsInput,
  ): Promise<DifferentialEvaluationResult> {
    return this.request<DifferentialEvaluationResult>('POST', '/clerking/evaluate', input);
  }

  /** @inheritdoc */
  public evaluateDose(input: DoseEvaluationInput): Promise<DoseEvaluationResult> {
    return this.request<DoseEvaluationResult>('POST', '/dosing/evaluate', input);
  }

  /** @inheritdoc */
  public evaluateNeonatalTpn(
    input: NeonatalTpnEvaluationInput,
  ): Promise<NeonatalTpnEvaluationResult> {
    return this.request<NeonatalTpnEvaluationResult>('POST', '/tpn/evaluate', input);
  }

  /** @inheritdoc */
  public evaluateGrowth(input: GrowthEvaluationInput): Promise<GrowthEvaluationResult> {
    return this.request<GrowthEvaluationResult>('POST', '/growth/evaluate', input);
  }

  /** @inheritdoc */
  public listCalculators(): Promise<CalculatorSummary[]> {
    return this.request<CalculatorSummary[]>('GET', '/calculators');
  }

  /** @inheritdoc */
  public evaluateCalculator(
    input: CalculatorEvaluationInput,
  ): Promise<CalculatorEvaluationResult> {
    return this.request<CalculatorEvaluationResult>(
      'POST',
      `/calculators/${encodeURIComponent(input.calculatorSlug)}/evaluate`,
      input,
    );
  }

  /** @inheritdoc */
  public searchGuidelines(input: GuidelineSearchInput): Promise<GuidelineSearchResult> {
    const params = new URLSearchParams({ query: input.query });
    if (input.ageDays !== undefined) params.set('ageDays', String(input.ageDays));
    if (input.limit !== undefined) params.set('limit', String(input.limit));
    return this.request<GuidelineSearchResult>('GET', `/guidelines/search?${params.toString()}`);
  }

  /** @inheritdoc */
  public listGrowthStandards(keys?: readonly string[]): Promise<GrowthStandardsMap> {
    const path =
      keys && keys.length > 0
        ? `/growth/standards?${new URLSearchParams({ keys: keys.join(',') }).toString()}`
        : '/growth/standards';
    return this.request<GrowthStandardsMap>('GET', path);
  }

  /** @inheritdoc */
  public listClerkingComplaints(): Promise<ClerkingComplaintSummary[]> {
    return this.request<ClerkingComplaintSummary[]>('GET', '/clerking/complaints');
  }

  /** @inheritdoc */
  public listDosingMedications(): Promise<DosingMedicationSummary[]> {
    return this.request<DosingMedicationSummary[]>('GET', '/dosing/medications');
  }

  /** @inheritdoc */
  public listGuidelineCatalog(): Promise<GuidelineCatalogEntry[]> {
    return this.request<GuidelineCatalogEntry[]>('GET', '/guidelines/catalog');
  }

  /** @inheritdoc */
  public listInvestigations(): Promise<InvestigationSummary[]> {
    return this.request<InvestigationSummary[]>('GET', '/investigations');
  }

  /** @inheritdoc */
  public evaluateInvestigation(
    input: InvestigationEvaluationInput,
  ): Promise<InvestigationEvaluationResult> {
    return this.request<InvestigationEvaluationResult>(
      'POST',
      `/investigations/${encodeURIComponent(input.investigationKey)}/evaluate`,
      input,
    );
  }

  /** @inheritdoc */
  public getImmunisationSchedule(): Promise<ImmunisationSchedule> {
    return this.request<ImmunisationSchedule>('GET', '/immunisations/schedule');
  }

  /** @inheritdoc */
  public submitFeedback(input: SubmitEmbedFeedbackInput): Promise<SubmitEmbedFeedbackResult> {
    return this.request<SubmitEmbedFeedbackResult>('POST', '/feedback', input);
  }

  /** @inheritdoc */
  public askClinicalEvidence(
    input: AskClinicalEvidenceInput,
  ): Promise<AskClinicalEvidenceResult> {
    return this.request<AskClinicalEvidenceResult>('POST', '/evidence/ask', input);
  }

  /** @inheritdoc */
  public evaluateBloodCompatibility(
    input: BloodCompatibilityEvaluationInput,
  ): Promise<BloodCompatibilityEvaluationResult> {
    return this.request<BloodCompatibilityEvaluationResult>('POST', '/blood/compatibility', input);
  }

  /** @inheritdoc */
  public evaluateEarlyWarning(
    input: EarlyWarningEvaluationInput,
  ): Promise<EarlyWarningEvaluationResult> {
    return this.request<EarlyWarningEvaluationResult>('POST', '/early-warning/evaluate', input);
  }

  /** @inheritdoc */
  public evaluateLabourCareGuide(
    input: LabourCareGuideEvaluationInput,
  ): Promise<LabourCareGuideEvaluationResult> {
    return this.request<LabourCareGuideEvaluationResult>('POST', '/labour-care-guide/evaluate', input);
  }

  /** @inheritdoc */
  public checkPrescribingSafety(
    input: PrescribingSafetyCheckInput,
  ): Promise<PrescribingSafetyCheckResult> {
    return this.request<PrescribingSafetyCheckResult>('POST', '/prescribing/check-safety', input);
  }

  /** @inheritdoc */
  public validateTerminologyCode(
    input: TerminologyValidateCodeInput,
  ): Promise<TerminologyValidateCodeResult> {
    return this.request<TerminologyValidateCodeResult>('POST', '/terminology/validate-code', input);
  }

  /** @inheritdoc */
  public lookupTerminologyCode(input: TerminologyLookupInput): Promise<TerminologyLookupResult> {
    return this.request<TerminologyLookupResult>('POST', '/terminology/lookup', input);
  }

  /** @inheritdoc */
  public translateTerminologyCode(
    input: TerminologyTranslateInput,
  ): Promise<TerminologyTranslateResult> {
    return this.request<TerminologyTranslateResult>('POST', '/terminology/translate', input);
  }

  /** @inheritdoc */
  public normalizeClinicalTerm(
    input: TerminologyNormalizeInput,
  ): Promise<TerminologyNormalizeResult> {
    return this.request<TerminologyNormalizeResult>('POST', '/terminology/normalize', input);
  }

  /** @inheritdoc */
  public evaluateFhirBundle(input: FhirEvaluateInput): Promise<FhirEvaluateResult> {
    return this.request<FhirEvaluateResult>('POST', '/fhir/$evaluate', input);
  }

  /** @inheritdoc */
  public generateCaregiverReturnSheet(
    input: CaregiverReturnSheetInput,
  ): Promise<CaregiverReturnSheetResult> {
    return this.request<CaregiverReturnSheetResult>('POST', '/caregiver-sheet/generate', input);
  }

  /** @inheritdoc */
  public requestBundleEnvelope(): Promise<SignedBundleEnvelopeResult> {
    return this.request<SignedBundleEnvelopeResult>('POST', '/bundle/envelope', {});
  }

  /** @inheritdoc */
  public invokeCdsHook(
    serviceId: string,
    input: CdsHookRequestInput,
  ): Promise<CdsHookResponseResult> {
    const originRoot = this.baseUrl.replace(/\/api\/v1$/i, '').replace(/\/v1$/i, '');
    const url = `${originRoot}/cds-services/${encodeURIComponent(serviceId)}`;
    return this.requestUrl<CdsHookResponseResult>('POST', url, input, false);
  }

  /**
   * Emits a non-billed zero-PHI embed lifecycle or interaction beacon to
   * `POST /v1/embeds/telemetry` using the active embed session token.
   *
   * @param input - Embed telemetry event payload.
   * @returns Acknowledgement envelope `{ accepted: true }`.
   */
  public sendEmbedTelemetry(input: EmbedTelemetryInput): Promise<{ accepted: boolean }> {
    return this.request<{ accepted: boolean }>('POST', '/embeds/telemetry', input);
  }
}

/**
 * High-level crosdat Clinical Intelligence SDK client wrapping any
 * {@link ClinicalTransport} (HTTP + DPoP by default, or a custom transport
 * for sandboxes, edge adapters, and automated tests).
 */
export class CrosdatClient implements ClinicalTransport {
  public readonly transport: ClinicalTransport;

  /**
   * Creates a `CrosdatClient` from either HTTP options or a custom transport.
   *
   * @param optionsOrTransport - HTTP gateway options or a custom `ClinicalTransport`.
   */
  constructor(optionsOrTransport: HttpClinicalTransportOptions | { transport: ClinicalTransport }) {
    this.transport =
      'transport' in optionsOrTransport
        ? optionsOrTransport.transport
        : new HttpClinicalTransport(optionsOrTransport);
  }

  /**
   * Mints a short-lived browser embed or thin-slice session token via `POST /v1/sessions`.
   *
   * @param input - Target embed module (or `'all'`), allowed origin, and optional DPoP thumbprint.
   * @returns Short-lived session token, expiration timestamp, and embed host base URL.
   */
  public createEmbedSession(input: CreateEmbedSessionInput): Promise<EmbedSessionCredentials> {
    return this.transport.createEmbedSession(input);
  }

  /**
   * Evaluates emergency/priority triage status, discriminating questions, and
   * ranked differential candidates via `POST /v1/clerking/evaluate`.
   *
   * @param input - De-identified patient demographics, complaints, findings, and facility overrides.
   * @returns Triage priority, danger-sign alerts, ranked differentials, and citations.
   */
  public evaluateDifferentials(
    input: EvaluateDifferentialsInput,
  ): Promise<DifferentialEvaluationResult> {
    return this.transport.evaluateDifferentials(input);
  }

  /**
   * Computes a weight-, age-, and indication-specific paediatric or neonatal dose
   * via `POST /v1/dosing/evaluate`.
   *
   * @param input - De-identified patient biometrics, medication key, route, and overrides.
   * @returns Calculated single dose, measurable volume, infusion recipe, safety alerts, and citations.
   */
  public evaluateDose(input: DoseEvaluationInput): Promise<DoseEvaluationResult> {
    return this.transport.evaluateDose(input);
  }

  /**
   * Computes a neonatal Total Parenteral Nutrition (TPN) compounding breakdown and
   * osmolarity/precipitation safety warnings via `POST /v1/tpn/evaluate`.
   *
   * @param input - Neonatal patient context, venous access route, fluid, and macronutrient targets.
   * @returns Daily bag volumes, infusion rates, osmolarity estimate, warnings, and citations.
   */
  public evaluateNeonatalTpn(
    input: NeonatalTpnEvaluationInput,
  ): Promise<NeonatalTpnEvaluationResult> {
    return this.transport.evaluateNeonatalTpn(input);
  }

  /**
   * Computes anthropometric z-scores, percentiles, and nutritional classifications
   * via `POST /v1/growth/evaluate`.
   *
   * @param input - Biological sex, optional gestational age/profile, and measurement points.
   * @returns Selected growth standard, indicator z-scores/percentiles, alerts, and citations.
   */
  public evaluateGrowth(input: GrowthEvaluationInput): Promise<GrowthEvaluationResult> {
    return this.transport.evaluateGrowth(input);
  }

  /**
   * Lists deterministic bedside clinical calculators via `GET /v1/calculators`.
   *
   * @returns Array of supported clinical calculator metadata summaries.
   */
  public listCalculators(): Promise<CalculatorSummary[]> {
    return this.transport.listCalculators();
  }

  /**
   * Evaluates a single bedside clinical calculator via `POST /v1/calculators/:slug/evaluate`.
   *
   * @param input - Calculator slug, typed input parameters, and optional patient context.
   * @returns Computed score, severity interpretation, safety alerts, and citations.
   */
  public evaluateCalculator(
    input: CalculatorEvaluationInput,
  ): Promise<CalculatorEvaluationResult> {
    return this.transport.evaluateCalculator(input);
  }

  /**
   * Searches curated clinical guidelines and playbooks via `GET /v1/guidelines/search`.
   *
   * @param input - De-identified clinical search phrase, optional age filter, and result limit.
   * @returns Cited guideline passage excerpts matching the query.
   */
  public searchGuidelines(input: GuidelineSearchInput): Promise<GuidelineSearchResult> {
    return this.transport.searchGuidelines(input);
  }

  /**
   * Answers a clinical question with citation-locked curated guideline evidence
   * via `POST /evidence/ask`.
   *
   * @param input - Clinical question, optional de-identified patient context, and overrides.
   * @returns Citation-locked answer prose, inline citations, and deterministic tool outputs.
   */
  public askClinicalEvidence(
    input: AskClinicalEvidenceInput,
  ): Promise<AskClinicalEvidenceResult> {
    if (!this.transport.askClinicalEvidence) {
      throw new Error('Active transport does not implement askClinicalEvidence()');
    }
    return this.transport.askClinicalEvidence(input);
  }

  /**
   * Lists LMS growth standards bundled on the gateway, optionally filtered by standard keys.
   *
   * @param keys - Optional subset of standard keys to retrieve.
   * @returns Map of growth standard tables keyed by standard identifier.
   */
  public listGrowthStandards(keys?: readonly string[]): Promise<GrowthStandardsMap> {
    if (!this.transport.listGrowthStandards) {
      throw new Error('Active transport does not implement listGrowthStandards()');
    }
    return this.transport.listGrowthStandards(keys);
  }

  /**
   * Lists curated presenting complaints supported by interactive clerking embeds.
   *
   * @returns Array of curated presenting complaint summaries.
   */
  public listClerkingComplaints(): Promise<ClerkingComplaintSummary[]> {
    if (!this.transport.listClerkingComplaints) {
      throw new Error('Active transport does not implement listClerkingComplaints()');
    }
    return this.transport.listClerkingComplaints();
  }

  /**
   * Lists curated paediatric medications supported by dosing embeds.
   *
   * @returns Array of dosing medication summaries and default routes.
   */
  public listDosingMedications(): Promise<DosingMedicationSummary[]> {
    if (!this.transport.listDosingMedications) {
      throw new Error('Active transport does not implement listDosingMedications()');
    }
    return this.transport.listDosingMedications();
  }

  /**
   * Lists curated clinical playbooks and guideline hints.
   *
   * @returns Array of guideline catalog entries.
   */
  public listGuidelineCatalog(): Promise<GuidelineCatalogEntry[]> {
    if (!this.transport.listGuidelineCatalog) {
      throw new Error('Active transport does not implement listGuidelineCatalog()');
    }
    return this.transport.listGuidelineCatalog();
  }

  /**
   * Lists the laboratory and clinical tests whose results can be graded.
   *
   * @returns Array of gradable investigation summaries.
   */
  public listInvestigations(): Promise<InvestigationSummary[]> {
    if (!this.transport.listInvestigations) {
      throw new Error('Active transport does not implement listInvestigations()');
    }
    return this.transport.listInvestigations();
  }

  /**
   * Grades the values of one test for the supplied de-identified patient context.
   *
   * @param input - Investigation key, measured values, and patient context.
   * @returns Per-value grades, alerts, and citations.
   */
  public evaluateInvestigation(
    input: InvestigationEvaluationInput,
  ): Promise<InvestigationEvaluationResult> {
    if (!this.transport.evaluateInvestigation) {
      throw new Error('Active transport does not implement evaluateInvestigation()');
    }
    return this.transport.evaluateInvestigation(input);
  }

  /**
   * Returns the routine immunisation schedule used by vaccine schedule embeds.
   *
   * @returns Routine vaccine schedule entries and citations.
   */
  public getImmunisationSchedule(): Promise<ImmunisationSchedule> {
    if (!this.transport.getImmunisationSchedule) {
      throw new Error('Active transport does not implement getImmunisationSchedule()');
    }
    return this.transport.getImmunisationSchedule();
  }

  /**
   * Submits PHI-free clinical feedback to `POST /v1/feedback`.
   *
   * @param input - Validated PHI-free feedback payload.
   * @returns Accepted feedback ticket reference and triage status.
   */
  public submitFeedback(input: SubmitEmbedFeedbackInput): Promise<SubmitEmbedFeedbackResult> {
    if (!this.transport.submitFeedback) {
      throw new Error('Active transport does not implement submitFeedback()');
    }
    return this.transport.submitFeedback(input);
  }

  /**
   * Evaluates ABO and RhD blood component compatibility via `POST /v1/blood/compatibility`.
   *
   * @param input - Component type, donor blood group, recipient group (or `null`), and optional maternal group for infants under 4 months.
   * @returns Compatibility verdict, emergency-release flag, crossmatch requirement, safety alerts, and citations.
   */
  public evaluateBloodCompatibility(
    input: BloodCompatibilityEvaluationInput,
  ): Promise<BloodCompatibilityEvaluationResult> {
    if (!this.transport.evaluateBloodCompatibility) {
      throw new Error('Active transport does not implement evaluateBloodCompatibility()');
    }
    return this.transport.evaluateBloodCompatibility(input);
  }

  /**
   * Evaluates PEWS, NEWS2, or MEOWS early-warning scores via `POST /v1/early-warning/evaluate`.
   *
   * @param input - Optional explicit scale, age/pregnancy context, and vital signs reading.
   * @returns Score, component breakdown, risk tier, escalation guidance, alerts, and citations.
   */
  public evaluateEarlyWarning(
    input: EarlyWarningEvaluationInput,
  ): Promise<EarlyWarningEvaluationResult> {
    if (!this.transport.evaluateEarlyWarning) {
      throw new Error('Active transport does not implement evaluateEarlyWarning()');
    }
    return this.transport.evaluateEarlyWarning(input);
  }

  /**
   * Evaluates WHO Labour Care Guide alerts and PPH thresholds via `POST /v1/labour-care-guide/evaluate`.
   *
   * @param input - Intrapartum observations and optional blood-loss estimate.
   * @returns Typed alerts, formatted labels, urgent flags, dilation stall flag, and PPH assessment.
   */
  public evaluateLabourCareGuide(
    input: LabourCareGuideEvaluationInput,
  ): Promise<LabourCareGuideEvaluationResult> {
    if (!this.transport.evaluateLabourCareGuide) {
      throw new Error('Active transport does not implement evaluateLabourCareGuide()');
    }
    return this.transport.evaluateLabourCareGuide(input);
  }

  /**
   * Checks proposed medication orders against dosing, allergy, renal, pregnancy,
   * and duplicate/interaction safety rules via `POST /v1/prescribing/check-safety`.
   *
   * @param input - De-identified proposed orders, patient biometrics, allergies, and active meds.
   * @returns Deterministic safety alerts, citations, and applied facility overrides.
   */
  public checkPrescribingSafety(
    input: PrescribingSafetyCheckInput,
  ): Promise<PrescribingSafetyCheckResult> {
    if (!this.transport.checkPrescribingSafety) {
      throw new Error('Active transport does not implement checkPrescribingSafety()');
    }
    return this.transport.checkPrescribingSafety(input);
  }

  /**
   * Deterministically validates code syntax and active bundle membership via `POST /v1/terminology/validate-code`.
   *
   * @param input - Target terminology system and candidate code string.
   * @returns Syntax verdict, bundle membership, licensing status, and SNOMED GPS attribution notice when required.
   */
  public validateTerminologyCode(
    input: TerminologyValidateCodeInput,
  ): Promise<TerminologyValidateCodeResult> {
    if (!this.transport.validateTerminologyCode) {
      throw new Error('Active transport does not implement validateTerminologyCode()');
    }
    return this.transport.validateTerminologyCode(input);
  }

  /**
   * Looks up a licensed code and preferred term via `POST /v1/terminology/lookup`.
   *
   * @param input - Target terminology system and code.
   * @returns Preferred term, licensed crosswalk mappings, and attribution metadata.
   */
  public lookupTerminologyCode(input: TerminologyLookupInput): Promise<TerminologyLookupResult> {
    if (!this.transport.lookupTerminologyCode) {
      throw new Error('Active transport does not implement lookupTerminologyCode()');
    }
    return this.transport.lookupTerminologyCode(input);
  }

  /**
   * Translates a licensed clinical code across SNOMED CT, LOINC, ICD-11, and RxNorm via `POST /v1/terminology/translate`.
   *
   * @param input - Source system, code, and optional target system filter.
   * @returns Matched licensed crosswalk terms and suppressed system list.
   */
  public translateTerminologyCode(
    input: TerminologyTranslateInput,
  ): Promise<TerminologyTranslateResult> {
    if (!this.transport.translateTerminologyCode) {
      throw new Error('Active transport does not implement translateTerminologyCode()');
    }
    return this.transport.translateTerminologyCode(input);
  }

  /**
   * Normalizes messy local clinical labels into ontology-verified standard codes via `POST /v1/terminology/normalize`.
   *
   * @param input - Raw clinical term, optional domain filter, and result cap.
   * @returns Verified candidate concepts with confidence and human-review flag.
   */
  public normalizeClinicalTerm(
    input: TerminologyNormalizeInput,
  ): Promise<TerminologyNormalizeResult> {
    if (!this.transport.normalizeClinicalTerm) {
      throw new Error('Active transport does not implement normalizeClinicalTerm()');
    }
    return this.transport.normalizeClinicalTerm(input);
  }

  /**
   * Evaluates a de-identified FHIR R4 Bundle or Parameters resource via `POST /v1/fhir/$evaluate`.
   *
   * @param input - De-identified FHIR R4 Bundle or Parameters JSON object.
   * @returns Valid FHIR R4 collection Bundle with GuidanceResponse, DetectedIssue, Observation, and optional CDS Hooks cards.
   */
  public evaluateFhirBundle(input: FhirEvaluateInput): Promise<FhirEvaluateResult> {
    if (!this.transport.evaluateFhirBundle) {
      throw new Error('Active transport does not implement evaluateFhirBundle()');
    }
    return this.transport.evaluateFhirBundle(input);
  }

  /**
   * Generates a guideline-anchored caregiver urgent-return sheet via `POST /v1/caregiver-sheet/generate`.
   *
   * @param input - Compiled playbook slug, optional age group, locale, and facility footer.
   * @returns Structured danger signs, printable HTML, Markdown, citations, and governance disclaimer.
   */
  public generateCaregiverReturnSheet(
    input: CaregiverReturnSheetInput,
  ): Promise<CaregiverReturnSheetResult> {
    if (!this.transport.generateCaregiverReturnSheet) {
      throw new Error('Active transport does not implement generateCaregiverReturnSheet()');
    }
    return this.transport.generateCaregiverReturnSheet(input);
  }

  /**
   * Issues a signed encrypted offline medical content envelope via `POST /v1/bundle/envelope`.
   *
   * @returns Signed AES-256-GCM encrypted bundle envelope metadata and ciphertext.
   */
  public requestBundleEnvelope(): Promise<SignedBundleEnvelopeResult> {
    if (!this.transport.requestBundleEnvelope) {
      throw new Error('Active transport does not implement requestBundleEnvelope()');
    }
    return this.transport.requestBundleEnvelope();
  }

  /**
   * Invokes a CDS Hooks 2.0 service at the gateway origin root (`POST /cds-services/:serviceId`).
   *
   * @param serviceId - Target CDS Hooks service identifier.
   * @param input - CDS Hooks request context.
   * @returns Ordered CDS Hooks cards.
   */
  public invokeCdsHook(
    serviceId: string,
    input: CdsHookRequestInput,
  ): Promise<CdsHookResponseResult> {
    if (!this.transport.invokeCdsHook) {
      throw new Error('Active transport does not implement invokeCdsHook()');
    }
    return this.transport.invokeCdsHook(serviceId, input);
  }

  /**
   * Emits a non-billed zero-PHI embed lifecycle or interaction beacon to
   * `POST /v1/embeds/telemetry` when backed by {@link HttpClinicalTransport}.
   *
   * @param input - Embed telemetry event payload.
   * @returns Acknowledgement envelope `{ accepted: true }`.
   */
  public sendEmbedTelemetry(input: EmbedTelemetryInput): Promise<{ accepted: boolean }> {
    if (this.transport instanceof HttpClinicalTransport) {
      return this.transport.sendEmbedTelemetry(input);
    }
    return Promise.resolve({ accepted: false });
  }
}

/**
 * Factory helper returning a configured {@link CrosdatClient}.
 *
 * @param options - HTTP gateway configuration or custom transport wrapper.
 * @returns Ready-to-use `CrosdatClient` instance.
 */
export function createCrosdatClient(
  options: HttpClinicalTransportOptions | { transport: ClinicalTransport },
): CrosdatClient {
  return new CrosdatClient(options);
}
