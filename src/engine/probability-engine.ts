/**
 * Probability of Police guessing the Thief purely by chance:
 * P = 1 / (Total Participants - 1)
 */
export function calculateGuessProbability(totalParticipants: number): number {
  if (!Number.isInteger(totalParticipants) || totalParticipants < 2) {
    throw new RangeError('totalParticipants must be an integer >= 2');
  }
  return 1 / (totalParticipants - 1);
}

export function calculateGuessPercentage(totalParticipants: number, decimals = 2): number {
  const prob = calculateGuessProbability(totalParticipants) * 100;
  return Number(prob.toFixed(decimals));
}
