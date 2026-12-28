import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { theme } from '../../theme/theme';
import { SimpleButton } from '../UI/SimpleButton';

interface ListFooterProps {
  hasMore: boolean;
  loadingMore: boolean;
  onMore: () => void;
  /** Shown when there is nothing more to load. */
  endText?: string;
  moreLabel?: string;
  testID: string;
  error?: string | null;
}

/** "Show more" under a paged list, or a quiet end-of-list line. */
export function ListFooter({ hasMore, loadingMore, onMore, endText, moreLabel = 'Show more', testID, error }: ListFooterProps) {
  return (
    <View style={styles.wrap}>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {hasMore ? (
        <SimpleButton
          title={error ? 'Try again' : moreLabel}
          variant="outline"
          size="small"
          onPress={onMore}
          loading={loadingMore}
          testID={testID}
        />
      ) : endText ? (
        <Text style={styles.end}>{endText}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    paddingVertical: 16,
    gap: 8,
  },
  end: {
    fontSize: 13,
    color: theme.colors.text.tertiary,
  },
  error: {
    fontSize: 13,
    color: theme.colors.error,
    textAlign: 'center',
  },
});
