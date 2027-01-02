import type {
  AppearanceConfig,
  ClinicalAiHostOptions,
  ClinicalFeedbackEvent,
  ClinicalSafetyAlert,
  EmbedModuleKind,
  FacilityClinicalOverridesInput,
  GrowthChartEmbedOptions,
  PatientClinicalContext,
  SanitizedAnalyticsEvent,
} from '@crosdat/sdk';
import {
  CROSDAT_EMBED_CHANNEL,
  FrameToHostMessageKind,
  HostToFrameMessageKind,
  encodeBootstrapFragment,
  type FrameToHostMessage,
  type HostToFrameMessage,
} from './protocol.js';

/**
 * Public commercial runtime embed host URL for crosdat UI embeds.
 */
export const DEFAULT_EMBED_BASE_URL = 'https://embed.crosdat.com' as const;

/**
 * Options passed to {@link mountClinicalEmbed} when mounting a crosdat runtime
 * clinical UI inside any DOM container.
 */
export interface MountClinicalEmbedOptions {
  /** Base runtime embed host URL where `/embed/<module>` routes are served (defaults to `https://embed.crosdat.com`). */
  embedBaseUrl?: string;
  /** Module to mount (`growth-chart`, `clerking`, `dose-prescriber`, etc.). */
  module: EmbedModuleKind;
  /** Short-lived browser session token minted via `CrosdatClient.createEmbedSession`. */
  sessionToken: string;
  /** Optional calculator, playbook, or context slug. */
  targetSlug?: string;
  /** Optional API gateway base URL override (`https://api.crosdat.com/api/v1`). */
  apiBaseUrl?: string;
  /** Optional host AI integration options (`crosdat-cloud`, `custom-endpoint`, `host-callbacks`, or `disabled`). */
  ai?: ClinicalAiHostOptions;
  /** Opt-in flag permitting microphone capture (`allow="microphone"`) inside the embed iframe for voice or ambient clerking. Defaults to `false`. */
  allowMicrophone?: boolean;
  /** Optional visual customisation tokens, theme preset, and white-label flag. */
  appearance?: AppearanceConfig;
  /** Optional de-identified patient biological context. */
  patientContext?: PatientClinicalContext;
  /** Optional hospital-local formulary, substitution, and lab overrides. */
  facilityOverrides?: FacilityClinicalOverridesInput;
  /** Optional growth-chart display and export options. */
  growthOptions?: GrowthChartEmbedOptions;
  /** Accessible `title` attribute applied to the `<iframe>` element. */
  iframeTitle?: string;
  /** Minimum iframe height in pixels before first resize event (default `420`). */
  minHeightPx?: number;
  /** Fired once the runtime module inside the frame completes initialization. */
  onReady?: (info: { module: EmbedModuleKind; heightPx: number; loadMs?: number }) => void;
  /** Fired whenever the embedded module produces a clinical output or save action. */
  onClinicalOutput?: (payload: unknown) => void;
  /** Fired whenever a clinical safety or danger-sign alert triggers. */
  onSafetyAlert?: (alert: ClinicalSafetyAlert) => void;
  /** Fired for PHI-sanitized UI analytics events when telemetry is enabled. */
  onAnalyticsEvent?: (event: SanitizedAnalyticsEvent) => void;
  /** Fired whenever a clinician submits PHI-free clinical feedback inside the embed. */
  onFeedback?: (event: ClinicalFeedbackEvent) => void;
  /** Fired when the embedded module reports an error. */
  onError?: (error: { code: string; message: string }) => void;
}

/**
 * Imperative controller returned by {@link mountClinicalEmbed}.
 */
export interface MountedClinicalEmbed {
  /** Underlying `HTMLIFrameElement` mounted inside the target container. */
  readonly iframe: HTMLIFrameElement;
  /** Cryptographic nonce uniquely binding this parent<->iframe channel. */
  readonly channelNonce: string;
  /** Pushes updated appearance tokens into the live frame without reloading. */
  updateAppearance(appearance: AppearanceConfig): void;
  /** Pushes updated de-identified patient context into the live frame. */
  updatePatientContext(patientContext: PatientClinicalContext): void;
  /** Pushes updated hospital-local clinical overrides into the live frame. */
  updateFacilityOverrides(facilityOverrides: FacilityClinicalOverridesInput): void;
  /** Pushes updated growth-chart display and export options into the live frame. */
  updateGrowthOptions(growthOptions: GrowthChartEmbedOptions): void;
  /** Removes event listeners and detaches the iframe from the DOM. */
  unmount(): void;
}

