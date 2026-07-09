import mongoose from 'mongoose';

const contestEntrySchema = new mongoose.Schema(
  {
    contest: String,
    rating: Number,
    rank: Number,
    date: Date,
  },
  { _id: false }
);

const cpStatsSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    leetcode: {
      totalSolved: { type: Number, default: 0 },
      easySolved: { type: Number, default: 0 },
      mediumSolved: { type: Number, default: 0 },
      hardSolved: { type: Number, default: 0 },
      contestRating: { type: Number, default: 0 },
      globalRanking: { type: Number, default: 0 },
      streak: { type: Number, default: 0 },
      badges: [String],
      submissionCalendar: {
        type: Map,
        of: Number,
        default: new Map(),
      },
      contestHistory: [contestEntrySchema],
      avatar: String,
      country: String,
      company: String,
      school: String,
      aboutMe: String,
      realName: String,
    },
    codeforces: {
      handle: String,
      rating: { type: Number, default: 0 },
      maxRating: { type: Number, default: 0 },
      rank: String,
      maxRank: String,
      avatar: String,
      country: String,
      totalSolved: { type: Number, default: 0 },
      problemsSolved: { type: Number, default: 0 },
      contestsGiven: { type: Number, default: 0 },
      contestsCount: { type: Number, default: 0 },
      currentStreak: { type: Number, default: 0 },
      longestStreak: { type: Number, default: 0 },
      totalSubmissions: { type: Number, default: 0 },
      successRate: { type: Number, default: 0 },
      firstAccepted: Date,
      latestAccepted: Date,
      avgSolvedRating: { type: Number, default: 0 },
      hardestSolved: { type: Number, default: 0 },
      easiestSolved: { type: Number, default: 0 },
      problemsByTag: {
        type: Map,
        of: Number,
        default: new Map(),
      },
      tagBreakdown: mongoose.Schema.Types.Mixed,
      diffHistogram: {
        type: Map,
        of: Number,
        default: new Map(),
      },
      problemsByDifficulty: {
        type: Map,
        of: Number,
        default: new Map(),
      },
      verdicts: {
        type: Map,
        of: Number,
        default: new Map(),
      },
      languages: {
        type: Map,
        of: Number,
        default: new Map(),
      },
      submissionCalendar: {
        type: Map,
        of: Number,
        default: new Map(),
      },
      heatmap: {
        type: Map,
        of: Number,
        default: new Map(),
      },
      ratingHistory: [contestEntrySchema],
      contestStats: {
        bestRank: Number,
        worstRank: Number,
        averageRank: Number,
        maxGain: Number,
        maxLoss: Number,
      },
      aiInsights: {
        strongestTopics: [String],
        weakestTopics: [String],
        nextDifficulty: String,
        recommendedProblems: [mongoose.Schema.Types.Mixed],
        practiceRoadmap: String,
        readinessScore: Number,
        nextMilestone: String,
      },
    },
    codechef: {
      stars: { type: Number, default: 0 },
      currentRating: { type: Number, default: 0 },
      highestRating: { type: Number, default: 0 },
      globalRank: { type: Number, default: 0 },
      countryRank: { type: Number, default: 0 },
      contestsGiven: { type: Number, default: 0 },
      problemsSolved: { type: Number, default: 0 },
    },
    atcoder: {
      rating: { type: Number, default: 0 },
      maxRating: { type: Number, default: 0 },
      rank: { type: Number, default: 0 },
      contestsGiven: { type: Number, default: 0 },
      problemsSolved: { type: Number, default: 0 },
    },
    github: {
      totalContributions: { type: Number, default: 0 },
      currentStreak: { type: Number, default: 0 },
      longestStreak: { type: Number, default: 0 },
      publicRepos: { type: Number, default: 0 },
      totalStars: { type: Number, default: 0 },
      languages: {
        type: Map,
        of: Number,
        default: new Map(),
      },
      contributionCalendar: [
        {
          date: String,
          count: Number,
          _id: false,
        },
      ],
    },
    aggregated: {
      totalProblems: { type: Number, default: 0 },
      totalContests: { type: Number, default: 0 },
      overallStreak: { type: Number, default: 0 },
      dailyActivity: {
        type: Map,
        of: Number,
        default: new Map(),
      },
    },
    lastUpdated: {
      type: Date,
      default: null,
    },
    syncStatus: {
      type: String,
      enum: ['idle', 'syncing', 'success', 'error'],
      default: 'idle',
    },
    syncError: { type: String, default: null },
  },
  {
    timestamps: true,
  }
);

cpStatsSchema.index({ 'aggregated.totalProblems': -1 });
cpStatsSchema.index({ 'leetcode.contestRating': -1 });

const CpStats = mongoose.model('CpStats', cpStatsSchema);
export default CpStats;
