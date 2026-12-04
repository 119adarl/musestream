/**
 * =============================================================================
 * MUSEUM MAP — Native maps with wayfinding
 * =============================================================================
 *
 * Uses react-native-maps which renders:
 *   - MapKit on iOS (Apple Maps)
 *   - Google Maps on Android
 *
 * Features:
 *   - Museum floor plan overlay
 *   - Tour stop markers with stop number badges
 *   - Current user location (blue dot)
 *   - Route polyline between stops
 *   - Beacon proximity indicators
 *   - Auto-zoom to fit all stops
 */

import React, { useRef, useCallback, useEffect } from "react";
import { View, Text, Platform, StyleSheet } from "react-native";
import MapView, {
  Marker,
  Polyline,
  Overlay,
  PROVIDER_GOOGLE,
  PROVIDER_DEFAULT,
  type Region,
} from "react-native-maps";

// =============================================================================
// TYPES
// =============================================================================

export interface MapStop {
  id: string;
  index: number;
  title: string;
  latitude: number;
  longitude: number;
  isActive: boolean;
  isCompleted: boolean;
}

export interface MuseumMapProps {
  /** Museum center coordinates */
  center: { latitude: number; longitude: number };
  /** Tour stops as map markers */
  stops: MapStop[];
  /** Currently active stop index */
  activeStopIndex: number;
  /** Floor plan image overlay URL (optional) */
  floorPlanUrl?: string;
  /** Floor plan bounds (SW and NE corners) */
  floorPlanBounds?: {
    sw: { latitude: number; longitude: number };
    ne: { latitude: number; longitude: number };
  };
  /** Whether to show user location */
  showUserLocation?: boolean;
  /** Called when a stop marker is tapped */
  onStopPress?: (stopId: string) => void;
  /** Whether map is in compact mode (bottom sheet) */
  compact?: boolean;
}

// =============================================================================
// COMPONENT
// =============================================================================

export function MuseumMap({
  center,
  stops,
  activeStopIndex,
  floorPlanUrl,
  floorPlanBounds,
  showUserLocation = true,
  onStopPress,
  compact = false,
}: MuseumMapProps) {
  const mapRef = useRef<MapView>(null);

  // Auto-fit map to show all stops
  useEffect(() => {
    if (mapRef.current && stops.length > 0) {
      const coordinates = stops.map((s) => ({
        latitude: s.latitude,
        longitude: s.longitude,
      }));
      mapRef.current.fitToCoordinates(coordinates, {
        edgePadding: { top: 60, right: 40, bottom: 60, left: 40 },
        animated: true,
      });
    }
  }, [stops]);

  // Focus on active stop when it changes
  useEffect(() => {
    if (mapRef.current && activeStopIndex >= 0 && activeStopIndex < stops.length) {
      const stop = stops[activeStopIndex];
      mapRef.current.animateToRegion(
        {
          latitude: stop.latitude,
          longitude: stop.longitude,
          latitudeDelta: 0.001,
          longitudeDelta: 0.001,
        },
        500
      );
    }
  }, [activeStopIndex, stops]);

  // Route polyline coordinates
  const routeCoords = stops.map((s) => ({
    latitude: s.latitude,
    longitude: s.longitude,
  }));

  return (
    <View style={compact ? styles.compactContainer : styles.container}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFillObject}
        provider={Platform.OS === "android" ? PROVIDER_GOOGLE : PROVIDER_DEFAULT}
        initialRegion={{
          ...center,
          latitudeDelta: 0.005,
          longitudeDelta: 0.005,
        }}
        showsUserLocation={showUserLocation}
        showsMyLocationButton={!compact}
        showsCompass={!compact}
        showsIndoors={true}
        showsIndoorLevelPicker={!compact}
        mapType="standard"
        pitchEnabled={false}
        rotateEnabled={!compact}
      >
        {/* Floor plan overlay */}
        {floorPlanUrl && floorPlanBounds && (
          <Overlay
            image={{ uri: floorPlanUrl }}
            bounds={[
              [floorPlanBounds.sw.latitude, floorPlanBounds.sw.longitude],
              [floorPlanBounds.ne.latitude, floorPlanBounds.ne.longitude],
            ]}
            opacity={0.85}
          />
        )}

        {/* Route polyline */}
        {routeCoords.length > 1 && (
          <Polyline
            coordinates={routeCoords}
            strokeColor="#8B451380"
            strokeWidth={3}
            lineDashPattern={[6, 4]}
          />
        )}

        {/* Stop markers */}
        {stops.map((stop) => (
          <Marker
            key={stop.id}
            coordinate={{
              latitude: stop.latitude,
              longitude: stop.longitude,
            }}
            title={stop.title}
            onPress={() => onStopPress?.(stop.id)}
            tracksViewChanges={false}
          >
            <View
              style={[
                styles.markerContainer,
                stop.isActive && styles.markerActive,
                stop.isCompleted && styles.markerCompleted,
              ]}
            >
              <Text
                style={[
                  styles.markerText,
                  (stop.isActive || stop.isCompleted) && styles.markerTextLight,
                ]}
              >
                {stop.index + 1}
              </Text>
            </View>
          </Marker>
        ))}
      </MapView>
    </View>
  );
}

// =============================================================================
// STYLES
// =============================================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    borderRadius: 16,
    overflow: "hidden",
  },
  compactContainer: {
    height: 200,
    borderRadius: 12,
    overflow: "hidden",
  },
  markerContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    borderWidth: 2,
    borderColor: "#8B4513",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 4,
  },
  markerActive: {
    backgroundColor: "#8B4513",
    borderColor: "#6B3410",
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  markerCompleted: {
    backgroundColor: "#6B8E6B",
    borderColor: "#4A6B4A",
  },
  markerText: {
    fontFamily: "DMSans-Bold",
    fontSize: 13,
    color: "#8B4513",
  },
  markerTextLight: {
    color: "#FFFFFF",
  },
});
