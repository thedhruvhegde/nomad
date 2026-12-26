import type { Phase } from '../core/pomodoro';

/** Platforms without Screen Time. See blocker.ios.tsx for the real one. */
export const blockingAvailable = false;
export async function authorizeBlocking(): Promise<boolean> { return false; }
export function blockedSummary(): string { return ''; }
export async function armBlocking(_phases: Phase[], _elapsed: number): Promise<void> {}
export function disarmBlocking(): void {}
export function AppPicker(_: { onClose(): void }) { return null; }