function generateNonce(): string {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }
  if (globalThis.crypto?.getRandomValues) {
    const bytes = new Uint8Array(16);
    globalThis.crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  throw new Error('Secure random generator unavailable for embed channel nonce.');
}

/**
 * Mounts a sandboxed, auto-resizing crosdat runtime clinical UI iframe inside
 * `container`, authenticating via zero-cookie `#fragment` bootstrap and
 * enforcing strict `origin` + `channelNonce` verification on `postMessage`.
 *
 * @param container - Host DOM element into which the iframe is appended.
 * @param options - Module, credentials, initial context, appearance, and callbacks.
 * @returns Controller handle for live updates and deterministic cleanup.
 */
export function mountClinicalEmbed(
  container: HTMLElement,
  options: MountClinicalEmbedOptions,
): MountedClinicalEmbed {
  const resolvedEmbedBaseUrl = (options.embedBaseUrl ?? DEFAULT_EMBED_BASE_URL).replace(/\/+$/g, '');
  const embedRoot = resolvedEmbedBaseUrl.endsWith('/embed')
    ? resolvedEmbedBaseUrl
    : `${resolvedEmbedBaseUrl}/embed`;
  const parsedEmbedUrl = new URL(
    `${embedRoot}/${encodeURIComponent(options.module)}`,
    globalThis.location?.origin ?? 'https://localhost',
  );
  const targetOrigin = parsedEmbedUrl.origin;
  const parentOrigin = globalThis.location?.origin ?? 'https://localhost';
  const channelNonce = generateNonce();

  const fragment = encodeBootstrapFragment({
    module: options.module,
    sessionToken: options.sessionToken,
    parentOrigin,
    channelNonce,
    appearance: options.appearance,
    patientContext: options.patientContext,
    facilityOverrides: options.facilityOverrides,
    growthOptions: options.growthOptions,
    targetSlug: options.targetSlug,
    apiBaseUrl: options.apiBaseUrl,
    ai: options.ai,
  });

  const iframe = container.ownerDocument.createElement('iframe');
  iframe.src = `${parsedEmbedUrl.toString()}${fragment}`;
  iframe.title = options.iframeTitle ?? `crosdat ${options.module}`;
  const sandboxTokens =
    options.module === 'caregiver-return-sheet'
      ? 'allow-scripts allow-same-origin allow-forms allow-modals'
      : 'allow-scripts allow-same-origin allow-forms';
  iframe.setAttribute('sandbox', sandboxTokens);
  if (options.allowMicrophone === true) {
    iframe.setAttribute('allow', 'microphone');
  }
  iframe.setAttribute('referrerpolicy', 'no-referrer');
  iframe.style.width = '100%';
  iframe.style.minHeight = `${options.minHeightPx ?? 420}px`;
  iframe.style.border = '0';
  iframe.style.display = 'block';

  type OutboundHostBody = HostToFrameMessage extends infer M
    ? M extends HostToFrameMessage
      ? Omit<M, 'channel' | 'channelNonce'>
      : never
    : never;

  let isFrameReady = false;
  const pendingOutbound = new Map<HostToFrameMessageKind, OutboundHostBody>();

  const postToFrame = (msg: OutboundHostBody): void => {
    if (!isFrameReady) {
      // Queue until READY arrives so updates emitted during initial mount never
      // hit an unnavigated about:blank iframe with a mismatched targetOrigin.
      pendingOutbound.set(msg.kind, msg);
      return;
    }
    if (!iframe.contentWindow) return;
    const envelope = {
      ...msg,
      channel: CROSDAT_EMBED_CHANNEL,
      channelNonce,
    } as HostToFrameMessage;
    iframe.contentWindow.postMessage(envelope, targetOrigin);
  };

  const onMessage = (event: MessageEvent<unknown>): void => {
    if (event.origin !== targetOrigin) return;
    if (!iframe.contentWindow || event.source !== iframe.contentWindow) return;
    if (!event.data || typeof event.data !== 'object') return;
    const data = event.data as Partial<FrameToHostMessage>;
    if (data.channel !== CROSDAT_EMBED_CHANNEL || data.channelNonce !== channelNonce) {
      return;
    }

    switch (data.kind) {
      case FrameToHostMessageKind.READY:
        isFrameReady = true;
        if (pendingOutbound.size > 0) {
          for (const queued of pendingOutbound.values()) {
            postToFrame(queued);
          }
          pendingOutbound.clear();
        }
        if (typeof data.heightPx === 'number' && data.heightPx > 0) {
          iframe.style.height = `${Math.max(data.heightPx, options.minHeightPx ?? 420)}px`;
        }
        options.onReady?.({
          module: data.module ?? options.module,
          heightPx: data.heightPx ?? (options.minHeightPx ?? 420),
          ...(typeof data.loadMs === 'number' ? { loadMs: data.loadMs } : {}),
        });
        break;
      case FrameToHostMessageKind.RESIZE:
        if (typeof data.heightPx === 'number' && data.heightPx > 0) {
          iframe.style.height = `${Math.max(data.heightPx, options.minHeightPx ?? 420)}px`;
        }
        break;
      case FrameToHostMessageKind.CLINICAL_OUTPUT:
        options.onClinicalOutput?.(data.payload);
        break;
      case FrameToHostMessageKind.SAFETY_ALERT:
        if (data.alert) options.onSafetyAlert?.(data.alert);
        break;
      case FrameToHostMessageKind.ANALYTICS_EVENT:
        if (data.event) options.onAnalyticsEvent?.(data.event);
        break;
      case FrameToHostMessageKind.FEEDBACK:
        if (data.event) options.onFeedback?.(data.event);
        break;
      case FrameToHostMessageKind.ERROR:
        options.onError?.({
          code: data.code ?? 'EMBED_RUNTIME_ERROR',
          message: data.message ?? 'crosdat embed reported an error',
        });
        break;
      default:
        break;
    }
  };

  const hostWindow = container.ownerDocument.defaultView ?? window;
  hostWindow.addEventListener('message', onMessage);
  container.appendChild(iframe);

  return {
    iframe,
    channelNonce,
    updateAppearance(appearance: AppearanceConfig): void {
      postToFrame({ kind: HostToFrameMessageKind.UPDATE_APPEARANCE, appearance });
    },
    updatePatientContext(patientContext: PatientClinicalContext): void {
      postToFrame({ kind: HostToFrameMessageKind.UPDATE_CONTEXT, patientContext });
    },
    updateFacilityOverrides(facilityOverrides: FacilityClinicalOverridesInput): void {
      postToFrame({ kind: HostToFrameMessageKind.UPDATE_FACILITY_OVERRIDES, facilityOverrides });
    },
    updateGrowthOptions(growthOptions: GrowthChartEmbedOptions): void {
      postToFrame({ kind: HostToFrameMessageKind.UPDATE_GROWTH_OPTIONS, growthOptions });
    },
    unmount(): void {
      pendingOutbound.clear();
      hostWindow.removeEventListener('message', onMessage);
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    },
  };
}

