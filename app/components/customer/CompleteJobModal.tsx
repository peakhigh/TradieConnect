import React, { useEffect, useState } from 'react';
import { View, Text, Modal, Pressable, TouchableOpacity, TextInput, StyleSheet, ActivityIndicator } from 'react-native';
import { CheckCircle2, Pencil, Star } from 'lucide-react-native';
import { theme } from '../../theme/theme';
import { runCloudFunction } from '../../services/cloudFunctions';

interface CompleteJobModalProps {
  visible: boolean;
  onClose: () => void;
  serviceRequestId: string;
  tradeLabel?: string;
  onCompleted?: (result: { rating: number; review: string }) => void;
  /** 'edit' changes an existing review via editReview instead of completing the job. */
  mode?: 'complete' | 'edit';
  initialRating?: number;
  initialReview?: string;
}

/**
 * Cross-platform "mark job complete + rate tradie" modal, also used to edit
 * that review later. Calls completeServiceRequest or editReview.
 */
export function CompleteJobModal({
  visible, onClose, serviceRequestId, tradeLabel, onCompleted,
  mode = 'complete', initialRating = 0, initialReview = '',
}: CompleteJobModalProps) {
  const isEdit = mode === 'edit';
  const [rating, setRating] = useState(initialRating);
  const [review, setReview] = useState(initialReview);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Start from the saved review each time the modal opens.
  useEffect(() => {
    if (visible) {
      setRating(initialRating);
      setReview(initialReview);
      setError(null);
    }
  }, [visible, initialRating, initialReview]);

  const reset = () => {
    setRating(0);
    setReview('');
    setError(null);
  };

  const handleConfirm = async () => {
    if (rating < 1) {
      setError('Please give a star rating.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const payload = { serviceRequestId, rating, review: review.trim() };
      await runCloudFunction(isEdit ? 'editReview' : 'completeServiceRequest', payload);
      reset();
      onCompleted?.({ rating, review: payload.review });
      onClose();
    } catch (e: any) {
      setError(e?.message || (isEdit ? 'Could not save your review. Please try again.' : 'Failed to complete the job. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => !submitting && onClose()}>
      <Pressable style={styles.overlay} onPress={() => !submitting && onClose()}>
        <Pressable style={styles.card} onPress={() => {}}>
          <View style={styles.iconRow}>
            <View style={styles.iconCircle}>
              {isEdit ? <Pencil size={22} color={theme.colors.primary} /> : <CheckCircle2 size={24} color={theme.colors.success} />}
            </View>
          </View>
          <Text style={styles.title}>{isEdit ? 'Edit your review' : 'Complete job'}</Text>
          <Text style={styles.subtitle}>
            {isEdit
              ? `Update your rating${tradeLabel ? ` for the ${tradeLabel} job` : ''}. The tradie's average is adjusted.`
              : `Mark your${tradeLabel ? ` ${tradeLabel}` : ''} job as completed and rate the tradie.`}
          </Text>

          <View style={styles.starsRow}>
            {[1, 2, 3, 4, 5].map((n) => (
              <TouchableOpacity
                key={n}
                testID={`btn-star-${n}`}
                accessibilityRole="button"
                accessibilityLabel={`${n} star${n > 1 ? 's' : ''}`}
                onPress={() => { setRating(n); setError(null); }}
                style={styles.starBtn}
              >
                <Star size={32} color={theme.colors.accent} fill={n <= rating ? theme.colors.accent : 'none'} />
              </TouchableOpacity>
            ))}
          </View>

          <TextInput
            style={styles.input}
            value={review}
            onChangeText={setReview}
            testID="input-review-input"
            maxLength={2000}
            placeholder={isEdit ? 'Your review' : 'Optional: leave a short review'}
            placeholderTextColor={theme.colors.text.tertiary}
            multiline
            numberOfLines={3}
          />

          {error && <Text style={styles.errorText}>{error}</Text>}

          <View style={styles.buttonRow}>
            <TouchableOpacity style={styles.goBackBtn} onPress={onClose} disabled={submitting}>
              <Text style={styles.goBackText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              testID={isEdit ? 'btn-save-review' : 'btn-complete-and-rate'}
              style={[styles.confirmBtn, isEdit && { backgroundColor: theme.colors.primary }, submitting && { opacity: 0.6 }]}
              onPress={handleConfirm}
              disabled={submitting}
            >
              {submitting ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.confirmText}>{isEdit ? 'Save review' : 'Complete & rate'}</Text>}
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 24,
    width: '100%',
    maxWidth: 380,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  iconRow: { alignItems: 'center', marginBottom: 12 },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: theme.colors.surfaceSecondary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 16,
  },
  starsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    marginBottom: 16,
  },
  starBtn: { padding: 2 },
  input: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#1F2937',
    marginBottom: 12,
    minHeight: 70,
    textAlignVertical: 'top',
  },
  errorText: {
    fontSize: 13,
    color: theme.colors.error,
    marginBottom: 12,
    textAlign: 'center',
  },
  buttonRow: { flexDirection: 'row', gap: 12 },
  goBackBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    backgroundColor: '#FFF',
  },
  goBackText: { fontSize: 15, fontWeight: '600', color: '#6B7280' },
  confirmBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.success,
  },
  confirmText: { fontSize: 15, fontWeight: '600', color: '#FFF' },
});
