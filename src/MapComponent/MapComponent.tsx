/* eslint-disable */
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  View,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  FlatList,
  TextInput,
  Platform,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import axios from "axios";
import { Text } from "../theme/BrandTypography";
import MapView, { PROVIDER_GOOGLE, type Region } from "react-native-maps";
import Geolocation from "@react-native-community/geolocation";
import Geocoder from "react-native-geocoding";
import Icon from "react-native-vector-icons/MaterialIcons";
import { useTranslation } from "react-i18next";
import { keys } from "../env";
import { useTheme } from "../Settings/ThemeContext";
import {
  resolveLocationCoords,
} from "../utils/bookingLocation";

export interface SelectedLocation {
  address: any;
  lat: number;
  lng: number;
}

interface LocationSearchResult {
  place_id: string | number;
  display_name: string;
  lat: string;
  lon: string;
}

interface MapComponentProps {
  style?: StyleProp<ViewStyle>;
  onLocationSelect: (data: SelectedLocation) => void;
  onLocationPending?: () => void;
  initialCenter?: { lat: number; lng: number } | null;
  savedLocation?: unknown;
  showSelectedAddress?: boolean;
}

const DEFAULT_CENTER = {
  latitude: 12.9716,
  longitude: 77.5946,
};

const MapComponent: React.FC<MapComponentProps> = ({
  style,
  onLocationSelect,
  onLocationPending,
  initialCenter,
  savedLocation,
  showSelectedAddress = true,
}) => {
  const { t } = useTranslation();
  const { colors, fontSize } = useTheme();
  const fontSizes =
    fontSize === "small"
      ? { small: 11, text: 12, input: 14 }
      : fontSize === "large"
        ? { small: 13, text: 16, input: 18 }
        : { small: 12, text: 14, input: 15 };

  const mapRef = useRef<MapView | null>(null);
  const onLocationSelectRef = useRef(onLocationSelect);
  onLocationSelectRef.current = onLocationSelect;
  const geocodeRequestRef = useRef(0);
  const searchRequestRef = useRef(0);

  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(
    null
  );
  const [address, setAddress] = useState("");
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<LocationSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showSearchResults, setShowSearchResults] = useState(false);

  const resolveSeedCenter = useCallback(() => {
    if (initialCenter) {
      return { latitude: initialCenter.lat, longitude: initialCenter.lng };
    }
    const stored = resolveLocationCoords(savedLocation);
    if (stored) {
      return { latitude: stored.lat, longitude: stored.lng };
    }
    return DEFAULT_CENTER;
  }, [initialCenter, savedLocation]);

  const [mapRegion, setMapRegion] = useState<Region>(() => {
    const seed = resolveSeedCenter();
    return {
      ...seed,
      latitudeDelta: 0.05,
      longitudeDelta: 0.05,
    };
  });

  useEffect(() => {
    Geocoder.init(keys.api_key);
  }, []);

  useEffect(() => {
    const query = searchQuery.trim();
    const requestId = ++searchRequestRef.current;

    if (query.length < 3) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    setSearchResults([]);
    setIsSearching(true);
    setSearchError("");
    const timeoutId = setTimeout(() => {
      void axios
        .get<LocationSearchResult[]>(
          "https://nominatim.openstreetmap.org/search",
          {
            params: { q: query, format: "json", limit: 5 },
            headers: {
              "User-Agent": "ReactNativeApp",
              "Accept-Language": "en",
            },
            timeout: 10000,
          }
        )
        .then((response) => {
          if (requestId === searchRequestRef.current) {
            setSearchResults(response.data || []);
          }
        })
        .catch((error: unknown) => {
          if (requestId === searchRequestRef.current) {
            console.error("Error searching location:", error);
            setSearchResults([]);
            setSearchError(
              "Address search is unavailable. Check your connection or try again."
            );
          }
        })
        .finally(() => {
          if (requestId === searchRequestRef.current) {
            setIsSearching(false);
          }
        });
    }, 500);

    return () => {
      clearTimeout(timeoutId);
      if (requestId === searchRequestRef.current) {
        searchRequestRef.current += 1;
      }
    };
  }, [searchQuery]);

  useEffect(() => {
    const seed = resolveSeedCenter();
    const nextRegion: Region = {
      latitude: seed.latitude,
      longitude: seed.longitude,
      latitudeDelta: 0.05,
      longitudeDelta: 0.05,
    };
    setMapRegion((prev) => ({
      ...prev,
      ...nextRegion,
    }));
    mapRef.current?.animateToRegion(nextRegion, 0);

    const stored = resolveLocationCoords(savedLocation);
    if (stored) {
      setUserLocation({ latitude: stored.lat, longitude: stored.lng });
      return;
    }

    Geolocation.getCurrentPosition(
      (position) => {
        const coords = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };
        setUserLocation(coords);
      },
      () => {
        setUserLocation(resolveSeedCenter());
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 }
    );
  }, [resolveSeedCenter, savedLocation]);

  const focusMapOn = useCallback((latitude: number, longitude: number) => {
    const nextRegion: Region = {
      latitude,
      longitude,
      latitudeDelta: 0.01,
      longitudeDelta: 0.01,
    };
    setMapRegion(nextRegion);
    mapRef.current?.animateToRegion(nextRegion, 350);
  }, []);

  const handleMapReady = useCallback(() => {
    const seed = resolveSeedCenter();
    const initialRegion: Region = {
      latitude: seed.latitude,
      longitude: seed.longitude,
      latitudeDelta: 0.05,
      longitudeDelta: 0.05,
    };
    setMapRegion(initialRegion);
    mapRef.current?.animateToRegion(initialRegion, 0);
  }, [resolveSeedCenter]);

  const reverseGeocode = useCallback(async (
    lat: number,
    lng: number,
    requestId: number
  ) => {
    setIsGeocoding(true);
    setAddress("Resolving address…");
    setSearchError("");
    let formattedAddress = "";

    try {
      const res = await Geocoder.from(lat, lng);
      formattedAddress = res.results?.[0]?.formatted_address || "";
    } catch {
      console.warn("Google reverse geocoding failed; trying the alternate geocoder.");
    }

    if (requestId !== geocodeRequestRef.current) return;

    if (!formattedAddress) {
      try {
        const response = await axios.get(
          "https://nominatim.openstreetmap.org/reverse",
          {
            params: { lat, lon: lng, format: "jsonv2" },
            headers: {
              "User-Agent": "ServeasoApp",
              "Accept-Language": "en",
            },
          }
        );
        formattedAddress = response.data?.display_name || "";
      } catch {
        console.warn("Alternate reverse geocoding failed.");
      }
    }

    if (requestId !== geocodeRequestRef.current) return;

    if (!formattedAddress) {
      setAddress("Address could not be identified.");
      setSearchError(
        "We couldn't find a named address for this pin. Try another point or search for a place."
      );
      setIsGeocoding(false);
      return;
    }

    setAddress(formattedAddress);
    setSearchError("");
    onLocationSelectRef.current({
      address: [{ formatted_address: formattedAddress }],
      lat,
      lng,
    });
    setIsGeocoding(false);
  }, []);

  const selectCoordinates = useCallback(
    (
      latitude: number,
      longitude: number,
      placeDetails?: {
        formatted_address?: string;
        address_components?: unknown[];
      },
      preserveZoom = false
    ) => {
      const requestId = ++geocodeRequestRef.current;
      onLocationPending?.();
      if (!preserveZoom) {
        focusMapOn(latitude, longitude);
      }
      setSearchError("");
      if (placeDetails) {
        const formattedAddress = placeDetails.formatted_address?.trim() || "";
        if (!formattedAddress) {
          setAddress("Address could not be identified.");
          setSearchError("The selected place did not return a readable address.");
          return;
        }
        setIsGeocoding(false);
        setAddress(formattedAddress);
        onLocationSelectRef.current({
          address: [placeDetails],
          lat: latitude,
          lng: longitude,
        });
      } else {
        setAddress("Resolving address…");
        setIsGeocoding(true);
        void reverseGeocode(latitude, longitude, requestId);
      }
    },
    [focusMapOn, onLocationPending, reverseGeocode]
  );

  const handleMapPress = (event: {
    nativeEvent: { coordinate: { latitude: number; longitude: number } };
  }) => {
    const { coordinate } = event.nativeEvent;
    const selectedRegion: Region = {
      ...mapRegion,
      latitude: coordinate.latitude,
      longitude: coordinate.longitude,
    };
    setMapRegion(selectedRegion);
    mapRef.current?.animateToRegion(selectedRegion, 250);
    selectCoordinates(
      coordinate.latitude,
      coordinate.longitude,
      undefined,
      true
    );
  };

  const handleGotoUserLocation = () => {
    const storedCoords = resolveLocationCoords(savedLocation);
    if (storedCoords) {
      selectCoordinates(storedCoords.lat, storedCoords.lng);
      return;
    }

    const loc = userLocation ?? resolveSeedCenter();
    selectCoordinates(loc.latitude, loc.longitude);
  };

  const handleSearchResultSelect = (result: LocationSearchResult) => {
    const latitude = Number(result.lat);
    const longitude = Number(result.lon);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      setSearchError("That search result did not include a valid location.");
      return;
    }

    setSearchQuery("");
    setSearchResults([]);
    setShowSearchResults(false);
    selectCoordinates(latitude, longitude, {
      formatted_address: result.display_name,
    });
  };

  return (
    <View style={[styles.root, style]}>
      <View style={[styles.toolbar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <View style={styles.searchRow}>
          <View style={styles.autocompleteWrap}>
            <View
              style={[
                styles.searchInputContainer,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Icon name="search" size={20} color={colors.textSecondary} />
              <TextInput
                style={[
                  styles.searchInput,
                  { color: colors.text, fontSize: fontSizes.input },
                ]}
                placeholder={t("locationSelector.enterAddressOrPlace", {
                  defaultValue: "Search for a place or address",
                })}
                placeholderTextColor={colors.placeholder}
                value={searchQuery}
                onChangeText={(value) => {
                  setSearchQuery(value);
                  setShowSearchResults(true);
                  setSearchError("");
                  onLocationPending?.();
                }}
                autoCorrect={false}
                returnKeyType="search"
              />
              {isSearching ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : searchQuery.length > 0 ? (
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Clear location search"
                  onPress={() => {
                    setSearchQuery("");
                    setSearchResults([]);
                    setShowSearchResults(false);
                    setSearchError("");
                  }}
                  hitSlop={8}
                >
                  <Icon name="close" size={20} color={colors.textSecondary} />
                </TouchableOpacity>
              ) : null}
            </View>
            {showSearchResults && searchQuery.trim().length >= 3 && (
              <View
                style={[
                  styles.searchResultsContainer,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                {isSearching ? (
                  <View style={styles.searchLoadingContainer}>
                    <ActivityIndicator size="small" color={colors.primary} />
                    <Text
                      style={[
                        styles.searchLoadingText,
                        { color: colors.textSecondary, fontSize: fontSizes.small },
                      ]}
                    >
                      Searching locations...
                    </Text>
                  </View>
                ) : searchResults.length > 0 ? (
                  <FlatList
                    data={searchResults}
                    keyExtractor={(item, index) => `${item.place_id}-${index}`}
                    keyboardShouldPersistTaps="always"
                    nestedScrollEnabled
                    style={styles.searchResultsList}
                    renderItem={({ item }) => (
                      <TouchableOpacity
                        style={[
                          styles.searchResultItem,
                          { borderBottomColor: colors.border },
                        ]}
                        onPress={() => handleSearchResultSelect(item)}
                      >
                        <Icon
                          name="location-on"
                          size={20}
                          color={colors.primary}
                        />
                        <View style={styles.searchResultText}>
                          <Text
                            style={[
                              styles.searchResultTitle,
                              { color: colors.text, fontSize: fontSizes.text },
                            ]}
                            numberOfLines={1}
                          >
                            {item.display_name.split(",")[0]}
                          </Text>
                          <Text
                            style={[
                              styles.searchResultSubtitle,
                              {
                                color: colors.textSecondary,
                                fontSize: fontSizes.small,
                              },
                            ]}
                            numberOfLines={2}
                          >
                            {item.display_name}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    )}
                  />
                ) : (
                  <Text
                    style={[
                      styles.noResultsText,
                      { color: colors.textSecondary, fontSize: fontSizes.small },
                    ]}
                  >
                    {searchError || "No matching locations found."}
                  </Text>
                )}
              </View>
            )}
          </View>
          <TouchableOpacity
            style={[styles.currentLocationBtn, { borderColor: colors.border, backgroundColor: colors.card }]}
            onPress={handleGotoUserLocation}
          >
            <Icon name="my-location" size={18} color={colors.primary} />
            <Text style={[styles.currentLocationText, { color: colors.text, fontSize: fontSizes.small }]}>
              {t("locationSelector.useCurrentLocation", { defaultValue: "Use my location" })}
            </Text>
          </TouchableOpacity>
        </View>
        <Text
          style={[
            styles.hint,
            {
              color: searchError ? colors.error : colors.textSecondary,
              fontSize: fontSizes.small,
            },
          ]}
        >
          {searchError ||
            t("locationSelector.tapOnMapToSelect", {
              defaultValue: "Tap on the map to choose the exact service address",
            })}
        </Text>
      </View>

      <View style={styles.mapWrap}>
        <MapView
          ref={mapRef}
          style={styles.map}
          provider={
            Platform.OS === "android" ? PROVIDER_GOOGLE : undefined
          }
          initialCamera={{
            center: {
              latitude: mapRegion.latitude,
              longitude: mapRegion.longitude,
            },
            heading: 0,
            pitch: 0,
            zoom: 14,
          }}
          onMapReady={handleMapReady}
          onPress={handleMapPress}
          onLongPress={handleMapPress}
          onRegionChangeComplete={setMapRegion}
          scrollEnabled
          zoomEnabled
          rotateEnabled={false}
          pitchEnabled={false}
        />
        <View pointerEvents="none" style={styles.centerPin}>
          <Icon name="location-on" size={44} color={colors.error} />
        </View>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Place a pin at the center of the map"
          style={[
            styles.placePinButton,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
          onPress={() =>
            selectCoordinates(mapRegion.latitude, mapRegion.longitude)
          }
        >
          <Icon name="add-location-alt" size={18} color={colors.primary} />
          <Text style={[styles.placePinText, { color: colors.text }]}>
            Place pin here
          </Text>
        </TouchableOpacity>
      </View>

      {showSelectedAddress && (
        <View style={[styles.addressPanel, { borderTopColor: colors.border, backgroundColor: colors.surface }]}>
          <Text style={[styles.addressLabel, { color: colors.textSecondary, fontSize: fontSizes.small }]}>
            {t("locationSelector.selectedAddress", { defaultValue: "Selected address" })}
          </Text>
          {isGeocoding ? (
            <View style={styles.addressLoadingRow}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={[styles.addressLoadingText, { color: colors.textSecondary }]}>
                Finding the full address...
              </Text>
            </View>
          ) : (
            <Text style={[styles.addressValue, { color: searchError ? colors.error : colors.text, fontSize: fontSizes.text }]}>
              {address || "—"}
            </Text>
          )}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    minHeight: 360,
    overflow: "visible",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  toolbar: {
    borderBottomWidth: 1,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
    zIndex: 10,
    elevation: 10,
  },
  searchRow: {
    gap: 8,
    zIndex: 20,
  },
  autocompleteWrap: {
    position: "relative",
    zIndex: 20,
    elevation: 20,
  },
  searchInputContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderRadius: 12,
    height: 44,
    paddingHorizontal: 12,
  },
  searchInput: {
    flex: 1,
    height: "100%",
    paddingVertical: 0,
  },
  searchResultsContainer: {
    position: "absolute",
    top: 48,
    left: 0,
    right: 0,
    borderWidth: 1,
    borderRadius: 12,
    maxHeight: 240,
    overflow: "hidden",
    elevation: 20,
    zIndex: 50,
  },
  searchResultsList: {
    maxHeight: 240,
  },
  searchLoadingContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 14,
  },
  searchLoadingText: {
    flex: 1,
  },
  searchResultItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  searchResultText: {
    flex: 1,
  },
  searchResultTitle: {
    fontWeight: "600",
    marginBottom: 2,
  },
  searchResultSubtitle: {
    lineHeight: 18,
  },
  noResultsText: {
    padding: 14,
  },
  currentLocationBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  currentLocationText: {
    fontWeight: "600",
  },
  hint: {
    lineHeight: 18,
  },
  mapWrap: {
    flex: 1,
    minHeight: 180,
    zIndex: 0,
    overflow: "hidden",
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
  },
  map: {
    ...StyleSheet.absoluteFillObject,
  },
  centerPin: {
    position: "absolute",
    left: "50%",
    top: "50%",
    width: 44,
    height: 44,
    marginLeft: -22,
    marginTop: -44,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 5,
    elevation: 5,
  },
  placePinButton: {
    position: "absolute",
    bottom: 12,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 9,
    elevation: 4,
    zIndex: 5,
  },
  placePinText: {
    fontSize: 13,
    fontWeight: "600",
  },
  addressPanel: {
    borderTopWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  addressLabel: {
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  addressLoadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 8,
  },
  addressLoadingText: {
    fontSize: 13,
  },
  addressValue: {
    marginTop: 6,
    minHeight: 40,
    lineHeight: 20,
  },
});

export default MapComponent;
