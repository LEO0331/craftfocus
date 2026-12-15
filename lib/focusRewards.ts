import { parseFocusDuration, type FocusDuration, type FocusReward, type FocusStatus } from '@/types/models';

const COMPLETE_REWARDS: Record<FocusDuration, number> = {
  25: 25,
  45: 50,
  60: 75,
};

export function getFocusReward(durationMinutes: number, status: FocusStatus, elapsedSeconds = Number.POSITIVE_INFINITY): FocusReward {
  const duration = parseFocusDuration(durationMinutes);
  if (status !== 'completed' && status !== 'given_up') throw new Error('Invalid session status');
  if (status === 'given_up') {
    const coins = elapsedSeconds >= 60 ? 5 : 0;
    return { coins, seedsBalance: coins };
  }

  const coins = COMPLETE_REWARDS[duration];
  return { coins, seedsBalance: coins };
}
