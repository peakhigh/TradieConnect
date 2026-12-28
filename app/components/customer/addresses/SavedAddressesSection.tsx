import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet, Modal, StyleProp, ViewStyle } from 'react-native';
import { MapPin, Plus, Pencil, Trash2, AlertTriangle } from 'lucide-react-native';
import { Card } from '../../layout';
import { Input } from '../../UI/Input';
import { SimpleButton as Button } from '../../UI/SimpleButton';
import { theme } from '../../../theme/theme';
import type { SavedAddress, User } from '../../../types';
import { getSavedAddresses, saveAddresses, newAddressId, postcodeFromAddress } from './savedAddresses';

const LABEL_SUGGESTIONS = ['Home', 'Work', 'Rental'];

interface Props {
  user: User;
  /** Called with the saved list so the screen can update the cached user. */
  onSaved?: (list: SavedAddress[]) => void;
  onError?: (message: string) => void;
  style?: StyleProp<ViewStyle>;
}

interface Draft {
  id: string | null;
  label: string;
  address: string;
  postcode: string;
}

/**
 * The customer's saved addresses: list, add, edit, remove. Stored on their own
 * users doc (owner-only). Used to pick an address when posting a job or
 * accepting a quote.
 */
export function SavedAddressesSection({ user, onSaved, onError, style }: Props) {
  const list = getSavedAddresses(user);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<SavedAddress | null>(null);
  const [busy, setBusy] = useState(false);

  const startAdd = () => {
    setDraftError(null);
    const used = new Set(list.map((a) => a.label.toLowerCase()));
    setDraft({ id: null, label: LABEL_SUGGESTIONS.find((l) => !used.has(l.toLowerCase())) || '', address: '', postcode: '' });
  };
  const startEdit = (a: SavedAddress) => {
    setDraftError(null);
    setDraft({ id: a.id, label: a.label, address: a.address, postcode: a.postcode || '' });
  };

  const persist = async (next: SavedAddress[]) => {
    setBusy(true);
    try {
      const saved = await saveAddresses(user.id, next);
      onSaved?.(saved);
      return true;
    } catch (e) {
      console.error('Error saving addresses:', e);
      onError?.('Could not save your addresses. Please try again.');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const saveDraft = async () => {
    if (!draft) return;
    const address = draft.address.trim();
    const postcode = draft.postcode.trim() || postcodeFromAddress(address) || '';
    if (!address) return setDraftError('Enter the street address.');
    if (postcode && !/^\d{4}$/.test(postcode)) return setDraftError('The postcode should have 4 digits.');
    const entry: SavedAddress = {
      id: draft.id || newAddressId(),
      label: draft.label.trim() || 'Address',
      address,
      ...(postcode ? { postcode } : {}),
    };
    const next = draft.id ? list.map((a) => (a.id === draft.id ? entry : a)) : [...list, entry];
    if (await persist(next)) setDraft(null);
  };

  const confirmRemove = async () => {
    if (!removing) return;
    if (await persist(list.filter((a) => a.id !== removing.id))) setRemoving(null);
  };

  return (
    <View style={style}>
      <View style={styles.head}>
        <View style={styles.flex}>
          <Text style={styles.title}>Saved addresses</Text>
          <Text style={styles.subtitle}>Only you can see these. A tradie gets one only when you accept their quote.</Text>
        </View>
        {!draft ? (
          <Button title="Add" size="small" variant="outline" onPress={startAdd} leftIcon={<Plus size={14} color={theme.colors.primary} />} testID="btn-add-address" />
        ) : null}
      </View>

      {list.length === 0 && !draft ? (
        <Pressable onPress={startAdd} style={styles.empty} accessibilityRole="button">
          <MapPin size={18} color={theme.colors.text.tertiary} />
          <Text style={styles.emptyText}>Save your home or work address to fill it in with one tap.</Text>
        </Pressable>
      ) : null}

      {list.length > 0 ? (
        <Card padding={0} style={styles.listCard}>
          {list.map((a, i) => (
            <View key={a.id} style={[styles.row, i > 0 && styles.divider]} testID={`row-address-${a.id}`}>
              <View style={styles.pin}>
                <MapPin size={16} color={theme.colors.primary} />
              </View>
              <View style={styles.flex}>
                <Text style={styles.label}>{a.label}</Text>
                <Text style={styles.address} numberOfLines={2}>{a.address}</Text>
              </View>
              <Pressable onPress={() => startEdit(a)} hitSlop={8} style={styles.iconBtn} accessibilityRole="button" accessibilityLabel={`Edit ${a.label}`} testID={`btn-edit-address-${a.id}`}>
                <Pencil size={16} color={theme.colors.text.secondary} />
              </Pressable>
              <Pressable onPress={() => setRemoving(a)} hitSlop={8} style={styles.iconBtn} accessibilityRole="button" accessibilityLabel={`Remove ${a.label}`} testID={`btn-remove-address-${a.id}`}>
                <Trash2 size={16} color={theme.colors.error} />
              </Pressable>
            </View>
          ))}
        </Card>
      ) : null}

      {draft ? (
        <Card style={styles.form}>
          <Text style={styles.formTitle}>{draft.id ? 'Edit address' : 'New address'}</Text>
          <View style={styles.suggestions}>
            {LABEL_SUGGESTIONS.map((l) => {
              const on = draft.label === l;
              return (
                <Pressable key={l} onPress={() => setDraft({ ...draft, label: l })} style={[styles.suggestion, on && styles.suggestionOn]} accessibilityRole="radio" accessibilityState={{ checked: on }} testID={`chip-address-label-${l.toLowerCase()}`}>
                  <Text style={[styles.suggestionText, on && styles.suggestionTextOn]}>{l}</Text>
                </Pressable>
              );
            })}
          </View>
          <Input testID="input-address-label" label="Name" value={draft.label} onChangeText={(t) => setDraft({ ...draft, label: t })} placeholder="e.g. Home" />
          <Input
            testID="input-address-line"
            label="Address"
            value={draft.address}
            onChangeText={(t) => {
              const pc = postcodeFromAddress(t);
              setDraft({ ...draft, address: t, postcode: pc && (!draft.postcode || draft.postcode === postcodeFromAddress(draft.address)) ? pc : draft.postcode });
              if (draftError) setDraftError(null);
            }}
            placeholder="e.g. 12 Smith St, Glebe NSW 2037"
            autoComplete="street-address"
          />
          <Input
            testID="input-address-postcode"
            label="Postcode"
            value={draft.postcode}
            onChangeText={(t) => setDraft({ ...draft, postcode: t.replace(/[^0-9]/g, '').slice(0, 4) })}
            placeholder="e.g. 2037"
            keyboardType="number-pad"
            maxLength={4}
            helperText="Used to fill in the postcode when you post a job."
          />
          {draftError ? <Text style={styles.error}>{draftError}</Text> : null}
          <View style={styles.formActions}>
            <Button title="Cancel" variant="outline" onPress={() => setDraft(null)} style={styles.flex} testID="btn-cancel-address" />
            <Button title="Save address" onPress={saveDraft} loading={busy} style={styles.flex} testID="btn-save-address" />
          </View>
        </Card>
      ) : null}

      <Modal visible={!!removing} transparent animationType="fade" onRequestClose={() => !busy && setRemoving(null)}>
        <Pressable style={styles.modalOverlay} onPress={() => !busy && setRemoving(null)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <View style={styles.modalIconRow}>
              <View style={[styles.modalIconCircle, { backgroundColor: '#FEE2E2' }]}>
                <AlertTriangle size={24} color="#DC2626" />
              </View>
            </View>
            <Text style={styles.modalTitle}>Remove this address?</Text>
            <Text style={styles.modalSubtitle}>
              <Text style={styles.bold}>{removing?.label}</Text> will no longer be offered when you post a job or accept a quote.
              Jobs that already use it keep it.
            </Text>
            <View style={styles.modalButtonRow}>
              <Pressable style={styles.modalGoBackBtn} onPress={() => !busy && setRemoving(null)} accessibilityRole="button">
                <Text style={styles.modalGoBackBtnText}>Go Back</Text>
              </Pressable>
              <Pressable style={styles.modalConfirmBtn} onPress={confirmRemove} disabled={busy} accessibilityRole="button" testID="btn-remove-address-confirm">
                <Text style={styles.modalConfirmBtnText}>{busy ? 'Removing…' : 'Remove'}</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 12 },
  title: { fontSize: 18, fontWeight: '600', color: theme.colors.text.primary },
  subtitle: { fontSize: theme.fontSize.sm, color: theme.colors.text.secondary, marginTop: 2, lineHeight: 20 },
  empty: {
    flexDirection: 'row', alignItems: 'center', gap: 10, padding: 16, borderRadius: 12,
    borderWidth: 1, borderStyle: 'dashed', borderColor: theme.colors.border.medium,
  },
  emptyText: { flex: 1, fontSize: theme.fontSize.sm, color: theme.colors.text.secondary },
  listCard: { overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  divider: { borderTopWidth: 1, borderTopColor: theme.colors.border.light },
  pin: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.primaryLight },
  label: { fontSize: theme.fontSize.md, fontWeight: '700', color: theme.colors.text.primary },
  address: { fontSize: theme.fontSize.sm, color: theme.colors.text.secondary, marginTop: 2 },
  iconBtn: { padding: 6, borderRadius: 8 },
  form: { marginTop: 12 },
  formTitle: { fontSize: theme.fontSize.md, fontWeight: '700', color: theme.colors.text.primary, marginBottom: 10 },
  suggestions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  suggestion: { paddingHorizontal: 14, height: 32, borderRadius: 16, justifyContent: 'center', borderWidth: 1, borderColor: theme.colors.border.light },
  suggestionOn: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  suggestionText: { fontSize: theme.fontSize.sm, fontWeight: '600', color: theme.colors.text.secondary },
  suggestionTextOn: { color: '#FFFFFF' },
  error: { fontSize: theme.fontSize.sm, color: theme.colors.error, marginBottom: 8 },
  formActions: { flexDirection: 'row', gap: 12, marginTop: 4 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  modalCard: {
    backgroundColor: '#FFF', borderRadius: 16, padding: 24, width: '100%', maxWidth: 380,
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 12, elevation: 8,
  },
  modalIconRow: { alignItems: 'center', marginBottom: 12 },
  modalIconCircle: { width: 48, height: 48, borderRadius: 24, justifyContent: 'center', alignItems: 'center' },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#1F2937', textAlign: 'center', marginBottom: 8 },
  modalSubtitle: { fontSize: 14, color: '#6B7280', textAlign: 'center', lineHeight: 20, marginBottom: 20 },
  bold: { fontWeight: '700', color: '#1F2937' },
  modalButtonRow: { flexDirection: 'row', gap: 12 },
  modalGoBackBtn: { flex: 1, paddingVertical: 12, borderRadius: 8, borderWidth: 1, borderColor: '#E5E7EB', alignItems: 'center', backgroundColor: '#FFF' },
  modalGoBackBtnText: { fontSize: 15, fontWeight: '600', color: '#6B7280' },
  modalConfirmBtn: { flex: 1, paddingVertical: 12, borderRadius: 8, alignItems: 'center', backgroundColor: '#DC2626' },
  modalConfirmBtnText: { fontSize: 15, fontWeight: '600', color: '#FFF' },
});
