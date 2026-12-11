/**
 * Clearly labeled DEMO analytics data for Phase 1 UI preview.
 * Not real student test results — designed to mirror the Phase 2
 * /api/student/analytics contract for seamless replacement.
 */
export const DEMO_DATA_BANNER =
  'Sample / Demo Analytics Data — Shown for Phase 1 UI preview. Live attempt metrics will populate automatically once the Phase 2 Mock Test Engine is active.';

export const DEMO_STUDENT_METRICS = {
  isDemo: true,
  kpis: {
    totalTestsCompleted: 14,
    averageScorePercent: 76.4,
    accuracyPercentage: 81.2,
    totalPracticeTimeMinutes: 540,
  },
  scoreProgression: [
    { label: 'Mock #1', score: 62, accuracy: 68 },
    { label: 'Mock #2', score: 67, accuracy: 72 },
    { label: 'Mock #3', score: 71, accuracy: 75 },
    { label: 'Mock #4', score: 69, accuracy: 74 },
    { label: 'Mock #5', score: 78, accuracy: 82 },
    { label: 'Mock #6', score: 83, accuracy: 86 },
    { label: 'Mock #7', score: 86, accuracy: 88 },
  ],
  topicPerformance: [
    { topic: 'Percentages & Profit Loss', category: 'Quantitative', accuracy: 89, avgSeconds: 42, status: 'strong' },
    { topic: 'Syllogisms & Logic', category: 'Logical', accuracy: 85, avgSeconds: 38, status: 'strong' },
    { topic: 'Sentence Correction', category: 'Verbal', accuracy: 82, avgSeconds: 35, status: 'strong' },
    { topic: 'Time, Speed & Distance', category: 'Quantitative', accuracy: 74, avgSeconds: 58, status: 'moderate' },
    { topic: 'Seating Arrangements', category: 'Logical', accuracy: 64, avgSeconds: 76, status: 'weak' },
    { topic: 'Permutations & Probability', category: 'Quantitative', accuracy: 56, avgSeconds: 84, status: 'weak' },
    { topic: 'Charts & Caselets', category: 'Data Interpretation', accuracy: 61, avgSeconds: 79, status: 'weak' },
  ],
  difficultyPerformance: [
    { level: 'Easy', attempted: 140, accuracy: 92, avgSeconds: 31 },
    { level: 'Medium', attempted: 185, accuracy: 79, avgSeconds: 52 },
    { level: 'Hard', attempted: 75, accuracy: 58, avgSeconds: 88 },
  ],
  timeManagement: {
    targetSecondsPerQuestion: 55,
    actualAvgSecondsPerQuestion: 53,
    fastAccuratePercent: 64,
    slowAccuratePercent: 17,
    fastInaccuratePercent: 9,
    slowInaccuratePercent: 10,
  },
  recentHistory: [
    {
      id: 'demo-1',
      testTitle: 'Full-Length Placement Aptitude Mock #01',
      date: '2026-11-28',
      score: '38 / 45',
      accuracy: '86%',
      duration: '52m 14s',
      percentile: '91st',
    },
    {
      id: 'demo-2',
      testTitle: 'Quantitative Speed & Accuracy Sprint',
      date: '2026-11-24',
      score: '20 / 25',
      accuracy: '83%',
      duration: '26m 40s',
      percentile: '87th',
    },
    {
      id: 'demo-3',
      testTitle: 'Logical Reasoning & Puzzle Benchmark',
      date: '2026-11-19',
      score: '15 / 20',
      accuracy: '78%',
      duration: '23m 05s',
      percentile: '79th',
    },
  ],
  recommendedPractice: [
    {
      id: 'rec-1',
      topic: 'Permutations & Probability',
      reason: 'Accuracy is 56% (below 70% target) with 84s avg time',
      priority: 'High Priority',
      suggestedCount: '15 Mixed Drill Questions',
    },
    {
      id: 'rec-2',
      topic: 'Charts & Caselets',
      reason: 'Calculation time averages 79s per question in DI sets',
      priority: 'High Priority',
      suggestedCount: '2 Timed Caselet Sets',
    },
    {
      id: 'rec-3',
      topic: 'Seating Arrangements',
      reason: 'Constraint mapping accuracy drops on hard circular puzzles',
      priority: 'Medium Priority',
      suggestedCount: '10 Analytical Puzzles',
    },
  ],
};
