/**
 * Sound Effects Module — Web Audio API
 * Lightweight synthetic sounds for UI interactions (no audio files)
 * Persists mute preference in localStorage
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'abdohany_sound_muted';
  const DEFAULT_VOLUME = 0.3;

  let audioContext = null;
  let isMuted = false;
  let masterGain = null;

  /**
   * Initialize AudioContext on first user interaction
   */
  function ensureAudioContext() {
    if (!audioContext) {
      audioContext = new (window.AudioContext || window.webkitAudioContext)();
      masterGain = audioContext.createGain();
      masterGain.gain.value = DEFAULT_VOLUME;
      masterGain.connect(audioContext.destination);
    }
    // Resume context if suspended (browser policy)
    if (audioContext.state === 'suspended') {
      audioContext.resume();
    }
  }

  /**
   * Load mute preference from localStorage
   */
  function loadMutePreference() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      isMuted = stored === 'true';
    } catch (e) {
      isMuted = false;
    }
    return isMuted;
  }

  /**
   * Save mute preference to localStorage
   */
  function saveMutePreference(muted) {
    try {
      localStorage.setItem(STORAGE_KEY, muted.toString());
    } catch (e) {
      // Ignore storage errors
    }
  }

  /**
   * Play a tone with envelope
   * @param {number} frequency - Frequency in Hz
   * @param {number} duration - Duration in seconds
   * @param {string} type - Oscillator type: 'sine', 'square', 'triangle', 'sawtooth'
   * @param {Object} envelope - {attack, decay, sustain, release} in seconds
   * @param {number} volume - Volume multiplier (0-1)
   */
  function playTone(frequency, duration, type = 'sine', envelope = {}, volume = 1) {
    ensureAudioContext();
    if (isMuted || !audioContext) return;

    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    oscillator.type = type;
    oscillator.frequency.value = frequency;

    // Connect: oscillator -> gainNode -> masterGain -> destination
    oscillator.connect(gainNode);
    gainNode.connect(masterGain);

    const now = audioContext.currentTime;
    const attack = envelope.attack || 0.01;
    const decay = envelope.decay || 0.1;
    const sustain = envelope.sustain !== undefined ? envelope.sustain : 0.3;
    const release = envelope.release || 0.1;

    // ADSR envelope
    gainNode.gain.setValueAtTime(0, now);
    gainNode.gain.linearRampToValueAtTime(volume, now + attack);
    gainNode.gain.linearRampToValueAtTime(volume * sustain, now + attack + decay);
    gainNode.gain.setValueAtTime(volume * sustain, now + duration - release);
    gainNode.gain.linearRampToValueAtTime(0, now + duration);

    oscillator.start(now);
    oscillator.stop(now + duration);
  }

  /**
   * Play a sequence of tones (arpeggio/fanfare)
   * @param {Array} notes - Array of {frequency, duration, delay, type, volume}
   */
  function playSequence(notes) {
    ensureAudioContext();
    if (isMuted || !audioContext) return;
    const now = audioContext.currentTime;

    notes.forEach(note => {
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();

      oscillator.type = note.type || 'sine';
      oscillator.frequency.value = note.frequency;

      oscillator.connect(gainNode);
      gainNode.connect(masterGain);

      const startTime = now + (note.delay || 0);
      const duration = note.duration || 0.1;
      const attack = note.attack || 0.01;
      const release = note.release || 0.05;
      const volume = note.volume || 1;

      gainNode.gain.setValueAtTime(0, startTime);
      gainNode.gain.linearRampToValueAtTime(volume, startTime + attack);
      gainNode.gain.setValueAtTime(volume, startTime + duration - release);
      gainNode.gain.linearRampToValueAtTime(0, startTime + duration);

      oscillator.start(startTime);
      oscillator.stop(startTime + duration);
    });
  }

  // ============================================================
  // Sound Effect Definitions
  // ============================================================

  /**
   * Bookmark: Short positive "pop" - ascending tone
   */
  function playBookmarkSound() {
    playTone(880, 0.15, 'sine', { attack: 0.005, decay: 0.05, sustain: 0.2, release: 0.05 }, 0.4);
    // Quick second tone for "pop" feel
    setTimeout(() => playTone(1100, 0.1, 'sine', { attack: 0.005, decay: 0.03, sustain: 0.1, release: 0.03 }, 0.3), 50);
  }

  /**
   * Task Complete: Satisfying "chime" - major chord arpeggio
   */
  function playTaskCompleteSound() {
    // C major chord: C4 (261.63), E4 (329.63), G4 (392.00)
    playSequence([
      { frequency: 523.25, duration: 0.25, delay: 0, type: 'sine', volume: 0.35 },  // C5
      { frequency: 659.25, duration: 0.25, delay: 0.08, type: 'sine', volume: 0.35 }, // E5
      { frequency: 783.99, duration: 0.35, delay: 0.16, type: 'sine', volume: 0.4 },  // G5
    ]);
  }

  /**
   * Quiz Success: Celebratory "fanfare" - rising arpeggio
   */
  function playQuizSuccessSound() {
    // Rising major scale: C5, D5, E5, G5, C6
    playSequence([
      { frequency: 523.25, duration: 0.18, delay: 0, type: 'triangle', volume: 0.3 },
      { frequency: 587.33, duration: 0.18, delay: 0.07, type: 'triangle', volume: 0.3 },
      { frequency: 659.25, duration: 0.18, delay: 0.14, type: 'triangle', volume: 0.35 },
      { frequency: 783.99, duration: 0.18, delay: 0.21, type: 'triangle', volume: 0.35 },
      { frequency: 1046.5, duration: 0.35, delay: 0.28, type: 'sine', volume: 0.4 },
    ]);
  }

  /**
   * Error: Gentle "buzz" - dissonant low tone
   */
  function playErrorSound() {
    // Two slightly detuned low frequencies for a "buzz" effect
    playTone(180, 0.25, 'sawtooth', { attack: 0.02, decay: 0.1, sustain: 0.4, release: 0.15 }, 0.35);
    setTimeout(() => playTone(165, 0.2, 'sawtooth', { attack: 0.02, decay: 0.08, sustain: 0.3, release: 0.1 }, 0.3), 30);
  }

  /**
   * Toggle mute state
   * @returns {boolean} New mute state
   */
  function toggleMute() {
    isMuted = !isMuted;
    saveMutePreference(isMuted);
    updateMuteButton();
    return isMuted;
  }

  /**
   * Set mute state explicitly
   * @param {boolean} muted
   */
  function setMute(muted) {
    isMuted = muted;
    saveMutePreference(isMuted);
    updateMuteButton();
  }

  /**
   * Get current mute state
   * @returns {boolean}
   */
  function getMute() {
    return isMuted;
  }

  /**
   * Update mute button UI
   */
  function updateMuteButton() {
    const btn = document.getElementById('sound-toggle-btn');
    if (btn) {
      btn.setAttribute('aria-pressed', isMuted.toString());
      btn.title = isMuted ? 'تفعيل الأصوات' : 'كتم الأصوات';
      const icon = btn.querySelector('.sound-icon');
      if (icon) {
        icon.innerHTML = isMuted
          ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>'
          : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>';
      }
    }
  }

  /**
   * Initialize sound system - call on first user interaction
   */
  function init() {
    loadMutePreference();
    updateMuteButton();

    // Use event delegation for sound toggle button to ensure it always works
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('#sound-toggle-btn');
      if (btn) {
        ensureAudioContext();
        toggleMute();
      }
    });

    // Initialize audio context on first user interaction (any click)
    document.addEventListener('click', function initOnInteraction() {
      ensureAudioContext();
      document.removeEventListener('click', initOnInteraction);
    }, { once: true });
  }

  // Expose public API
  window.SoundFX = {
    init,
    playBookmark: playBookmarkSound,
    playTaskComplete: playTaskCompleteSound,
    playQuizSuccess: playQuizSuccessSound,
    playError: playErrorSound,
    toggleMute,
    setMute,
    getMute,
    updateMuteButton,
    getAudioContext: () => audioContext
  };
})();