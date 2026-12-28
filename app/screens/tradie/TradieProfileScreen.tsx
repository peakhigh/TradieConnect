import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, StyleSheet, TextInput, TouchableOpacity } from 'react-native';
import { SimpleButton } from '../../components/UI/SimpleButton';
import { Input } from '../../components/UI/Input';
import { Container } from '../../components/UI/Container';
import { TradeSelector } from '../../components/UI/TradeSelector';
import { useAuth } from '../../context/AuthContext';
import { useSave } from '../../hooks/useSave';
import { theme } from '../../theme/theme';
import { Star, Briefcase, Settings, HelpCircle, X, Eye } from 'lucide-react-native';
import { DatePicker } from '../../components/UI/DatePicker';
import { TradiePublicPreview } from '../../components/tradie/TradiePublicPreview';
import { useScreenNavigation } from '../../navigation/NavigationContext';
import { useAlert } from '../../components/UI/AlertProvider';
import { ReviewsList } from '../../components/UI/ReviewsList';
import { fetchTradieReviews, summarizeReviews, Review, ReviewSummary } from '../../services/reviewsService';
import { ReliabilityBadges } from '../../components/UI/ReliabilityBadges';
import { computeReliability, deriveBadges, ReliabilityBadge } from '../../services/reliabilityService';

