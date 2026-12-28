import React from 'react';
import { Modal, Pressable, View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { AlertTriangle, ShieldCheck } from 'lucide-react-native';

interface ConfirmStatusModalProps {
  /** The user to change, or null to hide the modal. */
  target: { id: string; name: string; suspend: boolean } | null;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * Confirms suspending or reactivating a user (RN Modal pattern from
 * .kiro/steering/modal-pattern.md: works on iOS, Android and web).
 */
export function ConfirmStatusModal({ target, busy, onCancel, onConfirm }: ConfirmStatusModalProps) {
  const suspend = target?.suspend ?? true;
  return (
    <Modal visible={!!target} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.modalOverlay} onPress={busy ? undefined : onCancel}>
        <Pressable style={styles.modalCard} onPress={() => {}}>
          <View style={styles.modalIconRow}>
            <View style={[styles.modalIconCircle, { backgroundColor: suspend ? '#FEE2E2' : '#D1FAE5' }]}>
              {suspend ? <AlertTriangle size={24} color="#DC2626" /> : <ShieldCheck size={24} color="#059669" />}
            </View>
          </View>
          <Text style={styles.modalTitle}>{suspend ? 'Suspend user?' : 'Reactivate user?'}</Text>
          <Text style={styles.modalSubtitle}>
            {suspend ? 'This signs ' : 'This lets '}
            <Text style={styles.bold}>{target?.name}</Text>
            {suspend
              ? ' out everywhere and blocks them from signing in until you reactivate them.'
              : ' sign in and use the app again.'}
          </Text>
          <View style={styles.modalButtonRow}>
            <TouchableOpacity
              testID="btn-status-cancel"
              accessibilityRole="button"
              style={styles.modalGoBackBtn}
              onPress={onCancel}
              disabled={busy}
            >
              <Text style={styles.modalGoBackBtnText}>Go Back</Text>
            </TouchableOpacity>
            <TouchableOpacity
              testID="btn-status-confirm"
              accessibilityRole="button"
              style={[styles.modalConfirmBtn, { backgroundColor: suspend ? '#DC2626' : '#059669' }]}
              onPress={onConfirm}
              disabled={busy}
            >
              {busy ? (
                <ActivityIndicator size="small" color="#FFF" />
              ) : (
                <Text style={styles.modalConfirmBtnText}>{suspend ? 'Suspend' : 'Reactivate'}</Text>
              )}
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCard: {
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
  modalIconRow: { alignItems: 'center', marginBottom: 12 },
  modalIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
    textAlign: 'center',
    marginBottom: 8,
  },
  modalSubtitle: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  bold: { fontWeight: '700', color: '#1F2937' },
  modalButtonRow: { flexDirection: 'row', gap: 12 },
  modalGoBackBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    backgroundColor: '#FFF',
  },
  modalGoBackBtnText: { fontSize: 15, fontWeight: '600', color: '#6B7280' },
  modalConfirmBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalConfirmBtnText: { fontSize: 15, fontWeight: '600', color: '#FFF' },
});
