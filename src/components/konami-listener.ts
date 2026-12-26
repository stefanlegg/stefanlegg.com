/**
 * Konami Code Listener
 * Loaded during idle, then listens for the sequence from the keyboard or the
 * gamepad hidden past the bottom of the page on touch screens.
 * Dynamically imports game when sequence is completed.
 */

import { KONAMI_CODE, createSequenceMatcher } from './konami-sequence';

const matcher = createSequenceMatcher(KONAMI_CODE);
let gameStarted = false;

function showProgress(progress: number) {
  document.querySelectorAll('.scroll-secret .hint span').forEach((step, i) => {
    step.classList.toggle('entered', i < progress);
  });
}

function enter(code: string) {
  if (gameStarted) return;

  const complete = matcher.feed(code);
  showProgress(complete ? KONAMI_CODE.length : matcher.progress);
  if (complete) {
    gameStarted = true;
    import('./konami-game').then(({ startGame }) => {
      startGame(() => { gameStarted = false; });
      document.querySelector('.scroll-secret')?.classList.remove('visible');
      showProgress(0);
    }).catch(() => {
      // Probably offline. Let them try again.
      gameStarted = false;
      showProgress(0);
    });
  }
}

const handleKeyDown = (e: KeyboardEvent) => enter(e.code);

function handleClick({ target }: MouseEvent) {
  const button = target instanceof Element && target.closest<HTMLElement>('[data-konami-key]');
  if (button) enter(button.dataset.konamiKey!);
}

export function init() {
  document.addEventListener('keydown', handleKeyDown);
  document.addEventListener('click', handleClick);
  document.addEventListener('astro:before-swap', function cleanup() {
    document.removeEventListener('keydown', handleKeyDown);
    document.removeEventListener('click', handleClick);
    document.removeEventListener('astro:before-swap', cleanup);
    matcher.reset();
    gameStarted = false;
  }, { once: true });
}
