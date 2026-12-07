const SOUND_PREF_KEY = 'evntra_notif_sound_enabled';

let sharedAudioCtx = null;
let unlockListenersAttached = false;
let lastNotificationSoundAt = 0;

const getAudioContext = () => {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  return sharedAudioCtx;
};

export const isNotificationSoundEnabled = () => {
  if (typeof window === 'undefined') return true;
  try {
    const saved = localStorage.getItem(SOUND_PREF_KEY);
    return saved === null ? true : saved === 'true';
  } catch {
    return true;
  }
};

export const setNotificationSoundEnabled = (enabled) => {
  if (typeof window === 'undefined') return Boolean(enabled);
  const val = Boolean(enabled);
  try {
    localStorage.setItem(SOUND_PREF_KEY, String(val));
  } catch {
    // Ignore storage quota errors
  }
  return val;
};

export const unlockNotificationAudio = async () => {
  const ctx = getAudioContext();
  if (!ctx) return null;
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      // Browser requires user gesture
    }
  }
  return ctx;
};

export const initNotificationAudioUnlock = () => {
  if (typeof window === 'undefined' || unlockListenersAttached) return;
  unlockListenersAttached = true;

  const unlock = () => {
    unlockNotificationAudio();
  };

  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
};

const playToneSequence = async (notes) => {
  if (!isNotificationSoundEnabled()) return false;
  const ctx = await unlockNotificationAudio();
  if (!ctx || ctx.state !== 'running') return false;

  const now = ctx.currentTime;
  for (const note of notes) {
    const start = now + (note.delay || 0);
    const duration = note.duration || 0.18;
    const peakGain = note.gain || 0.12;

    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();

    osc.type = note.type || 'sine';
    osc.frequency.setValueAtTime(note.freq, start);

    gainNode.gain.setValueAtTime(0.0001, start);
    gainNode.gain.exponentialRampToValueAtTime(peakGain, start + 0.015);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc.connect(gainNode);
    gainNode.connect(ctx.destination);

    osc.start(start);
    osc.stop(start + duration + 0.02);
  }
  return true;
};

// Crisp ascending bell alert for new student registrations on Owner Portal
export const playBookingNotificationSound = async ({ force = false } = {}) => {
  const nowMs = Date.now();
  if (!force && nowMs - lastNotificationSoundAt < 500) {
    return false;
  }
  lastNotificationSoundAt = nowMs;

  return playToneSequence([
    { freq: 880, delay: 0, duration: 0.16, gain: 0.13, type: 'triangle' },
    { freq: 1318.51, delay: 0.1, duration: 0.24, gain: 0.14, type: 'sine' },
    { freq: 1760, delay: 0.2, duration: 0.28, gain: 0.08, type: 'sine' }
  ]);
};

// Confirmation chime played for the student when their pass is issued
export const playRegistrationSuccessSound = async () => {
  return playToneSequence([
    { freq: 523.25, delay: 0, duration: 0.13, gain: 0.1, type: 'sine' },
    { freq: 659.25, delay: 0.08, duration: 0.15, gain: 0.1, type: 'sine' },
    { freq: 783.99, delay: 0.16, duration: 0.25, gain: 0.12, type: 'triangle' }
  ]);
};
