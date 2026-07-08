import axios from 'axios';

export const fetchAtCoderStats = async (username) => {
  if (!username) throw new Error('AtCoder username is required');

  try {
    // 1. Fetch Contest History for ratings
    const historyRes = await axios.get(`https://atcoder.jp/users/${username}/history/json`, {
      timeout: 10000,
    });
    
    const history = historyRes.data || [];
    
    let currentRating = 0;
    let maxRating = 0;
    let contestsGiven = history.length;

    if (history.length > 0) {
      currentRating = history[history.length - 1].NewRating || 0;
      maxRating = Math.max(...history.map(c => c.NewRating || 0));
    }

    // 2. Fetch Problems Solved & Rank from Kenkoooo API
    let problemsSolved = 0;
    let rank = 0;
    try {
      const kenkooooRes = await axios.get(`https://kenkoooo.com/atcoder/atcoder-api/v3/user/ac_rank?user=${username}`, {
        timeout: 5000,
      });
      problemsSolved = kenkooooRes.data?.count || 0;
      rank = kenkooooRes.data?.rank || 0;
    } catch (err) {
      // Kenkoooo might rate limit or be down, fallback to 0
      console.warn(`[AtCoder] Kenkoooo API failed for ${username}:`, err.message);
    }

    return {
      rating: currentRating,
      maxRating,
      rank,
      contestsGiven,
      problemsSolved,
    };
  } catch (err) {
    if (err.response?.status === 404) {
      throw new Error(`AtCoder user "${username}" not found`);
    }
    throw new Error(`AtCoder API failed: ${err.message}`);
  }
};

export default { fetchAtCoderStats };
