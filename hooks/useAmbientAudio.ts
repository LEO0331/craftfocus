import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { Asset } from 'expo-asset';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import {
  AMBIENT_PREFERENCES_KEY,
  AMBIENT_SOUNDS,
  DEFAULT_AUDIO_VOLUME,
  parseAmbientPreferences,
  type AmbientSoundId,
} from '@/lib/ambientAudio';

export type AmbientPlaybackState = 'idle' | 'loading' | 'playing' | 'paused' | 'error';

type ActivePlayer = {
  sound: AmbientSoundId;
  play: () => void | Promise<void>;
  pause: () => void;
  setVolume: (volume: number) => void;
  dispose: () => void;
};

/** A single root-mounted instance owns sound independently of routes and focus rewards. */
export function useAmbientAudio() {
  const [sound, setSound] = useState<AmbientSoundId>('white');
  const [volume, setVolumeState] = useState(DEFAULT_AUDIO_VOLUME);
  const [state, setState] = useState<AmbientPlaybackState>('idle');
  const [preferencesReady, setPreferencesReady] = useState(false);
  const active = useRef<ActivePlayer | null>(null);
  const currentVolume = useRef(DEFAULT_AUDIO_VOLUME);
  const request = useRef(0);
  const wantsPlayback = useRef(false);
  const changedPreferences = useRef(false);
  const mounted = useRef(true);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const writes = useRef(Promise.resolve());

  const clearLoadingTimeout = useCallback(() => {
    if (timeout.current) clearTimeout(timeout.current);
    timeout.current = null;
  }, []);

  const pause = useCallback(() => {
    request.current += 1;
    wantsPlayback.current = false;
    clearLoadingTimeout();
    active.current?.pause();
    if (mounted.current) setState((previous) => previous === 'idle' || previous === 'error' ? previous : 'paused');
  }, [clearLoadingTimeout]);

  useEffect(() => {
    mounted.current = true;
    AsyncStorage.getItem(AMBIENT_PREFERENCES_KEY)
      .then((value) => {
        if (!mounted.current || changedPreferences.current) return;
        const saved = parseAmbientPreferences(value);
        setSound(saved.sound);
        currentVolume.current = saved.volume;
        setVolumeState(saved.volume);
      })
      .catch(() => {})
      .finally(() => { if (mounted.current) setPreferencesReady(true); });

    const onVisibility = () => { if (document.hidden) pause(); };
    const subscription = Platform.OS === 'web'
      ? null
      : AppState.addEventListener('change', (next) => { if (next !== 'active') pause(); });
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibility);
      window.addEventListener('pagehide', pause);
    }
    return () => {
      mounted.current = false;
      request.current += 1;
      wantsPlayback.current = false;
      clearLoadingTimeout();
      active.current?.dispose();
      active.current = null;
      subscription?.remove();
      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibility);
        window.removeEventListener('pagehide', pause);
      }
    };
  }, [clearLoadingTimeout, pause]);

  useEffect(() => {
    if (!preferencesReady) return;
    // Preserve ordering when visitors tap volume or sound controls rapidly.
    writes.current = writes.current
      .then(() => AsyncStorage.setItem(AMBIENT_PREFERENCES_KEY, JSON.stringify({ sound, volume })))
      .catch(() => {});
  }, [preferencesReady, sound, volume]);

  const play = useCallback((selected: AmbientSoundId = sound) => {
    if ((Platform.OS === 'web' && typeof document !== 'undefined' && document.hidden)
      || (Platform.OS !== 'web' && AppState.currentState && AppState.currentState !== 'active')) return;

    const currentRequest = ++request.current;
    wantsPlayback.current = true;
    changedPreferences.current = true;
    clearLoadingTimeout();
    setState('loading');
    const isCurrent = () => mounted.current && request.current === currentRequest && wantsPlayback.current;
    const fail = () => {
      if (!isCurrent()) return;
      wantsPlayback.current = false;
      clearLoadingTimeout();
      active.current?.dispose();
      active.current = null;
      setState('error');
    };
    // A missing/unsupported file must not leave a permanent loading indicator on native.
    timeout.current = setTimeout(fail, 20_000);

    try {
      if (active.current?.sound === selected) {
        const result = active.current.play();
        if (result) void result.catch(fail);
        return;
      }
      active.current?.dispose();
      active.current = null;
      const source = AMBIENT_SOUNDS.find((item) => item.id === selected)!.source();
      if (Platform.OS === 'web') {
        // SDK 54's web player discards play()'s promise and media errors. Use the browser
        // element directly here so blocked playback and failed downloads remain retryable.
        const media = new Audio();
        media.preload = 'none';
        media.loop = true;
        media.volume = currentVolume.current;
        media.src = Asset.fromModule(source).uri;
        let controller: ActivePlayer;
        // The player identity remains stable across pause/resume; individual play promises
        // still use their request token so an old aborted play cannot fail a later one.
        const isActive = () => mounted.current && active.current === controller && wantsPlayback.current;
        const mediaFail = () => {
          if (!isActive()) return;
          wantsPlayback.current = false;
          clearLoadingTimeout();
          controller.dispose();
          active.current = null;
          setState('error');
        };
        const onPlaying = () => {
          if (!isActive()) { media.pause(); return; }
          clearLoadingTimeout();
          setState('playing');
        };
        const onWaiting = () => {
          if (!isActive()) return;
          setState('loading');
          clearLoadingTimeout();
          timeout.current = setTimeout(mediaFail, 20_000);
        };
        const onPause = () => {
          if (!isActive()) return;
          wantsPlayback.current = false;
          clearLoadingTimeout();
          setState('paused');
        };
        media.addEventListener('playing', onPlaying);
        media.addEventListener('waiting', onWaiting);
        media.addEventListener('pause', onPause);
        media.addEventListener('error', mediaFail);
        controller = {
          sound: selected,
          play: () => media.play(),
          pause: () => media.pause(),
          setVolume: (next) => { media.volume = next; },
          dispose: () => {
            media.removeEventListener('playing', onPlaying);
            media.removeEventListener('waiting', onWaiting);
            media.removeEventListener('pause', onPause);
            media.removeEventListener('error', mediaFail);
            media.pause();
            media.removeAttribute('src');
            media.load();
          },
        };
        active.current = controller;
        // Called synchronously in the press handler, before any await, for autoplay policies.
        void media.play().catch(fail);
      } else {
        void setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: false })
          .then(() => {
            if (!isCurrent()) return;
            const player: AudioPlayer = createAudioPlayer(source, { updateInterval: 1000 });
            player.loop = true;
            player.volume = currentVolume.current;
            let controller: ActivePlayer;
            let hasStarted = false;
            const isActive = () => mounted.current && active.current === controller && wantsPlayback.current;
            const nativeFail = () => {
              if (!isActive()) return;
              wantsPlayback.current = false;
              clearLoadingTimeout();
              controller.dispose();
              active.current = null;
              setState('error');
            };
            const subscription = player.addListener('playbackStatusUpdate', (status) => {
              if (!isActive()) { if (status.playing) player.pause(); return; }
              if (status.playbackState === 'error') nativeFail();
              else if (status.isBuffering) {
                setState('loading');
                if (!timeout.current) timeout.current = setTimeout(nativeFail, 20_000);
              } else if (status.playing && status.isLoaded) {
                hasStarted = true;
                clearLoadingTimeout();
                setState('playing');
              } else if (hasStarted && !status.playing && status.isLoaded) {
                wantsPlayback.current = false;
                clearLoadingTimeout();
                setState('paused');
              }
            });
            controller = {
              sound: selected,
              play: () => player.play(),
              pause: () => player.pause(),
              setVolume: (next) => { player.volume = next; },
              dispose: () => { subscription.remove(); player.pause(); player.remove(); },
            };
            active.current = controller;
            player.play();
          })
          .catch(fail);
      }
    } catch {
      fail();
    }
  }, [clearLoadingTimeout, sound]);

  const selectSound = useCallback((next: AmbientSoundId) => {
    if (next === sound) return;
    changedPreferences.current = true;
    setSound(next);
    if (wantsPlayback.current) play(next);
    else {
      pause();
      active.current?.dispose();
      active.current = null;
    }
  }, [pause, play, sound]);

  const setVolume = useCallback((next: number) => {
    if (!Number.isFinite(next)) return;
    changedPreferences.current = true;
    const clamped = Math.max(0, Math.min(1, Math.round(next * 100) / 100));
    currentVolume.current = clamped;
    active.current?.setVolume(clamped);
    setVolumeState(clamped);
  }, []);

  return { sound, volume, state, play: () => play(), pause, selectSound, setVolume };
}
