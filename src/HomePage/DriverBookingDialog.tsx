import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import Icon from "react-native-vector-icons/MaterialIcons";
import LinearGradient from "react-native-linear-gradient";
import dayjs from "dayjs";
import DribbbleDateTimePicker from "../common/DribbbleDateTimePicker";
import MapComponent, {
  type SelectedLocation,
} from "../MapComponent/MapComponent";
import { Text } from "../theme/BrandTypography";
import { useTheme } from "../Settings/ThemeContext";
import { HOME_PAGE_GRADIENT } from "../theme/brandColors";
import { keys } from "../env";

type DriverBookingType = "On Demand" | "Short term" | "Monthly";

interface DriverBookingDialogProps {
  open: boolean;
  onClose: () => void;
}

const bookingTypes: DriverBookingType[] = [
  "On Demand",
  "Short term",
  "Monthly",
];

interface DriverRouteLocation {
  label: string;
  lat: number;
  lng: number;
}

interface RouteDistanceResult {
  routeKey: string;
  distance: string;
}

interface RouteDistanceError {
  routeKey: string;
  message: string;
}

type RouteField = "pickup" | "destination";

const DriverBookingDialog: React.FC<DriverBookingDialogProps> = ({
  open,
  onClose,
}) => {
  const { colors, isDarkMode } = useTheme();
  const [bookingType, setBookingType] =
    useState<DriverBookingType>("On Demand");
  const [dateTime, setDateTime] = useState<Date | null>(null);
  const [selectedTime, setSelectedTime] = useState("");
  const [pickupLocation, setPickupLocation] =
    useState<DriverRouteLocation | null>(null);
  const [destinationLocation, setDestinationLocation] =
    useState<DriverRouteLocation | null>(null);
  const [roundTrip, setRoundTrip] = useState(false);
  const [activeRouteField, setActiveRouteField] = useState<RouteField | null>(
    null
  );
  const [mapSelection, setMapSelection] = useState<DriverRouteLocation | null>(
    null
  );
  const [calculatedDistance, setCalculatedDistance] =
    useState<RouteDistanceResult | null>(null);
  const [distanceError, setDistanceError] = useState<RouteDistanceError | null>(
    null
  );
  const [calculatingRouteKey, setCalculatingRouteKey] = useState("");
  const distanceRequestId = useRef(0);

  const locationBeingEdited =
    activeRouteField === "pickup" ? pickupLocation : destinationLocation;
  const currentRouteKey =
    pickupLocation && destinationLocation
      ? `${pickupLocation.lat},${pickupLocation.lng}>${destinationLocation.lat},${destinationLocation.lng}:${roundTrip}`
      : "";
  const currentDistance =
    calculatedDistance?.routeKey === currentRouteKey
      ? calculatedDistance.distance
      : null;
  const currentDistanceError =
    distanceError?.routeKey === currentRouteKey ? distanceError.message : null;
  const isCalculatingDistance = calculatingRouteKey === currentRouteKey;

  const formatLocation = (location: SelectedLocation): DriverRouteLocation => {
    const firstAddress = Array.isArray(location.address)
      ? location.address[0]
      : location.address;
    const label =
      typeof firstAddress === "string"
        ? firstAddress
        : firstAddress?.formatted_address;
    return {
      label:
        typeof label === "string" && label.trim()
          ? label.trim()
          : `Pinned location (${location.lat.toFixed(
              5
            )}, ${location.lng.toFixed(5)})`,
      lat: location.lat,
      lng: location.lng,
    };
  };

  const openRoutePicker = (field: RouteField) => {
    setActiveRouteField(field);
    setMapSelection(null);
  };

  const handleMapLocationSelect = (location: SelectedLocation) => {
    setMapSelection(formatLocation(location));
  };

  const confirmMapLocation = () => {
    if (!activeRouteField || !mapSelection) return;
    if (activeRouteField === "pickup") {
      setPickupLocation(mapSelection);
    } else {
      setDestinationLocation(mapSelection);
    }
    setActiveRouteField(null);
    setMapSelection(null);
  };

  useEffect(() => {
    const requestId = ++distanceRequestId.current;
    if (
      bookingType !== "On Demand" ||
      !pickupLocation ||
      !destinationLocation
    ) {
      setCalculatingRouteKey("");
      return;
    }

    const routeKey = currentRouteKey;
    setDistanceError(null);
    setCalculatingRouteKey(routeKey);
    const origin = `${pickupLocation.lat},${pickupLocation.lng}`;
    const destination = roundTrip
      ? origin
      : `${destinationLocation.lat},${destinationLocation.lng}`;
    const waypoints = roundTrip
      ? `&waypoints=${encodeURIComponent(
          `${destinationLocation.lat},${destinationLocation.lng}`
        )}`
      : "";

    const calculateDistance = async () => {
      try {
        let meters = 0;

        if (keys.api_key) {
          try {
            const googleUrl =
              "https://maps.googleapis.com/maps/api/directions/json" +
              `?origin=${encodeURIComponent(origin)}` +
              `&destination=${encodeURIComponent(destination)}` +
              `&mode=driving${waypoints}&key=${encodeURIComponent(
                keys.api_key
              )}`;
            const response = await fetch(googleUrl);
            const data = (await response.json()) as {
              status?: string;
              routes?: Array<{
                legs?: Array<{ distance?: { value?: number } }>;
              }>;
            };
            const legs = data.routes?.[0]?.legs ?? [];
            if (response.ok && data.status === "OK") {
              meters = legs.reduce(
                (total, leg) => total + (leg.distance?.value ?? 0),
                0
              );
            } else {
              console.warn(
                "Google driving distance request failed:",
                data.status
              );
            }
          } catch (error) {
            console.warn(
              "Google driving distance unavailable; trying the route fallback.",
              error
            );
          }
        }

        if (!meters) {
          const routePoints = [
            `${pickupLocation.lng},${pickupLocation.lat}`,
            `${destinationLocation.lng},${destinationLocation.lat}`,
            ...(roundTrip
              ? [`${pickupLocation.lng},${pickupLocation.lat}`]
              : []),
          ].join(";");
          const fallbackUrl =
            `https://router.project-osrm.org/route/v1/driving/${routePoints}` +
            "?overview=false&steps=false";
          const response = await fetch(fallbackUrl);
          const data = (await response.json()) as {
            code?: string;
            message?: string;
            routes?: Array<{ distance?: number }>;
          };
          if (!response.ok || data.code !== "Ok") {
            console.error(
              "Fallback driving distance request failed:",
              data.code,
              data.message
            );
            throw new Error("Unable to calculate driving distance.");
          }
          meters = data.routes?.[0]?.distance ?? 0;
        }

        if (!meters) {
          throw new Error("The selected locations have no driving route.");
        }

        if (requestId === distanceRequestId.current) {
          setCalculatedDistance({
            routeKey,
            distance: `${Number((meters / 1000).toFixed(1))} km`,
          });
        }
      } catch {
        if (requestId === distanceRequestId.current) {
          setDistanceError({
            routeKey,
            message:
              "Could not calculate driving distance. Check the locations or try again.",
          });
        }
      } finally {
        if (requestId === distanceRequestId.current) {
          setCalculatingRouteKey("");
        }
      }
    };

    void calculateDistance();
    return () => {
      if (requestId === distanceRequestId.current) {
        distanceRequestId.current += 1;
      }
    };
  }, [
    bookingType,
    currentRouteKey,
    destinationLocation,
    pickupLocation,
    roundTrip,
  ]);

  const cancelRoutePicker = () => {
    setActiveRouteField(null);
    setMapSelection(null);
  };

  const handleClose = () => {
    setBookingType("On Demand");
    setDateTime(null);
    setSelectedTime("");
    setPickupLocation(null);
    setDestinationLocation(null);
    setRoundTrip(false);
    setActiveRouteField(null);
    setMapSelection(null);
    onClose();
  };

  const handleBooking = () => {
    if (!dateTime || !selectedTime) {
      Alert.alert("Choose a date and time", "Select when you need the driver.");
      return;
    }

    if (
      bookingType === "On Demand" &&
      (!pickupLocation || !destinationLocation)
    ) {
      Alert.alert(
        "Complete trip details",
        "Choose both pickup and destination locations."
      );
      return;
    }

    if (bookingType === "On Demand" && !currentDistance) {
      Alert.alert(
        "Distance is not ready",
        currentDistanceError ??
          "Wait for the driving distance to finish calculating, then try again."
      );
      return;
    }

    let tripDetails = "";
    if (bookingType === "On Demand") {
      tripDetails = `\nPickup: ${pickupLocation?.label}\nDestination: ${destinationLocation?.label}\nEstimated driving distance: ${currentDistance}`;
      if (roundTrip) {
        tripDetails += `\nReturn: ${destinationLocation?.label} to ${pickupLocation?.label}`;
      }
    }
    Alert.alert(
      "Driver booking demo",
      `${bookingType} driver requested for ${dayjs(dateTime).format(
        "DD MMM YYYY"
      )} at ${selectedTime}.${tripDetails}\n\nNo booking was sent to a server.`,
      [{ text: "Done", onPress: handleClose }]
    );
  };

  const renderVehicleNotice = () => (
    <View
      accessibilityLiveRegion="polite"
      style={[
        styles.vehicleNotice,
        {
          backgroundColor: colors.primary + "15",
          borderColor: colors.primary + "40",
        },
      ]}
    >
      <Icon name="info-outline" size={21} color={colors.primary} />
      <View style={styles.vehicleNoticeCopy}>
        <Text
          style={[styles.vehicleNoticeTitle, { color: colors.primary }]}
        >
          Your car is not included
        </Text>
        <Text
          style={[styles.vehicleNoticeText, { color: colors.textSecondary }]}
        >
          ServEase provides professional drivers only. Please book if you have
          a car for the driver to use.
        </Text>
      </View>
    </View>
  );

  return (
    <Modal
      visible={open}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={activeRouteField ? cancelRoutePicker : handleClose}
    >
      <View style={[styles.overlay, { backgroundColor: colors.overlay }]}>
        <View
          style={[
            styles.sheet,
            activeRouteField && styles.mapSheet,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          {activeRouteField ? (
            <View style={styles.mapPicker}>
              <View
                style={[styles.mapHeader, { borderBottomColor: colors.border }]}
              >
                <TouchableOpacity
                  onPress={cancelRoutePicker}
                  accessibilityRole="button"
                  accessibilityLabel="Back to driver booking"
                  hitSlop={8}
                  style={styles.mapBackButton}
                >
                  <Icon name="arrow-back" size={22} color={colors.primary} />
                </TouchableOpacity>
                <View style={styles.mapHeaderCopy}>
                  <Text style={[styles.title, { color: colors.text }]}>
                    {activeRouteField === "pickup"
                      ? "Choose pickup"
                      : "Choose destination"}
                  </Text>
                  <Text
                    style={[styles.subtitle, { color: colors.textSecondary }]}
                  >
                    Search an address, tap the map, or move the map and place a
                    pin.
                  </Text>
                </View>
              </View>

              {renderVehicleNotice()}

              <MapComponent
                key={activeRouteField}
                style={styles.mapView}
                initialCenter={locationBeingEdited}
                onLocationSelect={handleMapLocationSelect}
                onLocationPending={() => setMapSelection(null)}
                showSelectedAddress={false}
              />

              <View
                style={[
                  styles.mapFooter,
                  {
                    borderTopColor: colors.border,
                    backgroundColor: colors.surface,
                  },
                ]}
              >
                <View style={styles.mapAddressCopy}>
                  <Text
                    style={[
                      styles.mapAddressLabel,
                      { color: colors.textSecondary },
                    ]}
                  >
                    Selected location
                  </Text>
                  <Text
                    style={[styles.mapAddress, { color: colors.text }]}
                    numberOfLines={2}
                  >
                    {mapSelection?.label ??
                      "Search or tap the map to select a pin"}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={confirmMapLocation}
                  disabled={!mapSelection}
                  accessibilityRole="button"
                  style={[
                    styles.mapConfirmButton,
                    {
                      backgroundColor: mapSelection
                        ? colors.primary
                        : colors.border,
                    },
                  ]}
                >
                  <Text style={styles.bookButtonText}>Use this location</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <>
              <View
                style={[
                  styles.header,
                  { borderBottomColor: "rgba(255,255,255,0.24)" },
                ]}
              >
                <LinearGradient
                  colors={[...HOME_PAGE_GRADIENT]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  pointerEvents="none"
                  style={StyleSheet.absoluteFill}
                />
                <View style={styles.titleRow}>
                  <View
                    style={styles.titleIcon}
                  >
                    <Icon
                      name="directions-car"
                      size={23}
                      color="#FFFFFF"
                    />
                  </View>
                  <View style={styles.titleCopy}>
                    <Text style={styles.title}>
                      Book a Driver
                    </Text>
                    <Text style={styles.subtitle}>
                      Choose a schedule and tell us about your trip.
                    </Text>
                  </View>
                </View>
                <TouchableOpacity
                  onPress={handleClose}
                  accessibilityRole="button"
                  accessibilityLabel="Close driver booking"
                  hitSlop={10}
                  style={styles.closeButton}
                >
                  <Icon name="close" size={22} color="#FFFFFF" />
                </TouchableOpacity>
              </View>

              {renderVehicleNotice()}

              <ScrollView
                style={styles.scrollView}
                contentContainerStyle={styles.content}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                <Text style={[styles.sectionTitle, { color: colors.text }]}>
                  Booking type
                </Text>
                <View style={styles.typeRow}>
                  {bookingTypes.map((type) => {
                    const selected = bookingType === type;
                    return (
                      <TouchableOpacity
                        key={type}
                        onPress={() => setBookingType(type)}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        style={[
                          styles.typeButton,
                          {
                            backgroundColor: selected
                              ? colors.primary + "18"
                              : colors.card,
                            borderColor: selected
                              ? colors.primary
                              : colors.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.typeButtonText,
                            {
                              color: selected
                                ? colors.primary
                                : colors.textSecondary,
                            },
                            selected && styles.selectedTypeButtonText,
                          ]}
                        >
                          {type}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <View
                  style={[
                    styles.notice,
                    {
                      backgroundColor: isDarkMode ? colors.surface2 : "#EFF6FF",
                      borderColor: isDarkMode ? colors.border : "#BFDBFE",
                    },
                  ]}
                >
                  <Icon name="info-outline" size={19} color={colors.primary} />
                  <Text
                    style={[styles.noticeText, { color: colors.textSecondary }]}
                  >
                    {bookingType === "On Demand"
                      ? "Add your pickup location and estimated distance for this trip."
                      : "Distance and pickup details are not needed. Charges will be based on the driver's working hours."}
                  </Text>
                </View>

                {bookingType === "On Demand" ? (
                  <>
                    {(
                      [
                        {
                          field: "pickup" as const,
                          title: "Pickup location",
                          location: pickupLocation,
                        },
                        {
                          field: "destination" as const,
                          title: "Going destination",
                          location: destinationLocation,
                        },
                      ] as const
                    ).map(({ field, title, location }) => (
                      <View key={field}>
                        <Text
                          style={[styles.fieldLabel, { color: colors.text }]}
                        >
                          {title} *
                        </Text>
                        <TouchableOpacity
                          onPress={() => openRoutePicker(field)}
                          accessibilityRole="button"
                          accessibilityLabel={`${title}, choose by search or map`}
                          style={[
                            styles.locationButton,
                            {
                              backgroundColor: colors.card,
                              borderColor: colors.border,
                            },
                          ]}
                        >
                          <Icon
                            name={location ? "location-on" : "add-location-alt"}
                            size={22}
                            color={colors.primary}
                          />
                          <View style={styles.locationButtonCopy}>
                            <Text
                              style={[
                                styles.locationButtonTitle,
                                {
                                  color: location
                                    ? colors.text
                                    : colors.textSecondary,
                                },
                              ]}
                              numberOfLines={2}
                            >
                              {location?.label ?? "Search or pin a location"}
                            </Text>
                            <Text
                              style={[
                                styles.locationButtonHint,
                                { color: colors.textTertiary },
                              ]}
                            >
                              Search by name or choose a map pin
                            </Text>
                          </View>
                          <Icon
                            name={
                              location ? "edit-location-alt" : "chevron-right"
                            }
                            size={21}
                            color={colors.textSecondary}
                          />
                        </TouchableOpacity>
                      </View>
                    ))}

                    <TouchableOpacity
                      onPress={() => setRoundTrip((value) => !value)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: roundTrip }}
                      style={styles.roundTripButton}
                    >
                      <Icon
                        name={
                          roundTrip ? "check-box" : "check-box-outline-blank"
                        }
                        size={22}
                        color={
                          roundTrip ? colors.primary : colors.textSecondary
                        }
                      />
                      <View style={styles.roundTripCopy}>
                        <Text
                          style={[
                            styles.roundTripTitle,
                            { color: colors.text },
                          ]}
                        >
                          Round trip
                        </Text>
                        <Text
                          style={[
                            styles.roundTripHint,
                            { color: colors.textSecondary },
                          ]}
                        >
                          Return from the destination to your pickup location
                        </Text>
                      </View>
                    </TouchableOpacity>

                    <View
                      style={[
                        styles.distanceCard,
                        {
                          backgroundColor: colors.card,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <Icon name="route" size={22} color={colors.primary} />
                      <View style={styles.distanceCopy}>
                        <Text
                          style={[styles.distanceTitle, { color: colors.text }]}
                        >
                          Estimated driving distance
                        </Text>
                        <Text
                          style={[
                            styles.distanceValue,
                            {
                              color: currentDistanceError
                                ? colors.error
                                : colors.textSecondary,
                            },
                          ]}
                        >
                          {isCalculatingDistance
                            ? "Calculating route..."
                            : currentDistance ??
                              currentDistanceError ??
                              "Choose both locations to calculate"}
                        </Text>
                      </View>
                      {isCalculatingDistance ? (
                        <ActivityIndicator
                          color={colors.primary}
                          size="small"
                        />
                      ) : null}
                    </View>
                  </>
                ) : null}

                <Text
                  style={[
                    styles.sectionTitle,
                    styles.scheduleTitle,
                    { color: colors.text },
                  ]}
                >
                  Date and time
                </Text>
                <DribbbleDateTimePicker
                  mode="single"
                  value={dateTime ?? undefined}
                  minDate={new Date()}
                  pickerTitle="Choose your trip date"
                  onDateChange={(date) => {
                    setDateTime(date);
                    setSelectedTime("");
                  }}
                  onChange={(date, time) => {
                    setDateTime(date);
                    setSelectedTime(time ?? "");
                  }}
                />

                <TouchableOpacity
                  onPress={handleBooking}
                  accessibilityRole="button"
                  style={[
                    styles.bookButton,
                    { backgroundColor: colors.primary },
                  ]}
                >
                  <Text style={styles.bookButtonText}>Continue (Demo)</Text>
                  <Icon name="arrow-forward" size={20} color="#FFFFFF" />
                </TouchableOpacity>
                <Text
                  style={[styles.demoFootnote, { color: colors.textTertiary }]}
                >
                  Demo only. This will not place or charge for a booking.
                </Text>
              </ScrollView>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  sheet: {
    height: "94%",
    maxHeight: "94%",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    overflow: "hidden",
  },
  mapSheet: {
    height: "94%",
  },
  mapPicker: {
    flex: 1,
  },
  mapHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  mapBackButton: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
  },
  mapHeaderCopy: {
    flex: 1,
  },
  mapView: {
    flex: 1,
  },
  mapFooter: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  mapAddressCopy: {
    minHeight: 48,
  },
  mapAddressLabel: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  mapAddress: {
    fontSize: 14,
    lineHeight: 19,
    marginTop: 4,
  },
  mapConfirmButton: {
    minHeight: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 76,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
  },
  vehicleNotice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginHorizontal: 20,
    marginTop: 14,
    padding: 12,
    borderWidth: 1,
    borderRadius: 14,
  },
  vehicleNoticeCopy: {
    flex: 1,
  },
  vehicleNoticeTitle: {
    fontSize: 13,
    fontWeight: "800",
    marginBottom: 3,
  },
  vehicleNoticeText: {
    fontSize: 12,
    lineHeight: 17,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    marginRight: 10,
  },
  titleIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
    backgroundColor: "rgba(255,255,255,0.2)",
  },
  titleCopy: { flex: 1 },
  title: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "800",
    includeFontPadding: false,
  },
  subtitle: {
    color: "rgba(255,255,255,0.88)",
    fontSize: 12,
    lineHeight: 16,
    marginTop: 3,
    includeFontPadding: false,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.18)",
  },
  scrollView: { flex: 1 },
  content: { flexGrow: 1, padding: 20, paddingBottom: 30 },
  sectionTitle: { fontSize: 16, fontWeight: "700", marginBottom: 10 },
  typeRow: { flexDirection: "row", gap: 8, marginBottom: 14 },
  typeButton: {
    flex: 1,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 5,
    borderRadius: 12,
    borderWidth: 1,
  },
  typeButtonText: { fontSize: 12, textAlign: "center" },
  selectedTypeButtonText: { fontWeight: "700" },
  notice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  noticeText: { flex: 1, fontSize: 13, lineHeight: 18 },
  fieldLabel: { fontSize: 14, fontWeight: "600", marginBottom: 7 },
  distanceCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 68,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  distanceCopy: {
    flex: 1,
  },
  distanceTitle: {
    fontSize: 14,
    fontWeight: "700",
  },
  distanceValue: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 4,
  },
  locationButton: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 64,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderRadius: 12,
    marginBottom: 14,
    gap: 10,
  },
  locationButtonCopy: {
    flex: 1,
  },
  locationButtonTitle: {
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 19,
  },
  locationButtonHint: {
    fontSize: 11,
    marginTop: 3,
  },
  roundTripButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 16,
  },
  roundTripCopy: {
    flex: 1,
  },
  roundTripTitle: {
    fontSize: 14,
    fontWeight: "700",
  },
  roundTripHint: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2,
  },
  scheduleTitle: { marginTop: 8 },
  bookButton: {
    minHeight: 52,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 20,
  },
  bookButtonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "700" },
  demoFootnote: { textAlign: "center", fontSize: 12, marginTop: 10 },
});

export default DriverBookingDialog;
