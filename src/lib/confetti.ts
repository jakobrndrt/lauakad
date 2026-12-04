import confetti from 'canvas-confetti';
import { getPlayerConfettiColors } from './playerColors';

export function firePlayerConfetti(playerName: string) {
  const colors = getPlayerConfettiColors(playerName);
  
  confetti({
    particleCount: 80,
    spread: 70,
    origin: { y: 0.7 },
    colors,
    ticks: 120,
    gravity: 1.2,
    scalar: 0.9,
    disableForReducedMotion: true,
  });
}

export function fireWinConfetti(playerName: string) {
  const colors = getPlayerConfettiColors(playerName);
  
  const defaults = {
    ticks: 100,
    gravity: 1.4,
    scalar: 0.8,
    disableForReducedMotion: true,
    colors,
  };

  confetti({ ...defaults, particleCount: 40, spread: 55, origin: { x: 0.3, y: 0.7 } });
  confetti({ ...defaults, particleCount: 40, spread: 55, origin: { x: 0.7, y: 0.7 } });
}
