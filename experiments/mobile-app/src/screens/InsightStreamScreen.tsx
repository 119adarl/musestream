// =============================================================================
// D14 Insight Stream Screen — Anonymous Shared Reflections
// Badge display, curiosity clusters, community intelligence
// Integrates with D10 (Collective Intelligence) via D12 API
// =============================================================================

import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  SafeAreaView,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useAccessibility } from '../hooks/useAccessibility';
import { useAppContext } from '../context/AppContext';
import { InsightApi } from '../services/api';
import { InsightCache } from '../services/offline';
import { BadgeDisplay } from '../components/BadgeDisplay';
import { CuriosityCluster as CuriosityClusterComponent } from '../components/CuriosityCluster';
import { InsightEntry, CuriosityCluster } from '../types';

interface InsightStreamScreenProps {
  navigation: any;
  route: { params: { museumId: string } };
}

export function InsightStreamScreen({ navigation, route }: InsightStreamScreenProps) {
  const { museumId } = route.params;
  const { colors, fonts, announce, haptic } = useAccessibility();
  const { state, dispatch } = useAppContext();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [showClusters, setShowClusters] = useState(false);
  const [clusters, setClusters] = useState<CuriosityCluster[]>([]);

  const loadInsights = useCallback(
    async (pageNum: number, append: boolean = false) => {
      try {
        const result = await InsightApi.getStream(museumId, pageNum);
        if (result.success) {
          if (append) {
            dispatch({ type: 'APPEND_INSIGHTS', payload: result.data });
          } else {
            dispatch({ type: 'SET_INSIGHTS', payload: result.data });
          }
          setHasMore(result.hasMore);
          // Cache for offline
          await InsightCache.setInsights(museumId, result.data);
        }
      } catch {
        // Fallback to cache
        if (!append) {
          const cached = await InsightCache.getInsights(museumId);
          dispatch({ type: 'SET_INSIGHTS', payload: cached });
        }
      }
    },
    [museumId, dispatch]
  );

  const loadClusters = useCallback(async () => {
    try {
      const result = await InsightApi.getClusters(museumId);
      if (result.success) {
        setClusters(result.data);
        dispatch({ type: 'SET_CURIOSITY_CLUSTERS', payload: result.data });
      }
    } catch {
      // Use cached
    }
  }, [museumId, dispatch]);

  const loadBadges = useCallback(async () => {
    if (!state.visitorHash) return;
    try {
      const result = await InsightApi.getBadges(state.visitorHash);
      if (result.success) {
        dispatch({ type: 'SET_BADGES', payload: result.data });
      }
    } catch {
      // Use cached
    }
  }, [state.visitorHash, dispatch]);

  useEffect(() => {
    (async () => {
      await Promise.all([loadInsights(1), loadClusters(), loadBadges()]);
      setLoading(false);
    })();
  }, [loadInsights, loadClusters, loadBadges]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    setPage(1);
    await loadInsights(1);
    setRefreshing(false);
  }, [loadInsights]);

  const onLoadMore = useCallback(async () => {
    if (!hasMore || loading) return;
    const nextPage = page + 1;
    setPage(nextPage);
    await loadInsights(nextPage, true);
  }, [page, hasMore, loading, loadInsights]);

  const handleUpvote = useCallback(
    async (insightId: string) => {
      haptic('light');
      try {
        await InsightApi.upvoteInsight(insightId);
        announce('Upvoted');
      } catch {
        // Offline
      }
    },
    [haptic, announce]
  );

  const renderInsight = ({ item }: { item: InsightEntry }) => (
    <View
      style={[styles.insightCard, { backgroundColor: colors.card, borderColor: colors.border }]}
      accessibilityRole="text"
      accessibilityLabel={`Anonymous reflection: ${item.text}. ${item.upvotes} upvotes.`}
    >
      {/* Badge */}
      {item.badgeType !== 'none' && (
        <View style={styles.insightBadge}>
          <BadgeDisplay type={item.badgeType} size="small" />
        </View>
      )}

      {/* Text */}
      <Text style={[styles.insightText, { color: colors.textPrimary, fontSize: fonts.body }]}>
        {item.text}
      </Text>

      {/* Meta */}
      <View style={styles.insightMeta}>
        <Text style={[styles.clusterLabel, { color: colors.accent, fontSize: fonts.caption }]}>
          {item.clusterId}
        </Text>
        <TouchableOpacity
          onPress={() => handleUpvote(item.id)}
          style={styles.upvoteButton}
          accessibilityRole="button"
          accessibilityLabel={`Upvote this reflection. Currently ${item.upvotes} upvotes`}
        >
          <Text style={[styles.upvoteText, { color: colors.textSecondary, fontSize: fonts.caption }]}>
            ▲ {item.upvotes}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text
          style={[styles.title, { color: colors.textPrimary, fontSize: fonts.h2 }]}
          accessibilityRole="header"
        >
          Community Insights
        </Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary, fontSize: fonts.body }]}>
          Anonymous reflections from fellow visitors
        </Text>
      </View>

      {/* Badges Banner */}
      {state.badges.length > 0 && (
        <View style={styles.badgesBanner}>
          <Text style={[styles.badgesTitle, { color: colors.textPrimary, fontSize: fonts.h3 }]}>
            Your Badges
          </Text>
          <View style={styles.badgesRow}>
            {state.badges.map((badge) => (
              <BadgeDisplay
                key={badge.type}
                type={badge.type}
                size="medium"
                label={badge.label}
              />
            ))}
          </View>
        </View>
      )}

      {/* Toggle: Stream vs Clusters */}
      <View style={styles.toggleRow}>
        <TouchableOpacity
          style={[
            styles.toggleButton,
            !showClusters && { borderBottomColor: colors.primary, borderBottomWidth: 2 },
          ]}
          onPress={() => setShowClusters(false)}
          accessibilityRole="tab"
          accessibilityState={{ selected: !showClusters }}
        >
          <Text
            style={[
              styles.toggleText,
              {
                color: !showClusters ? colors.primary : colors.textMuted,
                fontSize: fonts.button,
              },
            ]}
          >
            Reflections
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.toggleButton,
            showClusters && { borderBottomColor: colors.primary, borderBottomWidth: 2 },
          ]}
          onPress={() => setShowClusters(true)}
          accessibilityRole="tab"
          accessibilityState={{ selected: showClusters }}
        >
          <Text
            style={[
              styles.toggleText,
              {
                color: showClusters ? colors.primary : colors.textMuted,
                fontSize: fonts.button,
              },
            ]}
          >
            Curiosity Clusters
          </Text>
        </TouchableOpacity>
      </View>

      {/* Content */}
      {loading ? (
        <ActivityIndicator
          size="large"
          color={colors.primary}
          style={styles.loader}
          accessibilityLabel="Loading insights"
        />
      ) : showClusters ? (
        <FlatList
          data={clusters}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <CuriosityClusterComponent cluster={item} />}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <Text style={[styles.emptyText, { color: colors.textMuted, fontSize: fonts.body }]}>
              No curiosity clusters yet.
            </Text>
          }
        />
      ) : (
        <FlatList
          data={state.insightStream}
          keyExtractor={(item) => item.id}
          renderItem={renderInsight}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.primary}
            />
          }
          onEndReached={onLoadMore}
          onEndReachedThreshold={0.5}
          ListEmptyComponent={
            <Text style={[styles.emptyText, { color: colors.textMuted, fontSize: fonts.body }]}>
              No reflections yet. Be the first to share!
            </Text>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 8 },
  title: { fontWeight: '700', marginBottom: 4 },
  subtitle: { marginBottom: 8 },
  badgesBanner: { paddingHorizontal: 24, paddingBottom: 12 },
  badgesTitle: { fontWeight: '600', marginBottom: 8 },
  badgesRow: { flexDirection: 'row', gap: 12, flexWrap: 'wrap' },
  toggleRow: {
    flexDirection: 'row',
    paddingHorizontal: 24,
    marginBottom: 8,
  },
  toggleButton: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    minHeight: 44,
    justifyContent: 'center',
  },
  toggleText: { fontWeight: '600' },
  list: { paddingHorizontal: 24, paddingBottom: 24 },
  insightCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
  },
  insightBadge: { marginBottom: 8 },
  insightText: { lineHeight: 22, marginBottom: 12 },
  insightMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  clusterLabel: { fontWeight: '500' },
  upvoteButton: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center' },
  upvoteText: { fontWeight: '600' },
  loader: { flex: 1, justifyContent: 'center' },
  emptyText: { textAlign: 'center', marginTop: 48 },
});
