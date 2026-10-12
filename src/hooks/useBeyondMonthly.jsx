import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { beyondMonthlyAPI } from '@/api/beyondMonthly';
import { useProfile } from '@/contexts/ProfileContext';

const BEYOND_MONTHLY_KEY = ['beyond-monthly-summary'];
const BEYOND_MONTHLY_TRANSFER_KEY = ['beyond-monthly-transfer'];

export function useBeyondMonthly() {
  const { activeProfile } = useProfile();
  const queryClient = useQueryClient();
  const profileId = activeProfile?.id;

  const { data: summary, isLoading: summaryLoading, error: summaryError } = useQuery({
    queryKey: [...BEYOND_MONTHLY_KEY, profileId],
    queryFn: () => beyondMonthlyAPI.getSummary(profileId),
    enabled: !!profileId,
    refetchOnMount: true,
  });

  const { data: transferStatus } = useQuery({
    queryKey: [...BEYOND_MONTHLY_TRANSFER_KEY, profileId],
    queryFn: () => beyondMonthlyAPI.getTransferStatus(profileId),
    enabled: !!profileId,
    refetchOnMount: true,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: BEYOND_MONTHLY_KEY });
    queryClient.invalidateQueries({ queryKey: BEYOND_MONTHLY_TRANSFER_KEY });
  };

  const setupMutation = useMutation({
    mutationFn: ({ savingsAccountId, emergencyTarget }) =>
      beyondMonthlyAPI.setup(profileId, savingsAccountId, emergencyTarget),
    onSuccess: () => invalidate(),
  });

  const createBucketMutation = useMutation({
    mutationFn: (bucket) => beyondMonthlyAPI.createBucket(profileId, bucket),
    onSuccess: () => invalidate(),
  });

  const updateEmergencyTargetMutation = useMutation({
    mutationFn: ({ target }) => beyondMonthlyAPI.updateEmergencyTarget(profileId, target),
    onSuccess: () => invalidate(),
  });

  const updateBucketMutation = useMutation({
    mutationFn: ({ id, updates }) => beyondMonthlyAPI.updateBucket(id, updates),
    onSuccess: () => invalidate(),
  });

  const deleteBucketMutation = useMutation({
    mutationFn: ({ bucketId, moveTo, targetBucketId }) =>
      beyondMonthlyAPI.deleteBucket(profileId, bucketId, moveTo, targetBucketId),
    onSuccess: () => invalidate(),
  });

  const moveMutation = useMutation({
    mutationFn: ({ fromBucketId, toBucketId, amount }) =>
      beyondMonthlyAPI.move(profileId, fromBucketId, toBucketId, amount),
    onSuccess: () => invalidate(),
  });

  const setBucketAccountMutation = useMutation({
    mutationFn: ({ bucketId, savingsAccountId }) =>
      beyondMonthlyAPI.setBucketAccount(profileId, bucketId, savingsAccountId),
    onSuccess: () => invalidate(),
  });

  const isConfigured = summary?.configured === true;
  const buckets = isConfigured ? (summary.buckets || []) : [];
  const emergency = isConfigured ? summary.emergency : null;
  const toReimburse = isConfigured ? (summary.to_reimburse || 0) : 0;
  const monthlySetaside = isConfigured ? (summary.monthly_setaside || 0) : 0;
  const totalSaved = isConfigured ? (summary.total_saved || 0) : 0;
  const emergencyTarget = isConfigured ? (summary.emergency_target || 0) : 0;
  const savingsAccountId = isConfigured ? summary.savings_account_id : null;
  const surplusThresholdPct = isConfigured ? (summary.surplus_threshold_pct || 20) : 20;

  const linkedExpenseAccountIds = buckets
    .map((b) => b.linked_expense_account_id)
    .filter(Boolean);

  return {
    summary,
    transferStatus,
    isConfigured,
    buckets,
    emergency,
    toReimburse,
    monthlySetaside,
    totalSaved,
    emergencyTarget,
    savingsAccountId,
    surplusThresholdPct,
    linkedExpenseAccountIds,
    isLoading: summaryLoading,
    error: summaryError,
    updateEmergencyTarget: updateEmergencyTargetMutation.mutateAsync,
    isUpdatingTarget: updateEmergencyTargetMutation.isPending,
    setup: setupMutation.mutateAsync,
    isSettingUp: setupMutation.isPending,
    createBucket: createBucketMutation.mutateAsync,
    isCreatingBucket: createBucketMutation.isPending,
    updateBucket: updateBucketMutation.mutateAsync,
    isUpdatingBucket: updateBucketMutation.isPending,
    deleteBucket: deleteBucketMutation.mutateAsync,
    isDeletingBucket: deleteBucketMutation.isPending,
    move: moveMutation.mutateAsync,
    isMoving: moveMutation.isPending,
    setBucketAccount: setBucketAccountMutation.mutateAsync,
    isSettingBucketAccount: setBucketAccountMutation.isPending,
    invalidate,
  };
}
