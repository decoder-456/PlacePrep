import axios from 'axios';

const LC_GRAPHQL_URL = 'https://leetcode.com/graphql';

const axiosInstance = axios.create({
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Referer: 'https://leetcode.com',
  },
});

const QUERIES = {
  userProfile: `
    query getUserProfile($username: String!) {
      matchedUser(username: $username) {
        username
        submitStats: submitStatsGlobal {
          acSubmissionNum {
            difficulty
            count
          }
        }
        profile {
          ranking
          userAvatar
          realName
          countryName
          aboutMe
          company
          school
        }
        badges {
          name
          icon
        }
        userCalendar(year: 0) {
          submissionCalendar
          streak
          totalActiveDays
        }
      }
    }
  `,
  contestRanking: `
    query getUserContestRanking($username: String!) {
      userContestRanking(username: $username) {
        attendedContestsCount
        rating
        globalRanking
        totalParticipants
        topPercentage
        badge {
          name
        }
      }
      userContestRankingHistory(username: $username) {
        attended
        trendDirection
        problemsSolved
        totalProblems
        finishTimeInSeconds
        rating
        ranking
        contest {
          title
          startTime
        }
      }
    }
  `,
};

const fetchGraphQL = async (query, variables) => {
  const response = await axiosInstance.post(LC_GRAPHQL_URL, {
    query,
    variables,
  });
  if (response.data.errors) {
    throw new Error(`LeetCode GraphQL error: ${response.data.errors[0].message}`);
  }
  return response.data.data;
};


export const fetchLeetCodeStats = async (username) => {
  if (!username) throw new Error('LeetCode username is required');

  const [profileData, contestData] = await Promise.allSettled([
    fetchGraphQL(QUERIES.userProfile, { username }),
    fetchGraphQL(QUERIES.contestRanking, { username }),
  ]);

  const profile = profileData.status === 'fulfilled' ? profileData.value : null;
  const contest = contestData.status === 'fulfilled' ? contestData.value : null;

  if (!profile?.matchedUser) {
    throw new Error(`LeetCode user "${username}" not found`);
  }

  const user = profile.matchedUser;
  const stats = user.submitStats?.acSubmissionNum || [];

  const getSolvedByDifficulty = (difficulty) =>
    stats.find((s) => s.difficulty === difficulty)?.count || 0;

  const calendar = user.userCalendar;
  const submissionCalendar = calendar?.submissionCalendar
    ? JSON.parse(calendar.submissionCalendar)
    : {};

  const contestRanking = contest?.userContestRanking;
  const contestHistory = (contest?.userContestRankingHistory || [])
    .filter((c) => c.attended)
    .map((c) => ({
      contest: c.contest?.title || '',
      rating: Math.round(c.rating || 0),
      rank: c.ranking || 0,
      date: c.contest?.startTime ? new Date(c.contest.startTime * 1000) : new Date(),
    }))
    .slice(0, 50);


  const payload = {
    totalSolved: getSolvedByDifficulty('All'),
    easySolved: getSolvedByDifficulty('Easy'),
    mediumSolved: getSolvedByDifficulty('Medium'),
    hardSolved: getSolvedByDifficulty('Hard'),
    contestRating: Math.round(contestRanking?.rating || 0),
    globalRanking: contestRanking?.globalRanking || user.profile?.ranking || 0,
    streak: calendar?.streak || 0,
    badges: (user.badges || []).map((b) => b.name).slice(0, 20),
    submissionCalendar,
    contestHistory,
    avatar: user.profile?.userAvatar,
    country: user.profile?.countryName,
    company: user.profile?.company,
    school: user.profile?.school,
    aboutMe: user.profile?.aboutMe,
    realName: user.profile?.realName,
  };

  return payload;
};

export default { fetchLeetCodeStats };