/**
 * Framework-agnostic HTML Custom Element (`<crosdat-clinical-embed>`) for
 * mounting crosdat clinical modules in plain HTML, Vue, Angular, Svelte, or PHP
 * hospital portals without React.
 */
export class CrosdatClinicalEmbedElement extends HTMLElement {
  /**
   * Lists HTML attributes observed for reactive embed updates.
   *
   * @returns Array of observed attribute names.
   */
  public static get observedAttributes(): string[] {
    return [
      'embed-base-url',
      'api-base-url',
      'module',
      'session-token',
      'target-slug',
      'theme',
      'hide-branding',
      'hide-feedback',
      'color-primary',
      'primary-color',
      'density',
      'growth-options',
      'patient-context',
      'facility-overrides',
      'ai',
      'allow-microphone',
    ];
  }

  private mounted: MountedClinicalEmbed | null = null;
  private patientContextValue: PatientClinicalContext | undefined;
  private facilityOverridesValue: FacilityClinicalOverridesInput | undefined;
  private aiValue: ClinicalAiHostOptions | undefined;
  private readonly invalidJsonAttrs = new Map<string, string>();

  /**
   * Current de-identified patient clinical context applied to the embedded module.
   *
   * @returns Active patient context object, or `undefined` when unset.
   */
  public get patientContext(): PatientClinicalContext | undefined {
    return this.patientContextValue;
  }

