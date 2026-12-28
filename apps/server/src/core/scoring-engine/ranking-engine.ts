import type { RankingEntry, StopChallengeResultRecord } from '@vacif/types';

/**
 * Computes Global Top 3 Galactic Champions strictly from finalized, valid
 * Stop Challenge results across the entire event.
 * Mini-game results are NEVER included in this calculation.
 */
export function computeGlobalTop3(results: readonly StopChallengeResultRecord[]): RankingEntry[] {
  const valid = results.filter(
    (r): r is StopChallengeResultRecord & { score: number; displayValue: number; stoppedAt: string } =>
      r.finalized && r.isValid && r.score !== null && r.displayValue !== null && r.stoppedAt !== null,
  );

  const sorted = [...valid].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.stoppedAt.localeCompare(b.stoppedAt);
  });

  return sorted.slice(0, 3).map((r, idx) => ({
    rank: idx + 1,
    participantId: r.participantId,
    participantName: r.participantName,
    department: r.department,
    score: r.score,
    displayValue: r.displayValue,
    resultId: r.id,
    recordedAt: r.stoppedAt,
  }));
}
