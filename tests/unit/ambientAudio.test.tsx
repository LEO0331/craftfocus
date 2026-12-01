import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  platform: { OS: 'web' as 'web' | 'ios' | 'android' },
  getItem: vi.fn(),
  setItem: vi.fn(async () => {}),
  setMode: vi.fn(async () => {}),
  createPlayer: vi.fn(),
  appState: { currentState: 'active', addEventListener: vi.fn() },
}));

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: { getItem: mocks.getItem, setItem: mocks.setItem },
}));
vi.mock('react-native', () => ({ Platform: mocks.platform, AppState: mocks.appState }));
vi.mock('expo-audio', () => ({ createAudioPlayer: mocks.createPlayer, setAudioModeAsync: mocks.setMode }));
vi.mock('expo-asset', () => ({ Asset: { fromModule: (source: string) => ({ uri: source }) } }));
vi.mock('@/lib/ambientAudio', async (original) => ({
  ...await original<typeof import('@/lib/ambientAudio')>(),
  AMBIENT_SOUNDS: ['white', 'brown', 'lofi'].map((id) => ({ id, source: () => `/craftfocus/${id}.mp3` })),
}));

import { useAmbientAudio } from '@/hooks/useAmbientAudio';

class TestMedia extends EventTarget {
  static instances: TestMedia[] = [];
  static nextPlay: (() => Promise<void>) | null = null;
  src = '';
  preload = '';
  volume = 1;
  loop = false;
  paused = true;
  pause = vi.fn(() => { this.paused = true; });
  load = vi.fn();
  removeAttribute = vi.fn((name: string) => { if (name === 'src') this.src = ''; });
  play = vi.fn(() => {
    if (TestMedia.nextPlay) return TestMedia.nextPlay();
    this.paused = false;
    this.dispatchEvent(new Event('playing'));
    return Promise.resolve();
  });
  constructor() { super(); TestMedia.instances.push(this); }
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

describe('ambient audio lifecycle', () => {
  let renderer: ReturnType<typeof TestRenderer.create> | undefined;
  let audio: ReturnType<typeof useAmbientAudio>;
  let doc: EventTarget & { hidden: boolean };
  let win: EventTarget;
  let onAppState: ((state: string) => void) | undefined;
  let removeAppState: ReturnType<typeof vi.fn>;

  async function mount() {
    function Harness() { audio = useAmbientAudio(); return null; }
    await act(async () => { renderer = TestRenderer.create(<Harness />); });
  }

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.platform.OS = 'web';
    mocks.getItem.mockResolvedValue(null);
    mocks.setMode.mockResolvedValue(undefined);
    mocks.appState.currentState = 'active';
    removeAppState = vi.fn();
    mocks.appState.addEventListener.mockImplementation((_event, callback) => {
      onAppState = callback;
      return { remove: removeAppState };
    });
    doc = Object.assign(new EventTarget(), { hidden: false });
    win = new EventTarget();
    vi.stubGlobal('document', doc);
    vi.stubGlobal('window', win);
    vi.stubGlobal('Audio', TestMedia);
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    TestMedia.instances = [];
    TestMedia.nextPlay = null;
  });

