import { EmbedModuleKind } from '@crosdat/sdk';
import { describe, expect, it, vi } from 'vitest';
import {
  applyAppearanceToElement,
  createEmbedFrameReceiver,
} from '../frame.js';
import {
  CROSDAT_EMBED_CHANNEL,
  FrameToHostMessageKind,
  consumeBootstrapFragment,
  encodeBootstrapFragment,
  mountClinicalEmbed,
  registerClinicalEmbedElement,
} from '../index.js';

describe('@crosdat/embed host, protocol, and frame bridge', () => {
  it('encodes #crosdat=... bootstrap payloads and scrubs window.location.hash upon consumption', () => {
    const fragment = encodeBootstrapFragment({
      module: EmbedModuleKind.DOSE_PRESCRIBER,
      sessionToken: 'tok_ephemeral_1',
      parentOrigin: 'https://ehr.example.org',
      channelNonce: 'nonce-xyz-1',
      appearance: {
        theme: 'neutral-clinical',
        variables: { colorPrimary: '#0f766e', density: 'compact' },
      },
      patientContext: {
        ageDays: 45,
        sex: 'MALE',
        weightKg: 4.5,
        muacCm: 11.4,
        motherHeightCm: 165,
        fatherHeightCm: 179,
        growthSeries: [
          {
            ageDays: 30,
            weightKg: 4.1,
            heightCm: 53.5,
            recordedAt: '2026-10-15T08:00:00Z',
            label: '1-month check',
          },
          {
            ageDays: 45,
            weightKg: 4.5,
            heightCm: 55.2,
            muacCm: 11.4,
            recordedAt: '2026-10-30T09:15:00Z',
          },
        ],
      },
      growthOptions: {
        initialMeasurement: 'WEIGHT_FOR_AGE',
        curveScale: 'centile',
        unitSystem: 'metric',
        caregiverMode: false,
        ageMode: 'both',
        allowExports: true,
      },
    });

    expect(fragment.startsWith('#crosdat=')).toBe(true);
    window.history.replaceState(null, '', `/embed/dose-prescriber${fragment}`);
    expect(window.location.hash).toBe(fragment);

    const consumed = consumeBootstrapFragment(window);
    expect(consumed?.module).toBe('dose-prescriber');
    expect(consumed?.sessionToken).toBe('tok_ephemeral_1');
    expect(consumed?.channelNonce).toBe('nonce-xyz-1');
    expect(consumed?.patientContext?.growthSeries).toHaveLength(2);
    expect(consumed?.growthOptions?.allowExports).toBe(true);
    expect(window.location.hash).toBe('');

    // Re-reading on the same path (e.g. React StrictMode double-mount) still returns the cached bootstrap
    expect(consumeBootstrapFragment(window)?.sessionToken).toBe('tok_ephemeral_1');

    // Navigating to another path clears lookup hit and requires a fresh #crosdat= hash
    window.history.replaceState(null, '', '/embed/growth-chart');
    expect(consumeBootstrapFragment(window)).toBeNull();
  });

  it('mounts sandboxed iframes, rejects spoofed origins/nonces, and delivers verified events', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);

    const onReady = vi.fn();
    const onClinicalOutput = vi.fn();
    const onSafetyAlert = vi.fn();
    const onFeedback = vi.fn();

    const mounted = mountClinicalEmbed(container, {
      embedBaseUrl: 'https://embed.crosdat.com',
      module: EmbedModuleKind.GROWTH_CHART,
      sessionToken: 'tok_growth_1',
      onReady,
      onClinicalOutput,
      onSafetyAlert,
      onFeedback,
    });

    expect(mounted.iframe.getAttribute('sandbox')).toBe(
      'allow-scripts allow-same-origin allow-forms',
    );
    expect(mounted.iframe.getAttribute('referrerpolicy')).toBe('no-referrer');
    expect(mounted.iframe.src).toContain('https://embed.crosdat.com/embed/growth-chart#crosdat=');

    const postSpy = vi.spyOn(mounted.iframe.contentWindow!, 'postMessage');
    mounted.updateAppearance({ theme: 'crosdat-dark' });
    expect(postSpy).not.toHaveBeenCalled();

    // Spoofed origin must be ignored
    window.dispatchEvent(
      new MessageEvent('message', {
        origin: 'https://attacker.evil.example',
        data: {
          channel: CROSDAT_EMBED_CHANNEL,
          channelNonce: mounted.channelNonce,
          kind: FrameToHostMessageKind.READY,
          module: EmbedModuleKind.GROWTH_CHART,
          heightPx: 640,
        },
      }),
    );
    expect(onReady).not.toHaveBeenCalled();

    // Spoofed nonce from right origin must also be ignored
    window.dispatchEvent(
      new MessageEvent('message', {
        origin: 'https://embed.crosdat.com',
        data: {
          channel: CROSDAT_EMBED_CHANNEL,
          channelNonce: 'wrong-nonce',
          kind: FrameToHostMessageKind.READY,
          module: EmbedModuleKind.GROWTH_CHART,
          heightPx: 640,
        },
      }),
    );
    expect(onReady).not.toHaveBeenCalled();

    // Authentic origin + matching channelNonce succeeds
    window.dispatchEvent(
      new MessageEvent('message', {
        origin: 'https://embed.crosdat.com',
        source: mounted.iframe.contentWindow,
        data: {
          channel: CROSDAT_EMBED_CHANNEL,
          channelNonce: mounted.channelNonce,
          kind: FrameToHostMessageKind.READY,
          module: EmbedModuleKind.GROWTH_CHART,
          heightPx: 640,
        },
      }),
    );
    expect(onReady).toHaveBeenCalledWith({ module: 'growth-chart', heightPx: 640 });
    expect(mounted.iframe.style.height).toBe('640px');
    expect(postSpy).toHaveBeenCalledTimes(1);
    expect(postSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        channel: CROSDAT_EMBED_CHANNEL,
        channelNonce: mounted.channelNonce,
        kind: 'UPDATE_APPEARANCE',
      }),
      'https://embed.crosdat.com',
    );

    window.dispatchEvent(
      new MessageEvent('message', {
        origin: 'https://embed.crosdat.com',
        source: mounted.iframe.contentWindow,
        data: {
          channel: CROSDAT_EMBED_CHANNEL,
          channelNonce: mounted.channelNonce,
          kind: FrameToHostMessageKind.CLINICAL_OUTPUT,
          module: EmbedModuleKind.GROWTH_CHART,
          payload: { zScore: -2.4 },
        },
      }),
    );
    expect(onClinicalOutput).toHaveBeenCalledWith({ zScore: -2.4 });

    const feedbackEvent = {
      module: EmbedModuleKind.GROWTH_CHART,
      category: 'USABILITY',
      reasonCode: 'CHART_LEGEND',
      surfaceKey: 'growth-chart',
      targetKey: 'WEIGHT_FOR_AGE',
      ticketRef: 'FBK-101',
    };
    window.dispatchEvent(
      new MessageEvent('message', {
        origin: 'https://embed.crosdat.com',
        source: mounted.iframe.contentWindow,
        data: {
          channel: CROSDAT_EMBED_CHANNEL,
          channelNonce: mounted.channelNonce,
          kind: FrameToHostMessageKind.FEEDBACK,
          event: feedbackEvent,
        },
      }),
    );
    expect(onFeedback).toHaveBeenCalledWith(feedbackEvent);

    mounted.updateGrowthOptions({ curveScale: 'sd', allowExports: true });
    expect(postSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        channel: CROSDAT_EMBED_CHANNEL,
        channelNonce: mounted.channelNonce,
        kind: 'UPDATE_GROWTH_OPTIONS',
        growthOptions: { curveScale: 'sd', allowExports: true },
      }),
      'https://embed.crosdat.com',
    );

    mounted.unmount();
    expect(container.querySelector('iframe')).toBeNull();
    container.remove();
  });

  it('applies CSS tokens on the frame root and handles host updates inside createEmbedFrameReceiver', () => {
    const root = document.createElement('div');
    applyAppearanceToElement(root, {
      theme: 'crosdat-dark',
      variables: {
        colorPrimary: '#2563eb',
        borderRadius: '8px',
        density: 'touch',
      },
    });
    expect(root.dataset.crosdatTheme).toBe('crosdat-dark');
    expect(root.dataset.crosdatDensity).toBe('touch');
    expect(root.style.getPropertyValue('--crosdat-color-primary')).toBe('#2563eb');
    expect(root.style.getPropertyValue('--crosdat-radius')).toBe('8px');

    const fragment = encodeBootstrapFragment({
      module: EmbedModuleKind.NEONATAL_TPN,
      sessionToken: 'tok_tpn',
      parentOrigin: 'https://portal.example.org',
      channelNonce: 'frame-nonce-42',
    });
    window.history.replaceState(null, '', `/embed/neonatal-tpn${fragment}`);

    const onContextChange = vi.fn();
    const onGrowthOptionsChange = vi.fn();
    const receiver = createEmbedFrameReceiver({
      frameWindow: window,
      onContextChange,
      onGrowthOptionsChange,
    });
    expect(receiver.bootstrap?.module).toBe('neonatal-tpn');

    window.dispatchEvent(
      new MessageEvent('message', {
        origin: 'https://portal.example.org',
        source: window.parent,
        data: {
          channel: CROSDAT_EMBED_CHANNEL,
          channelNonce: 'frame-nonce-42',
          kind: 'UPDATE_CONTEXT',
          patientContext: { ageDays: 3, sex: 'FEMALE', weightKg: 1.45 },
        },
      }),
    );
    expect(onContextChange).toHaveBeenCalledWith({
      ageDays: 3,
      sex: 'FEMALE',
      weightKg: 1.45,
    });

    window.dispatchEvent(
      new MessageEvent('message', {
        origin: 'https://portal.example.org',
        source: window.parent,
        data: {
          channel: CROSDAT_EMBED_CHANNEL,
          channelNonce: 'frame-nonce-42',
          kind: 'UPDATE_GROWTH_OPTIONS',
          growthOptions: { unitSystem: 'imperial', caregiverMode: true },
        },
      }),
    );
    expect(onGrowthOptionsChange).toHaveBeenCalledWith({
      unitSystem: 'imperial',
      caregiverMode: true,
    });
    receiver.destroy();
  });

  it('registers <crosdat-clinical-embed> idempotently and mounts when required attributes exist', () => {
    registerClinicalEmbedElement();
    registerClinicalEmbedElement();
    const el = document.createElement('crosdat-clinical-embed');
    el.setAttribute('embed-base-url', 'https://embed.crosdat.com');
    el.setAttribute('module', 'clinical-calculators');
    el.setAttribute('session-token', 'tok_wc_1');
    el.setAttribute('target-slug', 'apgar');
    el.setAttribute('hide-feedback', 'true');
    el.setAttribute('growth-options', JSON.stringify({ allowExports: true, curveScale: 'centile' }));
    document.body.appendChild(el);

    const iframe = el.querySelector('iframe');
    expect(iframe).not.toBeNull();
    expect(iframe?.src).toContain('https://embed.crosdat.com/embed/clinical-calculators#crosdat=');

    const feedbackListener = vi.fn();
    el.addEventListener('crosdat:feedback', (e) => {
      feedbackListener((e as CustomEvent).detail);
    });

    const hashPart = iframe!.src.slice(iframe!.src.indexOf('#crosdat='));
    window.history.replaceState(null, '', `/embed/clinical-calculators${hashPart}`);
    const decoded = consumeBootstrapFragment(window);
    expect(decoded?.appearance?.hideFeedback).toBe(true);
    expect(decoded?.growthOptions).toEqual({ allowExports: true, curveScale: 'centile' });

    const wcFeedback = {
      module: EmbedModuleKind.CLINICAL_CALCULATORS,
      category: 'CLINICAL_ACCURACY',
      reasonCode: 'THRESHOLD_NOTE',
      surfaceKey: 'clinical-calculators',
      targetKey: 'apgar',
      ticketRef: 'FBK-WC-1',
    };
    window.dispatchEvent(
      new MessageEvent('message', {
        origin: 'https://embed.crosdat.com',
        source: iframe!.contentWindow,
        data: {
          channel: CROSDAT_EMBED_CHANNEL,
          channelNonce: decoded!.channelNonce,
          kind: FrameToHostMessageKind.FEEDBACK,
          event: wcFeedback,
        },
      }),
    );
    expect(feedbackListener).toHaveBeenCalledWith(wcFeedback);

    el.remove();
    expect(el.querySelector('iframe')).toBeNull();
  });

  it('propagates ClinicalAiHostOptions through MountClinicalEmbedOptions into the #crosdat bootstrap payload', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);

    const mounted = mountClinicalEmbed(container, {
      embedBaseUrl: 'https://embed.crosdat.com',
      module: EmbedModuleKind.EVIDENCE_ASK,
      sessionToken: 'tok_evidence_1',
      ai: {
        mode: 'host-callbacks',
        voiceEnabled: true,
        ambientEnabled: false,
      },
    });

    expect(mounted.iframe.src).toContain('https://embed.crosdat.com/embed/evidence-ask#crosdat=');
    const hashPart = mounted.iframe.src.slice(mounted.iframe.src.indexOf('#crosdat='));
    window.history.replaceState(null, '', `/embed/evidence-ask${hashPart}`);
    const decoded = consumeBootstrapFragment(window);
    expect(decoded?.module).toBe('evidence-ask');
    expect(decoded?.ai).toEqual({
      mode: 'host-callbacks',
      voiceEnabled: true,
      ambientEnabled: false,
    });

    mounted.unmount();
    container.remove();
  });

  it('defaults embedBaseUrl to https://embed.crosdat.com and normalizes /embed/<module> without duplicating /embed', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);

    const mounted = mountClinicalEmbed(container, {
      module: EmbedModuleKind.DOSE_PRESCRIBER,
      sessionToken: 'tok_default_url',
    });
    expect(mounted.iframe.src).toContain('https://embed.crosdat.com/embed/dose-prescriber#crosdat=');
    mounted.unmount();

    const withSuffix = mountClinicalEmbed(container, {
      embedBaseUrl: 'https://embed.crosdat.com/embed/',
      module: EmbedModuleKind.DOSE_PRESCRIBER,
      sessionToken: 'tok_suffix_url',
    });
    expect(withSuffix.iframe.src).toContain('https://embed.crosdat.com/embed/dose-prescriber#crosdat=');
    expect(withSuffix.iframe.src).not.toContain('/embed/embed/');
    withSuffix.unmount();
    container.remove();
  });

  it('mounts blood-compatibility and scan-viewer modules with bootstrap fragments', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);

    const blood = mountClinicalEmbed(container, {
      embedBaseUrl: 'https://embed.crosdat.com',
      module: EmbedModuleKind.BLOOD_COMPATIBILITY,
      sessionToken: 'tok_blood',
      targetSlug: 'RED_CELLS',
    });
    expect(blood.iframe.src).toContain('https://embed.crosdat.com/embed/blood-compatibility#crosdat=');
    blood.unmount();

    const scan = mountClinicalEmbed(container, {
      embedBaseUrl: 'https://embed.crosdat.com',
      module: EmbedModuleKind.SCAN_VIEWER,
      sessionToken: 'tok_scan',
      targetSlug: 'CT',
    });
    expect(scan.iframe.src).toContain('https://embed.crosdat.com/embed/scan-viewer#crosdat=');
    scan.unmount();
    container.remove();
  });

  it('supports caregiver-return-sheet and JSON attributes / property setters on CrosdatClinicalEmbedElement', () => {
    registerClinicalEmbedElement();
    const el = document.createElement('crosdat-clinical-embed') as HTMLElement & {
      patientContext?: Record<string, unknown>;
      facilityOverrides?: Record<string, unknown>;
      ai?: Record<string, unknown>;
    };
    const errors: Array<{ code?: string }> = [];
    el.addEventListener('crosdat:error', (evt) => {
      errors.push((evt as CustomEvent<{ code?: string }>).detail);
    });
    el.setAttribute('embed-base-url', 'https://embed.crosdat.com');
    el.setAttribute('module', EmbedModuleKind.CAREGIVER_RETURN_SHEET);
    el.setAttribute('session-token', 'tok_cg_1');
    el.setAttribute('patient-context', JSON.stringify({ ageDays: 400, sex: 'MALE', weightKg: 10 }));
    el.setAttribute('facility-overrides', '{not-json');
    el.setAttribute('ai', JSON.stringify({ mode: 'disabled' }));

    document.body.appendChild(el);
    expect(errors.filter((e) => e.code === 'INVALID_JSON_ATTRIBUTE')).toHaveLength(1);

    const iframe = el.querySelector('iframe');
    expect(iframe).not.toBeNull();
    expect(iframe!.src).toContain('https://embed.crosdat.com/embed/caregiver-return-sheet#crosdat=');

    const hashPart = iframe!.src.slice(iframe!.src.indexOf('#crosdat='));
    window.history.replaceState(null, '', `/embed/caregiver-return-sheet${hashPart}`);
    const decoded = consumeBootstrapFragment(window);
    expect(decoded?.patientContext).toEqual({ ageDays: 400, sex: 'MALE', weightKg: 10 });
    expect(decoded?.ai).toEqual({ mode: 'disabled' });

    const postSpy = vi.spyOn(iframe!.contentWindow!, 'postMessage');
    el.patientContext = { ageDays: 500, sex: 'FEMALE', weightKg: 12 };
    el.facilityOverrides = { facilityId: 'fac-live' };
    // Before READY handshake, messages remain queued (not posted yet).
    expect(postSpy).not.toHaveBeenCalled();

    window.dispatchEvent(
      new MessageEvent('message', {
        origin: 'https://embed.crosdat.com',
        source: iframe!.contentWindow,
        data: {
          channel: CROSDAT_EMBED_CHANNEL,
          channelNonce: decoded!.channelNonce,
          kind: FrameToHostMessageKind.READY,
          module: EmbedModuleKind.CAREGIVER_RETURN_SHEET,
          heightPx: 520,
        },
      }),
    );

    expect(postSpy).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'UPDATE_CONTEXT' }),
      'https://embed.crosdat.com',
    );
    expect(postSpy).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'UPDATE_FACILITY_OVERRIDES' }),
      'https://embed.crosdat.com',
    );

    postSpy.mockClear();
    el.setAttribute('patient-context', JSON.stringify({ ageDays: 700, sex: 'MALE', weightKg: 14 }));
    el.setAttribute('facility-overrides', JSON.stringify({ facilityId: 'fac-attr' }));
    expect(postSpy).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'UPDATE_CONTEXT' }),
      'https://embed.crosdat.com',
    );
    expect(postSpy).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'UPDATE_FACILITY_OVERRIDES' }),
      'https://embed.crosdat.com',
    );

    const prevIframe = el.querySelector('iframe');
    el.ai = { mode: 'crosdat-cloud' };
    expect(el.querySelector('iframe')).not.toBe(prevIframe);

    const preMountEl = document.createElement('crosdat-clinical-embed') as HTMLElement & {
      patientContext?: Record<string, unknown>;
      facilityOverrides?: Record<string, unknown>;
      ai?: Record<string, unknown>;
    };
    preMountEl.patientContext = { ageDays: 90, sex: 'FEMALE', weightKg: 5.4 };
    preMountEl.facilityOverrides = { facilityId: 'fac-pre' };
    preMountEl.ai = { mode: 'disabled' };
    preMountEl.setAttribute('embed-base-url', 'https://embed.crosdat.com');
    preMountEl.setAttribute('module', EmbedModuleKind.CAREGIVER_RETURN_SHEET);
    preMountEl.setAttribute('session-token', 'tok_cg_pre');
    document.body.appendChild(preMountEl);
    const preIframe = preMountEl.querySelector('iframe');
    expect(preIframe).not.toBeNull();
    const preHash = preIframe!.src.slice(preIframe!.src.indexOf('#crosdat='));
    window.history.replaceState(null, '', `/embed/caregiver-return-sheet${preHash}`);
    const preDecoded = consumeBootstrapFragment(window);
    expect(preDecoded?.patientContext).toEqual({ ageDays: 90, sex: 'FEMALE', weightKg: 5.4 });
    expect(preDecoded?.facilityOverrides).toEqual({ facilityId: 'fac-pre' });
    expect(preDecoded?.ai).toEqual({ mode: 'disabled' });

    el.remove();
    preMountEl.remove();
  });

  it('propagates loadMs from notifyReady to host onReady', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const onReady = vi.fn();
    const mounted = mountClinicalEmbed(container, {
      embedBaseUrl: 'https://embed.crosdat.com',
      module: EmbedModuleKind.DOSE_PRESCRIBER,
      sessionToken: 'tok_ready_ms',
      onReady,
    });
    window.dispatchEvent(
      new MessageEvent('message', {
        origin: 'https://embed.crosdat.com',
        source: mounted.iframe.contentWindow,
        data: {
          channel: CROSDAT_EMBED_CHANNEL,
          channelNonce: mounted.channelNonce,
          kind: FrameToHostMessageKind.READY,
          module: EmbedModuleKind.DOSE_PRESCRIBER,
          heightPx: 540,
          loadMs: 215,
        },
      }),
    );
    expect(onReady).toHaveBeenCalledWith({
      module: EmbedModuleKind.DOSE_PRESCRIBER,
      heightPx: 540,
      loadMs: 215,
    });
    mounted.unmount();
    container.remove();
  });

  it('sets iframe allow="microphone" only when allowMicrophone is opted in', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);

    const defaultEmbed = mountClinicalEmbed(container, {
      module: EmbedModuleKind.CLERKING,
      sessionToken: 'tok_mic_default',
    });
    expect(defaultEmbed.iframe.getAttribute('allow')).toBeNull();
    defaultEmbed.unmount();

    const micEmbed = mountClinicalEmbed(container, {
      module: EmbedModuleKind.CLERKING,
      sessionToken: 'tok_mic_opt_in',
      allowMicrophone: true,
    });
    expect(micEmbed.iframe.getAttribute('allow')).toBe('microphone');
    micEmbed.unmount();

    const el = document.createElement('crosdat-clinical-embed');
    el.setAttribute('module', EmbedModuleKind.CLERKING);
    el.setAttribute('session-token', 'tok_mic_attr');
    document.body.appendChild(el);
    expect(el.querySelector('iframe')?.getAttribute('allow')).toBeNull();

    el.setAttribute('allow-microphone', '');
    expect(el.querySelector('iframe')?.getAttribute('allow')).toBe('microphone');

    el.setAttribute('allow-microphone', 'false');
    expect(el.querySelector('iframe')?.getAttribute('allow')).toBeNull();

    el.remove();
    container.remove();
  });
});
