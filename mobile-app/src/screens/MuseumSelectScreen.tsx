// =============================================================================
// D14 Museum Select Screen
// Museum list + QR activation + anonymous default with opt-in identity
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
  Alert,
  TextInput,
  Modal,
} from 'react-native';
import { useAccessibility } from '../hooks/useAccessibility';
import { useTour } from '../hooks/useTour';
import { Museum } from '../types';

interface MuseumSelectScreenProps {
  navigation: any;
}

export function MuseumSelectScreen({ navigation }: MuseumSelectScreenProps) {
  const { colors, fonts, announce, haptic } = useAccessibility();
  const { museums, loadMuseums, startTour, activateViaQR } = useTour();
  const [loading, setLoading] = useState(true);
  const [showQR, setShowQR] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => {
    (async () => {
      await loadMuseums();
      setLoading(false);
    })();
  }, [loadMuseums]);

  const filteredMuseums = museums.filter(
    (m) =>
      m.name.toLowerCase().includes(search.toLowerCase()) ||
      m.city.toLowerCase().includes(search.toLowerCase())
  );

  const handleSelectMuseum = useCallback(
    async (museum: Museum) => {
      haptic('medium');
      announce(`Starting tour at ${museum.name}`);
      const session = await startTour(museum.id);
      if (session) {
        navigation.navigate('Tour', { museumId: museum.id });
      } else {
        Alert.alert(
          'Tour Unavailable',
          'Unable to start tour. Please check your connection and try again.',
          [{ text: 'OK' }]
        );
      }
    },
    [startTour, navigation, haptic, announce]
  );

  const handleQRScan = useCallback(
    async (data: string) => {
      setShowQR(false);
      haptic('success');
      const session = await activateViaQR(data);
      if (session) {
        navigation.navigate('Tour', { museumId: session.museumId });
      }
    },
    [activateViaQR, navigation, haptic]
  );

  const renderMuseum = ({ item }: { item: Museum }) => (
    <TouchableOpacity
      style={[styles.museumCard, { backgroundColor: colors.card, borderColor: colors.border }]}
      onPress={() => handleSelectMuseum(item)}
      accessibilityRole="button"
      accessibilityLabel={`${item.name}, ${item.city}. ${item.exhibitCount} exhibits, approximately ${item.averageTourMinutes} minutes`}
      accessibilityHint="Double tap to start tour"
    >
      <View style={styles.museumInfo}>
        <Text
          style={[styles.museumName, { color: colors.textPrimary, fontSize: fonts.h3 }]}
          numberOfLines={1}
        >
          {item.name}
        </Text>
        <Text
          style={[styles.museumCity, { color: colors.textSecondary, fontSize: fonts.body }]}
        >
          {item.city}, {item.country}
        </Text>
        <View style={styles.museumMeta}>
          <Text style={[styles.metaText, { color: colors.textMuted, fontSize: fonts.caption }]}>
            {item.exhibitCount} exhibits
          </Text>
          <Text style={[styles.metaDot, { color: colors.textMuted }]}>·</Text>
          <Text style={[styles.metaText, { color: colors.textMuted, fontSize: fonts.caption }]}>
            ~{item.averageTourMinutes} min
          </Text>
        </View>
      </View>
      <View
        style={[styles.arrow, { backgroundColor: colors.primaryLight }]}
        accessibilityElementsHidden={true}
      >
        <Text style={{ color: colors.textInverse, fontSize: 18 }}>→</Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text
          style={[styles.title, { color: colors.textPrimary, fontSize: fonts.h2 }]}
          accessibilityRole="header"
        >
          Choose a Museum
        </Text>

        {/* Search */}
        <TextInput
          style={[
            styles.searchInput,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              color: colors.textPrimary,
              fontSize: fonts.body,
            },
          ]}
          placeholder="Search museums..."
          placeholderTextColor={colors.textMuted}
          value={search}
          onChangeText={setSearch}
          accessibilityLabel="Search museums by name or city"
          autoCorrect={false}
        />
      </View>

      {/* QR Button */}
      <TouchableOpacity
        style={[styles.qrButton, { borderColor: colors.primary }]}
        onPress={() => {
          haptic('light');
          setShowQR(true);
        }}
        accessibilityRole="button"
        accessibilityLabel="Scan QR code to start tour instantly"
      >
        <Text style={[styles.qrText, { color: colors.primary, fontSize: fonts.body }]}>
          📷  Scan Museum QR Code
        </Text>
      </TouchableOpacity>

      {/* Museum List */}
      {loading ? (
        <ActivityIndicator
          size="large"
          color={colors.primary}
          style={styles.loader}
          accessibilityLabel="Loading museums"
        />
      ) : (
        <FlatList
          data={filteredMuseums}
          keyExtractor={(item) => item.id}
          renderItem={renderMuseum}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <Text
              style={[styles.emptyText, { color: colors.textMuted, fontSize: fonts.body }]}
              accessibilityLabel="No museums found"
            >
              No museums found. Pull down to refresh.
            </Text>
          }
          onRefresh={async () => {
            setLoading(true);
            await loadMuseums();
            setLoading(false);
          }}
          refreshing={loading}
        />
      )}

      {/* QR Scanner Modal */}
      <Modal visible={showQR} animationType="slide">
        <SafeAreaView style={[styles.qrModal, { backgroundColor: colors.background }]}>
          <Text
            style={[styles.qrTitle, { color: colors.textPrimary, fontSize: fonts.h2 }]}
            accessibilityRole="header"
          >
            Scan QR Code
          </Text>
          <Text style={[styles.qrInstructions, { color: colors.textSecondary, fontSize: fonts.body }]}>
            Point your camera at the museum's QR code
          </Text>
          {/* QR Scanner component would render here */}
          <View style={styles.qrPlaceholder}>
            <Text style={{ color: colors.textMuted }}>Camera viewfinder</Text>
          </View>
          <TouchableOpacity
            style={[styles.cancelButton, { backgroundColor: colors.error }]}
            onPress={() => setShowQR(false)}
            accessibilityRole="button"
            accessibilityLabel="Cancel QR scanning"
          >
            <Text style={[styles.cancelText, { color: colors.textInverse, fontSize: fonts.button }]}>
              Cancel
            </Text>
          </TouchableOpacity>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 24, paddingTop: 16 },
  title: { fontWeight: '700', marginBottom: 16 },
  searchInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 48,
    marginBottom: 12,
  },
  qrButton: {
    marginHorizontal: 24,
    borderWidth: 1.5,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: 16,
    borderStyle: 'dashed',
    minHeight: 48,
  },
  qrText: { fontWeight: '500' },
  list: { paddingHorizontal: 24, paddingBottom: 24 },
  museumCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 12,
    minHeight: 88,
  },
  museumInfo: { flex: 1 },
  museumName: { fontWeight: '600', marginBottom: 4 },
  museumCity: { marginBottom: 6 },
  museumMeta: { flexDirection: 'row', alignItems: 'center' },
  metaText: {},
  metaDot: { marginHorizontal: 6 },
  arrow: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
  loader: { flex: 1, justifyContent: 'center' },
  emptyText: { textAlign: 'center', marginTop: 48 },
  // QR Modal
  qrModal: { flex: 1, alignItems: 'center', paddingTop: 48 },
  qrTitle: { fontWeight: '700', marginBottom: 8 },
  qrInstructions: { marginBottom: 24 },
  qrPlaceholder: {
    width: 280,
    height: 280,
    borderRadius: 16,
    backgroundColor: '#333',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 32,
  },
  cancelButton: {
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 12,
    minHeight: 48,
  },
  cancelText: { fontWeight: '600' },
});