  /**
   * Updates the de-identified patient context and dispatches `UPDATE_CONTEXT`
   * to the mounted iframe (queued automatically until handshake readiness).
   *
   * @param value - De-identified patient clinical context, or `undefined` to clear.
   */
  public set patientContext(value: PatientClinicalContext | undefined) {
    this.patientContextValue = value;
    if (value && this.mounted) {
      this.mounted.updatePatientContext(value);
    }
  }

  /**
   * Current hospital-local facility clinical overrides applied to the embedded module.
   *
   * @returns Active facility override configuration, or `undefined` when unset.
   */
  public get facilityOverrides(): FacilityClinicalOverridesInput | undefined {
    return this.facilityOverridesValue;
  }

  /**
   * Updates facility clinical overrides and dispatches `UPDATE_FACILITY_OVERRIDES`
   * to the mounted iframe (queued automatically until handshake readiness).
   *
   * @param value - Hospital-local override configuration, or `undefined` to clear.
   */
  public set facilityOverrides(value: FacilityClinicalOverridesInput | undefined) {
    this.facilityOverridesValue = value;
    if (value && this.mounted) {
      this.mounted.updateFacilityOverrides(value);
    }
  }

  /**
   * Current host AI integration options configured on this embed element.
   *
   * @returns Active host AI options, or `undefined` when unset.
   */
  public get ai(): ClinicalAiHostOptions | undefined {
    return this.aiValue;
  }

  /**
   * Updates host AI integration options and remounts the active frame when connected.
   *
   * @param value - Host AI integration configuration, or `undefined` to clear.
   */
  public set ai(value: ClinicalAiHostOptions | undefined) {
    this.aiValue = value;
    if (this.isConnected && this.mounted) {
      this.remount();
    }
  }

  /** Connects the custom element and mounts the iframe when required attributes exist. */
  public connectedCallback(): void {
    this.remount();
  }

  /** Tears down the mounted iframe and listeners on disconnect. */
  public disconnectedCallback(): void {
    this.mounted?.unmount();
    this.mounted = null;
  }