  afterEach(async () => {
    await act(async () => { renderer?.unmount(); });
    renderer = undefined;
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('restores preferences without constructing or playing media', async () => {
    mocks.getItem.mockResolvedValue(JSON.stringify({ sound: 'lofi', volume: 0.7, playing: true }));
    await mount();
    expect(audio!.sound).toBe('lofi');
    expect(audio!.volume).toBe(0.7);
    expect(audio!.state).toBe('idle');
    expect(TestMedia.instances).toHaveLength(0);
    expect(mocks.createPlayer).not.toHaveBeenCalled();
  });

  it('does not let delayed preference reads replace a visitor selection', async () => {
    const saved = deferred<string>();
    mocks.getItem.mockReturnValue(saved.promise);
    await mount();
    await act(async () => { audio!.selectSound('brown'); audio!.setVolume(0.5); });
    await act(async () => { saved.resolve(JSON.stringify({ sound: 'lofi', volume: 0.9 })); });
    expect(audio!.sound).toBe('brown');
    expect(audio!.volume).toBe(0.5);
    expect(TestMedia.instances).toHaveLength(0);
    expect(mocks.setItem).toHaveBeenLastCalledWith('craftfocus.audio.preferences', JSON.stringify({ sound: 'brown', volume: 0.5 }));
  });

  it('starts one looping player on Play, updates volume, and disposes it on switching', async () => {
    await mount();
    await act(async () => { audio!.play(); });
    const first = TestMedia.instances[0];
    expect(audio!.state).toBe('playing');
    expect(first.loop).toBe(true);
    expect(first.volume).toBe(0.3);
    await act(async () => { audio!.setVolume(0.6); });
    expect(first.volume).toBe(0.6);
    await act(async () => { audio!.selectSound('lofi'); });
    expect(first.paused).toBe(true);
    expect(first.src).toBe('');
    expect(TestMedia.instances).toHaveLength(2);
    expect(TestMedia.instances[1].src).toContain('lofi.mp3');
    expect(TestMedia.instances[1].paused).toBe(false);
  });

  it('pauses on hidden/pagehide and requires Play again after returning', async () => {
    await mount();
    await act(async () => { audio!.play(); });
    const first = TestMedia.instances[0];
    await act(async () => { doc.hidden = true; doc.dispatchEvent(new Event('visibilitychange')); });
    expect(first.paused).toBe(true);
    expect(audio!.state).toBe('paused');
    await act(async () => { doc.hidden = false; doc.dispatchEvent(new Event('visibilitychange')); });
    expect(audio!.state).toBe('paused');
    expect(first.play).toHaveBeenCalledTimes(1);
    await act(async () => { audio!.play(); win.dispatchEvent(new Event('pagehide')); });
    expect(TestMedia.instances.every((media) => media.paused)).toBe(true);
    expect(audio!.state).toBe('paused');
  });

  it('ignores a stale play rejection or playing event after Pause', async () => {
    const playback = deferred<void>();
    TestMedia.nextPlay = () => playback.promise;
    await mount();
    await act(async () => { audio!.play(); });
    expect(audio!.state).toBe('loading');
    await act(async () => { audio!.pause(); playback.reject(new Error('interrupted')); });
    const first = TestMedia.instances[0];
    await act(async () => { first.paused = false; first.dispatchEvent(new Event('playing')); });
    expect(first.paused).toBe(true);
    expect(audio!.state).toBe('paused');
  });

  it('disposes failed media and allows an explicit retry', async () => {
    TestMedia.nextPlay = () => Promise.reject(new Error('blocked'));
    await mount();
    await act(async () => { audio!.play(); });
    expect(audio!.state).toBe('error');
    expect(TestMedia.instances[0].src).toBe('');
    TestMedia.nextPlay = null;
    await act(async () => { audio!.play(); });
    expect(audio!.state).toBe('playing');
    expect(TestMedia.instances).toHaveLength(2);
    await act(async () => { TestMedia.instances[1].dispatchEvent(new Event('error')); });
    expect(audio!.state).toBe('error');
    expect(TestMedia.instances[1].paused).toBe(true);
  });

  it.each(['ios', 'android'] as const)('cancels pending %s setup when the app backgrounds', async (platform) => {
    mocks.platform.OS = platform;
    const mode = deferred<void>();
    mocks.setMode.mockReturnValue(mode.promise);
    await mount();
    await act(async () => { audio!.play(); });
    await act(async () => { onAppState?.('background'); mode.resolve(); });
    expect(mocks.createPlayer).not.toHaveBeenCalled();
    expect(audio!.state).toBe('paused');
    await act(async () => { onAppState?.('active'); });
    expect(audio!.state).toBe('paused');
  });

  it.each(['ios', 'android'] as const)('pauses %s playback on interruption and releases it on unmount', async (platform) => {
    mocks.platform.OS = platform;
    let onStatus: ((status: object) => void) | undefined;
    const subscription = { remove: vi.fn() };
    const player = {
      loop: false, volume: 0, pause: vi.fn(), play: vi.fn(), remove: vi.fn(),
      addListener: vi.fn((_event, callback) => { onStatus = callback; return subscription; }),
    };
    mocks.createPlayer.mockReturnValue(player);
    await mount();
    await act(async () => { audio!.play(); });
    await act(async () => { onStatus?.({ playing: true, isLoaded: true }); });
    expect(audio!.state).toBe('playing');
    await act(async () => { onAppState?.('inactive'); });
    expect(player.pause).toHaveBeenCalled();
    expect(audio!.state).toBe('paused');
    await act(async () => { renderer!.unmount(); renderer = undefined; });
    expect(subscription.remove).toHaveBeenCalledTimes(1);
    expect(player.remove).toHaveBeenCalledTimes(1);
    expect(removeAppState).toHaveBeenCalledTimes(1);
  });

  it('applies the latest volume when native audio setup completes', async () => {
    mocks.platform.OS = 'ios';
    const mode = deferred<void>();
    mocks.setMode.mockReturnValue(mode.promise);
    const player = {
      loop: false, volume: 0, pause: vi.fn(), play: vi.fn(), remove: vi.fn(),
      addListener: vi.fn(() => ({ remove: vi.fn() })),
    };
    mocks.createPlayer.mockReturnValue(player);
    await mount();
    await act(async () => { audio!.play(); });
    await act(async () => { audio!.setVolume(0.8); mode.resolve(); });
    expect(player.volume).toBe(0.8);
    expect(player.play).toHaveBeenCalledTimes(1);
  });

  it('times out stalled media after playback has already started', async () => {
    vi.useFakeTimers();
    await mount();
    await act(async () => { audio!.play(); });
    expect(audio!.state).toBe('playing');
    await act(async () => { TestMedia.instances[0].dispatchEvent(new Event('waiting')); });
    expect(audio!.state).toBe('loading');
    await act(async () => { vi.advanceTimersByTime(20_001); });
    expect(audio!.state).toBe('error');
    expect(TestMedia.instances[0].paused).toBe(true);
    expect(TestMedia.instances[0].src).toBe('');
  });
});