export default function TradieProfileScreen() {
  const { user, signOut, setUser } = useAuth();
  const navigation = useScreenNavigation();
  const { showAlert } = useAlert();
  const { updateDocument, loading: saving } = useSave('users');
  const [editing, setEditing] = useState(false);
  const [formData, setFormData] = useState(() => initialForm(user));
  const [formError, setFormError] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [editTrades, setEditTrades] = useState<string[]>(
    (user as any)?.interestedTrades || (user as any)?.trades || []
  );
  const [editSuburbs, setEditSuburbs] = useState<string[]>(
    (user as any)?.interestedSuburbs || (user as any)?.suburbs || []
  );
  const [newSuburb, setNewSuburb] = useState('');

  // Reviews
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewSummary, setReviewSummary] = useState<ReviewSummary>({
    average: 0,
    total: 0,
    distribution: [0, 0, 0, 0, 0],
  });
  const [reviewsLoading, setReviewsLoading] = useState(true);

  // Reliability badges
  const [badges, setBadges] = useState<ReliabilityBadge[]>([]);

  useEffect(() => {
    let active = true;
    if (!user?.id) return;
    setReviewsLoading(true);
    fetchTradieReviews(user.id)
      .then((data) => {
        if (!active) return;
        setReviews(data);
        setReviewSummary(summarizeReviews(data));
      })
      .finally(() => {
        if (active) setReviewsLoading(false);
      });

    computeReliability(user.id, {
      rating: (user as any)?.rating,
      totalJobs: (user as any)?.totalJobs,
    })
      .then((metrics) => {
        if (active) setBadges(deriveBadges(metrics));
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [user?.id]);

  const addSuburb = () => {
    const s = newSuburb.trim();
    if (s && !editSuburbs.includes(s)) {
      setEditSuburbs([...editSuburbs, s]);
    }
    setNewSuburb('');
  };

  const handleSave = async () => {
    if (!user) return;
    try {
      const abn = formData.abn.replace(/\s+/g, '');
      if (abn && !/^\d{11}$/.test(abn)) {
        setFormError('An ABN has 11 digits.');
        return;
      }
      setFormError(null);
      const expiry = formData.insuranceExpiry && !isNaN(formData.insuranceExpiry.getTime()) ? formData.insuranceExpiry : null;
      const updates = {
        businessName: formData.businessName,
        abn,
        licenceDetails: {
          ...((user as any)?.licenceDetails || {}),
          licenceNumber: formData.licenceNumber,
        },
        insuranceDetails: {
          ...((user as any)?.insuranceDetails || {}),
          policyNumber: formData.policyNumber.trim(),
          policyHolderName: formData.policyHolderName.trim(),
          liabilityLimit: formData.liabilityLimit.trim(),
          ...(expiry ? { expiryDate: expiry } : {}),
        },
        interestedTrades: editTrades,
        interestedSuburbs: editSuburbs,
      };
      await updateDocument(user.id, updates);
      setUser({ ...user, ...updates } as any);
      setEditing(false);
      showAlert('Success', 'Profile updated successfully!', undefined, { tone: 'success' });
    } catch (error) {
      console.error('Error updating profile:', error);
      showAlert('Error', 'Failed to update profile', undefined, { tone: 'destructive' });
    }
  };

  const handleLogout = () => {
    showAlert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Logout', style: 'destructive', onPress: confirmLogout },
      ],
      { tone: 'destructive' }
    );
  };

  const confirmLogout = async () => {
    try {
      await signOut();
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const displayName = (user as any)?.firstName || (user as any)?.lastName
    ? `${(user as any)?.firstName || ''} ${(user as any)?.lastName || ''}`.trim()
    : 'Tradie';

  const avatarLetter = displayName.charAt(0).toUpperCase();
  const rating = (user as any)?.rating ?? 0;
  const totalJobs = (user as any)?.totalJobs ?? 0;
  const trades: string[] = (user as any)?.interestedTrades || (user as any)?.trades || [];
  const suburbs: string[] = (user as any)?.interestedSuburbs || (user as any)?.suburbs || [];

  return (
    <Container scrollable={false} style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.content}>
          {/* Avatar + Name + Stats */}
          <View style={styles.header}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{avatarLetter}</Text>
            </View>
            <Text style={styles.name}>{displayName}</Text>
            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Star size={14} color={theme.colors.warning} />
                <Text style={styles.statText}>{rating.toFixed(1)}</Text>
              </View>
              <View style={styles.statItem}>
                <Briefcase size={14} color={theme.colors.primary} />
                <Text style={styles.statText}>{totalJobs} jobs</Text>
              </View>
            </View>
            {badges.length > 0 && (
              <View style={styles.badgesWrap}>
                <ReliabilityBadges badges={badges} />
              </View>
            )}
            <SimpleButton
              title="Preview as customers see it"
              testID="btn-preview-profile"
              variant="outline"
              size="small"
              leftIcon={<Eye size={16} color={theme.colors.primary} />}
              onPress={() => setShowPreview(true)}
              style={styles.previewButton}
            />
          </View>

          {/* Editable Fields */}
          {editing ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Edit Details</Text>

              <Input
                label="Business Name"
                value={formData.businessName}
                onChangeText={(value: string) => setFormData(prev => ({ ...prev, businessName: value }))}
              />
              <Input
                label="ABN"
                value={formData.abn}
                keyboardType="number-pad"
                placeholder="11 digits"
                onChangeText={(value: string) => setFormData(prev => ({ ...prev, abn: value }))}
              />
              <Input
                label="Licence Number"
                value={formData.licenceNumber}
                onChangeText={(value: string) => setFormData(prev => ({ ...prev, licenceNumber: value }))}
              />

              <Text style={styles.editGroup}>Insurance</Text>
              <Input
                label="Policy Number"
                value={formData.policyNumber}
                onChangeText={(value: string) => setFormData(prev => ({ ...prev, policyNumber: value }))}
              />
              <Input
                label="Policy Holder"
                value={formData.policyHolderName}
                onChangeText={(value: string) => setFormData(prev => ({ ...prev, policyHolderName: value }))}
              />
              <DatePicker
                label="Insurance Expiry Date"
                value={formData.insuranceExpiry}
                onDateChange={(d) => setFormData(prev => ({ ...prev, insuranceExpiry: d }))}
                placeholder="Select expiry date"
                popoverStyle={styles.datePopover}
              />
              <Input
                label="Liability Limit"
                value={formData.liabilityLimit}
                placeholder="e.g. 5000000"
                onChangeText={(value: string) => setFormData(prev => ({ ...prev, liabilityLimit: value }))}
              />
              {formError ? <Text style={styles.formError} testID="profile-form-error">{formError}</Text> : null}

              <Text style={styles.editLabel}>Trades</Text>
              <TradeSelector selectedTrades={editTrades} onTradesChange={setEditTrades} />

              <Text style={styles.editLabel}>Service Suburbs (postcodes)</Text>
              <View style={styles.suburbInputRow}>
                <TextInput
                  style={styles.suburbInput}
                  value={newSuburb}
                  onChangeText={setNewSuburb}
                  placeholder="e.g. 2026"
                  placeholderTextColor={theme.colors.text.tertiary}
                  keyboardType="number-pad"
                  onSubmitEditing={addSuburb}
                />
                <TouchableOpacity style={styles.addSuburbBtn} onPress={addSuburb}>
                  <Text style={styles.addSuburbBtnText}>Add</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.tagContainer}>
                {editSuburbs.map((s) => (
                  <TouchableOpacity key={s} style={[styles.tag, styles.suburbTag]} onPress={() => setEditSuburbs(editSuburbs.filter((x) => x !== s))}>
                    <Text style={styles.suburbTagText}>{s}</Text>
                    <X size={12} color="#1e40af" />
                  </TouchableOpacity>
                ))}
              </View>

              <View style={styles.editActions}>
                <SimpleButton
                  title="Cancel"
                  onPress={() => {
                    setEditing(false);
                    setFormData(initialForm(user));
                    setFormError(null);
                    setEditTrades((user as any)?.interestedTrades || (user as any)?.trades || []);
                    setEditSuburbs((user as any)?.interestedSuburbs || (user as any)?.suburbs || []);
                  }}
                  variant="outline"
                  style={styles.actionButton}
                />
                <SimpleButton
                  title="Save"
                  onPress={handleSave}
                  loading={saving}
                  style={styles.actionButton}
                />
              </View>
            </View>
          ) : (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Business Details</Text>

              <View style={styles.profileView}>
                <View style={styles.profileItem}>
                  <Text style={styles.profileLabel}>Business Name</Text>
                  <Text style={styles.profileValue}>{(user as any)?.businessName || 'Not set'}</Text>
                </View>
                <View style={styles.profileItem}>
                  <Text style={styles.profileLabel}>ABN</Text>
                  <Text style={styles.profileValue}>{formatAbn((user as any)?.abn) || 'Not set'}</Text>
                </View>
                <View style={styles.profileItem}>
                  <Text style={styles.profileLabel}>Licence Number</Text>
                  <Text style={styles.profileValue}>
                    {(user as any)?.licenceDetails?.licenceNumber || (user as any)?.licenseNumber || 'Not set'}
                  </Text>
                </View>
                <View style={styles.profileItem}>
                  <Text style={styles.profileLabel}>Insurance</Text>
                  <Text style={styles.profileValue}>{insuranceSummary(user) || 'Not set'}</Text>
                </View>
              </View>

              <SimpleButton
                title="Edit Details"
                onPress={() => { setFormData(initialForm(user)); setEditing(true); }}
                style={styles.editButton}
              />
            </View>
          )}

          {/* Trades */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Trades</Text>
            {trades.length > 0 ? (
              <View style={styles.tagContainer}>
                {trades.map((trade) => (
                  <View key={trade} style={[styles.tag, styles.tradeTag]}>
                    <Text style={styles.tradeTagText}>{trade}</Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={styles.emptyText}>No trades set</Text>
            )}
          </View>

          {/* Suburbs */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Service Areas</Text>
            {suburbs.length > 0 ? (
              <View style={styles.tagContainer}>
                {suburbs.map((suburb) => (
                  <View key={suburb} style={[styles.tag, styles.suburbTag]}>
                    <Text style={styles.suburbTagText}>{suburb}</Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={styles.emptyText}>No suburbs set</Text>
            )}
          </View>

          {/* Reviews */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Reviews</Text>
            <ReviewsList
              reviews={reviews}
              summary={reviewSummary}
              loading={reviewsLoading}
              // Headline numbers come from the reviews themselves so the count
              // matches the star breakdown (jobs completed is not reviews).
              headlineAverage={reviewSummary.total > 0 ? reviewSummary.average : rating}
              headlineTotal={reviewSummary.total}
            />
          </View>

          {/* Settings & Help */}
          <View style={styles.section}>
            <TouchableOpacity style={styles.linkRow} onPress={() => navigation.navigate('Settings')}>
              <Settings size={18} color={theme.colors.text.secondary} />
              <Text style={styles.linkRowText}>Settings</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.linkRow} onPress={() => navigation.navigate('Help')}>
              <HelpCircle size={18} color={theme.colors.text.secondary} />
              <Text style={styles.linkRowText}>Help & FAQ</Text>
            </TouchableOpacity>
          </View>

          {/* Logout */}
          <SimpleButton
            title="Logout"
            onPress={handleLogout}
            variant="outline"
            style={styles.logoutButton}
          />
        </View>
      </ScrollView>

      {user?.id ? (
        <TradiePublicPreview
          visible={showPreview}
          onClose={() => setShowPreview(false)}
          tradieId={user.id}
          displayName={publicName(user)}
          rating={Number(rating) || 0}
          badges={badges}
          reviews={reviews}
          reviewSummary={reviewSummary}
          reviewsLoading={reviewsLoading}
        />
      ) : null}
    </Container>
  );
}

const toDate = (v: any): Date => {
  if (!v) return new Date(NaN);
  if (typeof v.toDate === 'function') return v.toDate();
  return new Date(v);
};

function initialForm(user: any) {
  const ins = user?.insuranceDetails || {};
  return {
    businessName: user?.businessName || '',
    abn: user?.abn || '',
    licenceNumber: user?.licenceDetails?.licenceNumber || user?.licenseNumber || '',
    policyNumber: ins.policyNumber || '',
    policyHolderName: ins.policyHolderName || '',
    insuranceExpiry: toDate(ins.expiryDate),
    liabilityLimit: ins.liabilityLimit != null ? String(ins.liabilityLimit) : '',
  };
}

/** The name on quotes: business name, else first + last (as the quote functions set it). */
function publicName(user: any): string {
  const full = [user?.firstName, user?.lastName].filter(Boolean).join(' ').trim();
  return user?.businessName || full || user?.displayName || 'Tradie';
}

function formatAbn(abn?: string): string {
  const d = (abn || '').replace(/\s+/g, '');
  return /^\d{11}$/.test(d) ? `${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5, 8)} ${d.slice(8)}` : d;
}

function insuranceSummary(user: any): string {
  const ins = user?.insuranceDetails;
  if (!ins?.policyNumber) return '';
  const expiry = toDate(ins.expiryDate);
  const parts = [`Policy ${ins.policyNumber}`];
  if (!isNaN(expiry.getTime())) parts.push(`expires ${expiry.toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' })}`);
  return parts.join(', ');
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: theme.spacing.xl,
    width: '100%', maxWidth: 900, alignSelf: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 32,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: theme.colors.primary + '20',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  avatarText: {
    fontSize: 32,
    fontWeight: theme.fontWeight.bold as any,
    color: theme.colors.primary,
  },
  name: {
    fontSize: 24,
    fontWeight: theme.fontWeight.bold as any,
    color: theme.colors.text.primary,
    marginBottom: 8,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 16,
    alignItems: 'center',
  },
  badgesWrap: {
    marginTop: 16,
    width: '100%',
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statText: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.text.secondary,
    fontWeight: theme.fontWeight.medium as any,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: theme.fontWeight.semibold as any,
    color: theme.colors.text.primary,
    marginBottom: 12,
  },
  profileView: {
    gap: 12,
  },
  profileItem: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border.light,
  },
  profileLabel: {
    fontSize: theme.fontSize.sm,
    fontWeight: theme.fontWeight.medium as any,
    color: theme.colors.text.secondary,
    marginBottom: 4,
  },
  profileValue: {
    fontSize: theme.fontSize.md,
    color: theme.colors.text.primary,
  },
  editActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
  },
  actionButton: {
    flex: 1,
  },
  editButton: {
    marginTop: 16,
  },
  previewButton: {
    marginTop: 16,
  },
  editGroup: {
    fontSize: theme.fontSize.md,
    fontWeight: '700',
    color: theme.colors.text.primary,
    marginTop: 8,
    marginBottom: 8,
  },
  datePopover: {
    width: '100%',
    maxWidth: 360,
    alignSelf: 'flex-start',
  },
  formError: {
    color: theme.colors.error,
    fontSize: theme.fontSize.sm,
    marginBottom: 8,
  },
  editLabel: {
    fontSize: theme.fontSize.sm,
    fontWeight: theme.fontWeight.semibold as any,
    color: theme.colors.text.secondary,
    marginTop: 12,
    marginBottom: 8,
  },
  suburbInputRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  suburbInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: theme.colors.border.medium,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: theme.colors.text.primary,
  },
  addSuburbBtn: {
    paddingHorizontal: 16,
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: theme.colors.primary,
  },
  addSuburbBtnText: { color: '#fff', fontWeight: '600' },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border.light,
  },
  linkRowText: {
    fontSize: theme.fontSize.md,
    color: theme.colors.text.primary,
  },
  tagContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tag: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  tradeTag: {
    backgroundColor: '#dcfce7',
  },
  tradeTagText: {
    color: '#166534',
    fontSize: theme.fontSize.sm,
    fontWeight: theme.fontWeight.medium as any,
  },
  suburbTag: {
    backgroundColor: '#dbeafe',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  suburbTagText: {
    color: '#1e40af',
    fontSize: theme.fontSize.sm,
    fontWeight: theme.fontWeight.medium as any,
  },
  emptyText: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.text.tertiary,
    fontStyle: 'italic',
  },
  logoutButton: {
    marginTop: 8,
  },
});