  /**
   * Reacts to observed attribute changes.
   *
   * @param name - Changed attribute name.
   * @param oldValue - Previous attribute value, or `null` if newly added.
   * @param newValue - New attribute value, or `null` if removed.
   */
  public attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null): void {
    if (oldValue === newValue) return;
    if (name === 'growth-options' && this.mounted) {
      this.mounted.updateGrowthOptions(this.readJsonObjectAttribute<GrowthChartEmbedOptions>('growth-options') ?? {});
      return;
    }
    if (name === 'patient-context') {
      const parsed = this.readJsonObjectAttribute<PatientClinicalContext>('patient-context');
      this.patientContextValue = parsed;
      if (parsed && this.mounted) {
        this.mounted.updatePatientContext(parsed);
      }
      return;
    }
    if (name === 'facility-overrides') {
      const parsed = this.readJsonObjectAttribute<FacilityClinicalOverridesInput>('facility-overrides');
      this.facilityOverridesValue = parsed;
      if (parsed && this.mounted) {
        this.mounted.updateFacilityOverrides(parsed);
      }
      return;
    }
    if (name === 'ai') {
      this.aiValue = this.readJsonObjectAttribute<ClinicalAiHostOptions>('ai');
      if (this.isConnected && this.mounted) {
        this.remount();
      }
      return;
    }
    if (
      (name === 'theme' ||
        name === 'hide-branding' ||
        name === 'hide-feedback' ||
        name === 'color-primary' ||
        name === 'primary-color' ||
        name === 'density') &&
      this.mounted
    ) {
      this.mounted.updateAppearance(this.readAppearanceAttributes());
      return;
    }
    if (this.isConnected) {
      this.remount();
    }
  }

  private readJsonObjectAttribute<T>(attrName: string): T | undefined {
    const raw = this.getAttribute(attrName);
    if (!raw) {
      this.invalidJsonAttrs.delete(attrName);
      return undefined;
    }
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        this.invalidJsonAttrs.delete(attrName);
        return parsed as T;
      }
      if (this.invalidJsonAttrs.get(attrName) !== raw) {
        this.invalidJsonAttrs.set(attrName, raw);
        this.dispatchEvent(
          new CustomEvent('crosdat:error', {
            detail: { code: 'INVALID_JSON_ATTRIBUTE', message: `Attribute "${attrName}" must be a JSON object.` },
          }),
        );
      }
    } catch {
      if (this.invalidJsonAttrs.get(attrName) !== raw) {
        this.invalidJsonAttrs.set(attrName, raw);
        this.dispatchEvent(
          new CustomEvent('crosdat:error', {
            detail: { code: 'INVALID_JSON_ATTRIBUTE', message: `Failed to parse JSON in attribute "${attrName}".` },
          }),
        );
      }
    }
    return undefined;
  }

  private readAppearanceAttributes(): AppearanceConfig {
    const themeAttr = this.getAttribute('theme') as AppearanceConfig['theme'] | null;
    const hideBrandingAttr = this.getAttribute('hide-branding');
    const hideFeedbackAttr = this.getAttribute('hide-feedback');
    const colorPrimaryAttr = this.getAttribute('color-primary') ?? this.getAttribute('primary-color');
    const densityAttr = this.getAttribute('density') as 'compact' | 'comfortable' | 'touch' | null;
    const variables: NonNullable<AppearanceConfig['variables']> = {
      ...(colorPrimaryAttr ? { colorPrimary: colorPrimaryAttr } : {}),
      ...(densityAttr ? { density: densityAttr } : {}),
    };
    return {
      ...(themeAttr ? { theme: themeAttr } : {}),
      ...(hideBrandingAttr === 'true' || hideBrandingAttr === '' ? { hideBranding: true } : {}),
      ...(hideFeedbackAttr === 'true' || hideFeedbackAttr === ''
        ? { hideFeedback: true }
        : hideFeedbackAttr === 'false'
          ? { hideFeedback: false }
          : {}),
      ...(Object.keys(variables).length > 0 ? { variables } : {}),
    };
  }

  private remount(): void {
    this.mounted?.unmount();
    this.mounted = null;
    const embedBaseUrl = this.getAttribute('embed-base-url') ?? DEFAULT_EMBED_BASE_URL;
    const module = this.getAttribute('module') as EmbedModuleKind | null;
    const sessionToken = this.getAttribute('session-token');
    if (!module || !sessionToken) {
      return;
    }
    const patientContext =
      this.patientContextValue ??
      this.readJsonObjectAttribute<PatientClinicalContext>('patient-context');
    const facilityOverrides =
      this.facilityOverridesValue ??
      this.readJsonObjectAttribute<FacilityClinicalOverridesInput>('facility-overrides');
    const ai = this.aiValue ?? this.readJsonObjectAttribute<ClinicalAiHostOptions>('ai');
    const allowMicrophone =
      this.hasAttribute('allow-microphone') && this.getAttribute('allow-microphone') !== 'false';
    this.mounted = mountClinicalEmbed(this, {
      embedBaseUrl,
      apiBaseUrl: this.getAttribute('api-base-url') ?? undefined,
      module,
      sessionToken,
      targetSlug: this.getAttribute('target-slug') ?? undefined,
      appearance: this.readAppearanceAttributes(),
      growthOptions: this.readJsonObjectAttribute<GrowthChartEmbedOptions>('growth-options'),
      patientContext,
      facilityOverrides,
      ai,
      allowMicrophone,
      onReady: (detail) => this.dispatchEvent(new CustomEvent('crosdat:ready', { detail })),
      onClinicalOutput: (detail) =>
        this.dispatchEvent(new CustomEvent('crosdat:output', { detail })),
      onSafetyAlert: (detail) =>
        this.dispatchEvent(new CustomEvent('crosdat:alert', { detail })),
      onAnalyticsEvent: (detail) =>
        this.dispatchEvent(new CustomEvent('crosdat:analytics', { detail })),
      onFeedback: (detail) =>
        this.dispatchEvent(new CustomEvent('crosdat:feedback', { detail })),
      onError: (detail) => this.dispatchEvent(new CustomEvent('crosdat:error', { detail })),
    });
  }
}

/**
 * Registers `<crosdat-clinical-embed>` in `window.customElements` idempotently.
 *
 * @param tagName - Custom element tag name (defaults to `'crosdat-clinical-embed'`).
 */
export function registerClinicalEmbedElement(tagName = 'crosdat-clinical-embed'): void {
  if (typeof customElements === 'undefined') return;
  if (!customElements.get(tagName)) {
    customElements.define(tagName, CrosdatClinicalEmbedElement);
  }
}
