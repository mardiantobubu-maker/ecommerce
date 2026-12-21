let sharedAudioContext: AudioContext | null = null;
let activeAudioNodes: Array<{
  osc: OscillatorNode;
  gain: GainNode;
}> = [];

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    if (!sharedAudioContext || sharedAudioContext.state === "closed") {
      sharedAudioContext = new AudioCtx();
    }

    return sharedAudioContext;
  } catch {
    return null;
  }
}

export type NotificationAudioState =
  | "running"
  | "suspended"
  | "uninitialized"
  | "unsupported";

export function getNotificationAudioState(): NotificationAudioState {
  if (typeof window === "undefined") return "unsupported";
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return "unsupported";
  if (!sharedAudioContext || sharedAudioContext.state === "closed") {
    return "uninitialized";
  }
  return sharedAudioContext.state === "running" ? "running" : "suspended";
}

export function isNotificationAudioUnlocked(): boolean {
  return getNotificationAudioState() === "running";
}

/**
 * Stop any currently ringing oscillator burst immediately (e.g. when admin mutes or acknowledges).
 */
export function stopActiveNotificationAudio(): void {
  const nodes = activeAudioNodes;
  activeAudioNodes = [];
  for (const item of nodes) {
    try {
      item.gain.gain.cancelScheduledValues(0);
      item.gain.gain.setValueAtTime(0.0001, sharedAudioContext?.currentTime || 0);
    } catch {
      // Ignore gain cleanup errors
    }
    try {
      item.osc.stop();
    } catch {
      // Ignore already-stopped oscillators
    }
    try {
      item.osc.disconnect();
      item.gain.disconnect();
    } catch {
      // Ignore disconnect errors
    }
  }
}

async function ensureRunningAudioContext(): Promise<AudioContext | null> {
  const ctx = getAudioContext();
  if (!ctx) return null;

  try {
    if (ctx.state === "suspended") {
      await ctx.resume();
    }
    return ctx.state === "running" ? ctx : null;
  } catch {
    return null;
  }
}

/**
 * Unlock the shared AudioContext during a user gesture (including silent buffer priming for Safari/mobile)
 * so later realtime alerts can play sound reliably.
 */
export async function unlockNotificationAudio(): Promise<boolean> {
  const ctx = getAudioContext();
  if (!ctx) return false;

  try {
    if (ctx.state === "suspended") {
      await ctx.resume();
    }

    // Play an inaudible 1-sample buffer to permanently unlock Web Audio on strict mobile browsers
    const silentBuffer = ctx.createBuffer(1, 1, 22050);
    const source = ctx.createBufferSource();
    source.buffer = silentBuffer;
    source.connect(ctx.destination);
    source.start(0);

    return ctx.state === "running";
  } catch {
    return false;
  }
}

/**
 * Play a short two-tone notification chime via Web Audio API without external MP3 requests.
 */
export async function playNotificationChime(volume = 0.25): Promise<boolean> {
  const ctx = await ensureRunningAudioContext();
  if (!ctx) return false;

  try {
    const now = ctx.currentTime;
    const playTone = (freq: number, startOffset: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(volume, now + startOffset + 0.015);
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        now + startOffset + duration
      );
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration);
    };

    playTone(880, 0, 0.14);
    playTone(1174.66, 0.09, 0.22);
    return true;
  } catch {
    return false;
  }
}

/**
 * Play a distinct multi-note order alert ringtone via Web Audio API (intended to loop until acknowledged).
 * Returns true if audio played, or false if blocked by browser autoplay policy.
 */
export async function playOrderRingtone(volume = 0.42): Promise<boolean> {
  const ctx = await ensureRunningAudioContext();
  if (!ctx) return false;

  try {
    stopActiveNotificationAudio();

    const now = ctx.currentTime;
    const scheduledNodes: Array<{ osc: OscillatorNode; gain: GainNode }> = [];

    const playBell = (
      freq: number,
      startOffset: number,
      duration: number,
      peak = volume
    ) => {
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const gain = ctx.createGain();
      const overtoneGain = ctx.createGain();

      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now + startOffset);
      overtone.type = "sine";
      overtone.frequency.setValueAtTime(freq * 2, now + startOffset);

      overtoneGain.gain.setValueAtTime(0.28, now + startOffset);

      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(peak, now + startOffset + 0.015);
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        now + startOffset + duration
      );

      osc.connect(gain);
      overtone.connect(overtoneGain);
      overtoneGain.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + startOffset);
      overtone.start(now + startOffset);
      osc.stop(now + startOffset + duration);
      overtone.stop(now + startOffset + duration);

      scheduledNodes.push({ osc, gain }, { osc: overtone, gain: overtoneGain });
      osc.onended = () => {
        activeAudioNodes = activeAudioNodes.filter((n) => n.osc !== osc);
      };
    };

    // First bright merchant ring burst
    playBell(659.25, 0, 0.16);
    playBell(830.61, 0.11, 0.16);
    playBell(987.77, 0.22, 0.18);
    playBell(1318.51, 0.33, 0.36);

    // Second echo ring burst
    playBell(987.77, 0.72, 0.16, volume * 0.85);
    playBell(1318.51, 0.84, 0.44, volume * 0.95);

    activeAudioNodes = scheduledNodes;
    return true;
  } catch {
    return false;
  }
}
