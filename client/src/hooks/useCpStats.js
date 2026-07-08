import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { cpApi } from '../api/cpApi';
import toast from 'react-hot-toast';

export const useCpStats = (userId = 'me') => {
  const queryClient = useQueryClient();

  const statsQuery = useQuery({
    queryKey: ['cp-stats', userId],
    queryFn: async () => {
      const res = userId === 'me'
        ? await cpApi.getMyStats()
        : await cpApi.getUserStats(userId);
      return res.data.data;
    },
    staleTime: 1000 * 60 * 30, // 30 minutes (data updates every 6 hours)
    retry: 2,
  });

  const syncMutation = useMutation({
    mutationFn: () => cpApi.sync(),
    onSuccess: () => {
      toast.success('Sync started! Your stats will update in a few minutes.');
      // Poll for updates after sync
      setTimeout(() => {
        queryClient.invalidateQueries({ queryKey: ['cp-stats', 'me'] });
      }, 30000);
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Sync failed. Please try again.');
    },
  });

  const leaderboardQuery = useQuery({
    queryKey: ['cp-leaderboard'],
    queryFn: async () => {
      const res = await cpApi.getLeaderboard({ limit: 20 });
      return res.data.data;
    },
    staleTime: 1000 * 60 * 15,
  });

  const streakQuery = useQuery({
    queryKey: ['cp-streak', userId],
    queryFn: async () => {
      const res = await cpApi.getMyStreak();
      return res.data.data;
    },
    enabled: userId === 'me',
    staleTime: 1000 * 60 * 60, // 1 hour
  });

  return {
    stats: statsQuery.data,
    isLoading: statsQuery.isLoading,
    isError: statsQuery.isError,
    sync: syncMutation.mutate,
    isSyncing: syncMutation.isPending,
    leaderboard: leaderboardQuery.data,
    isLeaderboardLoading: leaderboardQuery.isLoading,
    streak: streakQuery.data,
    refetch: statsQuery.refetch,
  };
};

export default useCpStats;
