CREATE OR REPLACE FUNCTION auto_match_transfers(p_profile_id uuid, p_min_confidence integer DEFAULT 90)
RETURNS TABLE(matched_count integer, suggestion_count integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_match record;
  v_matched_count integer := 0;
  v_suggestion_count integer := 0;
BEGIN
  -- Find all unmatched pending transfers
  FOR v_match IN
    SELECT
      t.id as transaction_id,
      m.match_transaction_id,
      m.confidence_score,
      m.match_reasons
    FROM transactions t
    CROSS JOIN LATERAL find_transfer_matches(t.id, p_profile_id) m
    WHERE t.profile_id = p_profile_id
      AND t.type = 'transfer'
      AND t.status = 'pending'
      AND t.paired_transfer_id IS NULL
      AND m.confidence_score >= 70
  LOOP
    IF v_match.confidence_score >= p_min_confidence THEN
      -- Auto-match high confidence
      BEGIN
        UPDATE transactions
        SET paired_transfer_id = v_match.match_transaction_id,
            is_transfer_pair = true,
            type = 'transfer',
            original_type = COALESCE(original_type, type)
        WHERE id = v_match.transaction_id AND paired_transfer_id IS NULL;

        UPDATE transactions
        SET paired_transfer_id = v_match.transaction_id,
            is_transfer_pair = true,
            type = 'transfer',
            original_type = COALESCE(original_type, type)
        WHERE id = v_match.match_transaction_id AND paired_transfer_id IS NULL;

        -- Record as auto-matched suggestion
        INSERT INTO transfer_match_suggestions (
          profile_id, transaction_1_id, transaction_2_id,
          confidence_score, match_reasons, status, auto_matched_at
        ) VALUES (
          p_profile_id, v_match.transaction_id, v_match.match_transaction_id,
          v_match.confidence_score, v_match.match_reasons, 'auto_matched', now()
        ) ON CONFLICT (transaction_1_id, transaction_2_id) DO NOTHING;

        v_matched_count := v_matched_count + 1;
      EXCEPTION WHEN OTHERS THEN
        -- Skip if conflict
        CONTINUE;
      END;
    ELSE
      -- Store as suggestion for manual review
      INSERT INTO transfer_match_suggestions (
        profile_id, transaction_1_id, transaction_2_id,
        confidence_score, match_reasons, status
      ) VALUES (
        p_profile_id, v_match.transaction_id, v_match.match_transaction_id,
        v_match.confidence_score, v_match.match_reasons, 'pending'
      ) ON CONFLICT (transaction_1_id, transaction_2_id) DO NOTHING;

      v_suggestion_count := v_suggestion_count + 1;
    END IF;
  END LOOP;

  RETURN QUERY SELECT v_matched_count, v_suggestion_count;
END;
$$;
