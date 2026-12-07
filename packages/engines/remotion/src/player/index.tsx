// Browser player adapter of the Remotion engine (a React island mounted by any host UI).
import type { PlayerRef } from '@remotion/player';
import type { PlayerAdapter, PlayerHandle, PlayerInput, PlayerState } from '@vgen/shared';
import { createRoot } from 'react-dom/client';
import { PreviewPlayer } from './PreviewPlayer.js';

export const remotionPlayerAdapter: PlayerAdapter<HTMLElement> = {
  engine: 'remotion',

  mount(container: HTMLElement, initial: PlayerInput): PlayerHandle {
    const root = createRoot(container);
    const listeners = new Set<(state: PlayerState) => void>();
    let player: PlayerRef | null = null;
    // A seek asked for before the player is up (e.g. right after mount) waits for it.
    let pendingSeek: number | null = null;
    let lastFrame = 0;
    // Stable callbacks: the player effect must not re-run on every input update.
    const onReady = (ready: PlayerRef): void => {
      // A new size gets a new Player: it carries on from the frame shown, not from the start.
      const frame = pendingSeek ?? (player ? lastFrame : null);
      player = ready;
      pendingSeek = null;
      if (frame !== null && frame > 0) ready.seekTo(frame);
    };
    const onState = (state: PlayerState): void => {
      lastFrame = state.frame;
      listeners.forEach((listener) => {
        listener(state);
      });
    };
    const render = (input: PlayerInput): void => {
      root.render(<PreviewPlayer input={input} onReady={onReady} onState={onState} />);
    };
    render(initial);

    return {
      update: render,
      play: () => player?.play(),
      pause: () => player?.pause(),
      seekTo: (frame) => {
        if (player) player.seekTo(frame);
        else pendingSeek = frame;
      },
      subscribe: (listener) => {
        listeners.add(listener);
        return () => {
          listeners.delete(listener);
        };
      },
      destroy: () => {
        listeners.clear();
        player = null;
        root.unmount();
      },
    };
  },
};
