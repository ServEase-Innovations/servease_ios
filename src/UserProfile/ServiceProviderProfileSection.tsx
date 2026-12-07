import React, { useEffect, useState, useRef, useMemo } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Modal,
} from "react-native";
import { Text, TextInput } from "../theme/BrandTypography";
import Icon from 'react-native-vector-icons/MaterialIcons';
import { Picker } from '@react-native-picker/picker';
import providerInstance from "../services/providerInstance";
import preferenceInstance from "../services/preferenceInstance";
import { ProfileContentSkeleton } from "../common/ProfileContentSkeleton";
import TimeSlotSelector from "../common/TimeSlotSelector/TimeSlotSelector";
import { parseProviderTimeSlots } from "./serviceProviderTimeSlots";
import MapComponent, { type SelectedLocation } from "../MapComponent/MapComponent";
import {
  normalizeHousekeepingRoles,
  toProfileInputString,
} from "./serviceProviderProfileValues";

interface ServiceProviderProfileSectionProps {
  userId: number | null;
  userEmail: string | null;
}

interface ServiceProviderData {
  serviceproviderid: string;
  dob: string;
  kyc: any | null;
  kycType?: string;
  kycNumber?: string;
  kycImage?: string | null;
  age: number | null;
  alternateNo: string;
  buildingName: string;
  cookingSpeciality: string;
  nannyCareType?: string;
  currentLocation: string;
  diet: string;
  timeslot: string | null;
  languageKnown: string[] | string | null;
  emailId: string;
  enrolleddate: string;
  experience: number;
  firstName: string;
  gender: string;
  housekeepingRoles: string | string[];
  lastName: string;
  latitude: number;
  locality: string;
  location: string;
  longitude: number;
  middleName: string;
  mobileNo: string;
  nearbyLocation: string;
  pincode: number;
  rating: number;
  isactive: boolean;
  street: string;
  keyFacts: boolean;
  bankName: string;
  ifscCode: string;
  accountHolderName: string;
  accountNumber: string;
  accountType: string;
  upiId: string;
  correspondenceAddress: {
    id: string;
    country: string;
    ctarea: string;
    field1: string;
    field2: string;
    pinno: string;
    state: string;
  };
  permanentAddress: {
    id: string;
    country: string;
    ctarea: string;
    field1: string;
    field2: string;
    pinno: string;
    state: string;
  };
}

interface TimeSlot {
  id: string;
  start: number;
  end: number;
  type: 'morning' | 'evening';
}

interface BankDetails {
  bankName: string;
  ifscCode: string;
  accountHolderName: string;
  accountNumber: string;
  accountType: string;
  upiId: string;
}

interface SavedProviderLocation {
  _id?: string;
  name: string;
  location: {
    address: Array<{
      formatted_address: string;
      address_components?: unknown[];
      geometry?: { location?: { lat?: number; lng?: number } };
      place_id?: string;
    }>;
    lat: number;
    lng: number;
  };
}

const ServiceProviderProfileSection: React.FC<ServiceProviderProfileSectionProps> = ({ 
  userId, 
  userEmail 
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [providerData, setProviderData] = useState<ServiceProviderData | null>(null);
  const [savedLocations, setSavedLocations] = useState<SavedProviderLocation[]>([]);
  const [isSavingAddress, setIsSavingAddress] = useState(false);
  const [isAddressEditorVisible, setIsAddressEditorVisible] = useState(false);
  const [isLocationPickerVisible, setIsLocationPickerVisible] = useState(false);
  const [editingAddressIndex, setEditingAddressIndex] = useState<number | null>(null);
  const [addressName, setAddressName] = useState("");
  const [addressText, setAddressText] = useState("");
  const [addressCoordinates, setAddressCoordinates] = useState<{
    lat: number;
    lng: number;
    addressComponents: unknown[];
    placeId?: string;
  } | null>(null);
  
  // Refs for debouncing
  const contactDebounceRef = useRef<NodeJS.Timeout | null>(null);
  const altContactDebounceRef = useRef<NodeJS.Timeout | null>(null);
  
  // Time slots state
  const [morningSlots, setMorningSlots] = useState<TimeSlot[]>([]);
  const [eveningSlots, setEveningSlots] = useState<TimeSlot[]>([]);
  const [isFullTime, setIsFullTime] = useState(false);
  
  // Original time slots for change detection
  const [originalMorningSlots, setOriginalMorningSlots] = useState<TimeSlot[]>([]);
  const [originalEveningSlots, setOriginalEveningSlots] = useState<TimeSlot[]>([]);
  const [originalIsFullTime, setOriginalIsFullTime] = useState<boolean>(true);
  
  const [userData, setUserData] = useState({
    firstName: "",
    lastName: "",
    middleName: "",
    email: "",
    contactNumber: "",
    altContactNumber: "",
    gender: "",
    dob: "",
    diet: "",
    cookingSpeciality: "",
    nannyCareType: "",
    housekeepingRoles: [] as string[],
    experience: 0,
    languageKnown: "",
    currentLocation: "",
    locality: "",
    street: "",
    buildingName: "",
    pincode: "",
    nearbyLocation: "",
    timeslot: ""
  });
  
  // Bank details state
  const [bankDetails, setBankDetails] = useState<BankDetails>({
    bankName: "",
    ifscCode: "",
    accountHolderName: "",
    accountNumber: "",
    accountType: "",
    upiId: ""
  });
  
  const [originalBankDetails, setOriginalBankDetails] = useState<BankDetails>({ ...bankDetails });
  
  const [originalData, setOriginalData] = useState({ ...userData });

  // Mobile validation states
  const [contactValidation, setContactValidation] = useState({
    loading: false,
    error: '',
    isAvailable: null as boolean | null,
    formatError: false
  });
  
  const [altContactValidation, setAltContactValidation] = useState({
    loading: false,
    error: '',
    isAvailable: null as boolean | null,
    formatError: false
  });

  // IFSC validation state
  const [ifscValidation, setIfscValidation] = useState({
    loading: false,
    error: '',
    bankName: ''
  });

  // Collapsible sections state
  const [expandedSections, setExpandedSections] = useState({
    personal: true,
    professional: true,
    address: true,
    availability: true,
    kyc: true,
    bank: true,
    additional: true
  });

  const serviceTypes = [
    { value: "COOK", label: "Cook", icon: "restaurant" },
    { value: "NANNY", label: "Nanny", icon: "favorite" },
    { value: "MAID", label: "Maid", icon: "work" },
  ];

  const dietOptions = [
    { value: "VEG", label: "Vegetarian" },
    { value: "NONVEG", label: "Non-Vegetarian" },
    { value: "BOTH", label: "Both" }
  ];
  
  const cookingSpecialityOptions = [
    { value: "VEG", label: "Vegetarian" },
    { value: "NONVEG", label: "Non-Vegetarian" },
    { value: "BOTH", label: "Both" }
  ];
  
  const nannyCareOptions = [
    { value: "BABY_CARE", label: "Baby Care" },
    { value: "ELDERLY_CARE", label: "Elderly Care" },
    { value: "BOTH", label: "Both" },
  ];

  const genderOptions = [
    { value: "MALE", label: "Male" },
    { value: "FEMALE", label: "Female" },
    { value: "OTHER", label: "Other" }
  ];

  const accountTypeOptions = [
    { value: "SAVINGS", label: "Savings Account" },
    { value: "CURRENT", label: "Current Account" },
    { value: "SALARY", label: "Salary Account" },
    { value: "NRE", label: "NRE Account" },
    { value: "NRO", label: "NRO Account" }
  ];

  // Helper functions for time slots
  const formatDisplayTime = (value: number): string => {
    const hour = Math.floor(value);
    const minute = (value % 1) * 60;
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour % 12 === 0 ? 12 : hour % 12;
    const displayMinute = minute === 0 ? '00' : minute.toString().padStart(2, '0');
    return `${displayHour}:${displayMinute} ${ampm}`;
  };

  const formatTimeForPayload = (value: number): string => {
    const hour = Math.floor(value);
    const minute = (value % 1) * 60;
    const paddedHour = hour.toString().padStart(2, '0');
    const paddedMinute = minute === 0 ? '00' : minute.toString().padStart(2, '0');
    return `${paddedHour}:${paddedMinute}`;
  };

  const generateId = () => Math.random().toString(36).substr(2, 9);

  // New function to get merged time slots array
  const getMergedTimeSlots = (slots: TimeSlot[]): number[][] => {
    if (!slots.length) return [];
    
    const slotRanges = slots.map(slot => [slot.start, slot.end]);
    const sorted = [...slotRanges].sort((a, b) => a[0] - b[0]);
    const merged: number[][] = [];
    
    for (const slot of sorted) {
      if (merged.length === 0) {
        merged.push([slot[0], slot[1]]);
      } else {
        const last = merged[merged.length - 1];
        if (slot[0] <= last[1]) {
          last[1] = Math.max(last[1], slot[1]);
        } else {
          merged.push([slot[0], slot[1]]);
        }
      }
    }
    
    return merged;
  };

  const mergeTimeSlots = (slots: TimeSlot[]): string => {
    const merged = getMergedTimeSlots(slots);
    
    if (merged.length === 0) return "";
    
    return merged
      .map(([start, end]) => `${formatDisplayTime(start)} - ${formatDisplayTime(end)}`)
      .join(", ");
  };

  const mergedTimeSlotsString = useMemo(() => {
    const allSlots = [...morningSlots, ...eveningSlots];
    return mergeTimeSlots(allSlots);
  }, [morningSlots, eveningSlots]);

  useEffect(() => {
    if (userId) {
      fetchServiceProviderData();
      fetchSavedLocations();
    }
    
    return () => {
      if (contactDebounceRef.current) clearTimeout(contactDebounceRef.current);
      if (altContactDebounceRef.current) clearTimeout(altContactDebounceRef.current);
    };
  }, [userId]);

  const fetchSavedLocations = async () => {
    if (!userId) return;

    try {
      const response = await preferenceInstance.get(`/api/user-settings/${userId}`);
      const settings = Array.isArray(response.data) ? response.data[0] : response.data;
      const locations = Array.isArray(settings?.savedLocations)
        ? settings.savedLocations.filter(
            (location: unknown): location is SavedProviderLocation =>
              !!location &&
              typeof location === "object" &&
              typeof (location as SavedProviderLocation).name === "string" &&
              Array.isArray((location as SavedProviderLocation).location?.address)
          )
        : [];
      setSavedLocations(locations);
    } catch (error) {
      console.error("Failed to fetch provider saved locations:", error);
      Alert.alert("Error", "Failed to fetch saved addresses");
    }
  };

  const validateMobileFormat = (number: string): boolean => {
    return /^[0-9]{10}$/.test(number);
  };

  const validateIFSC = (ifsc: string): boolean => {
    return /^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc);
  };

  const fetchBankDetailsFromIFSC = async (ifsc: string) => {
    if (!validateIFSC(ifsc)) {
      setIfscValidation({ loading: false, error: 'Invalid IFSC code format', bankName: '' });
      return;
    }

    setIfscValidation({ loading: true, error: '', bankName: '' });

    try {
      // Using a free IFSC API (you can replace with your own endpoint)
      const response = await fetch(`https://ifsc.razorpay.com/${ifsc}`);
      const data = await response.json();
      
      if (data.BANK) {
        setIfscValidation({ loading: false, error: '', bankName: data.BANK });
        setBankDetails(prev => ({ ...prev, bankName: data.BANK }));
      } else {
        setIfscValidation({ loading: false, error: 'Bank not found for this IFSC code', bankName: '' });
      }
    } catch (error) {
      setIfscValidation({ loading: false, error: 'Failed to fetch bank details', bankName: '' });
    }
  };

  const checkMobileAvailability = async (number: string, isAlternate: boolean = false): Promise<boolean> => {
    if (!number || !validateMobileFormat(number)) return false;

    const setValidation = isAlternate ? setAltContactValidation : setContactValidation;
    
    setValidation({ loading: true, error: '', isAvailable: null, formatError: false });

    try {
      const response = await providerInstance.post('/api/service-providers/check-mobile', { mobile: number });
      
      let isAvailable = true;
      if (response.data.exists !== undefined) {
        isAvailable = !response.data.exists;
      }

      setValidation({
        loading: false,
        error: isAvailable ? '' : `${isAlternate ? "Alternate" : "Mobile"} number already registered`,
        isAvailable,
        formatError: false
      });

      return isAvailable;
    } catch (error) {
      setValidation({
        loading: false,
        error: `Error checking ${isAlternate ? "alternate" : "mobile"} number`,
        isAvailable: false,
        formatError: false
      });
      return false;
    }
  };

  const fetchServiceProviderData = async () => {
    setIsLoading(true);
    try {
      const response = await providerInstance.get(`/api/service-providers/serviceprovider/${userId}`);
      const data = response.data.data;
      
      setProviderData(data);

      const languageKnown = Array.isArray(data.languageKnown)
        ? data.languageKnown.map(toProfileInputString).filter(Boolean).join(", ")
        : toProfileInputString(data.languageKnown);
      const roles = normalizeHousekeepingRoles(data.housekeepingRoles);

      const parsedSlots = parseProviderTimeSlots(data.timeslot);
      const morning = parsedSlots
        .filter((slot) => slot.type === "morning")
        .map((slot) => ({ ...slot, id: generateId() }));
      const evening = parsedSlots
        .filter((slot) => slot.type === "evening")
        .map((slot) => ({ ...slot, id: generateId() }));
      
      setMorningSlots(morning);
      setEveningSlots(evening);
      setIsFullTime(morning.length === 0 && evening.length === 0);
      setOriginalMorningSlots(morning);
      setOriginalEveningSlots(evening);
      setOriginalIsFullTime(morning.length === 0 && evening.length === 0);

      // Set bank details
      const bankData = {
        bankName: toProfileInputString(data.bankName),
        ifscCode: toProfileInputString(data.ifscCode),
        accountHolderName: toProfileInputString(data.accountHolderName),
        accountNumber: toProfileInputString(data.accountNumber),
        accountType: toProfileInputString(data.accountType),
        upiId: toProfileInputString(data.upiId)
      };
      
      setBankDetails(bankData);
      setOriginalBankDetails(bankData);

      const updatedUserData = {
        firstName: toProfileInputString(data.firstName),
        lastName: toProfileInputString(data.lastName),
        middleName: toProfileInputString(data.middleName),
        email: toProfileInputString(data.emailId || userEmail),
        contactNumber: toProfileInputString(data.mobileNo),
        altContactNumber:
          data.alternateNo && toProfileInputString(data.alternateNo) !== "0"
            ? toProfileInputString(data.alternateNo)
            : "",
        gender: toProfileInputString(data.gender),
        dob: data.dob ? new Date(data.dob).toLocaleDateString() : "",
        diet: toProfileInputString(data.diet),
        cookingSpeciality: toProfileInputString(data.cookingSpeciality),
        nannyCareType: toProfileInputString(data.nannyCareType),
        housekeepingRoles: roles,
        experience: Number.isFinite(Number(data.experience)) ? Number(data.experience) : 0,
        languageKnown,
        currentLocation: toProfileInputString(data.currentLocation),
        locality: toProfileInputString(data.locality),
        street: toProfileInputString(data.street),
        buildingName: toProfileInputString(data.buildingName),
        pincode: toProfileInputString(data.pincode),
        nearbyLocation: toProfileInputString(data.nearbyLocation),
        timeslot: toProfileInputString(data.timeslot)
      };

      setUserData(updatedUserData);
      setOriginalData(updatedUserData);
      
      setContactValidation({ loading: false, error: '', isAvailable: null, formatError: false });
      setAltContactValidation({ loading: false, error: '', isAvailable: null, formatError: false });
      
    } catch (error) {
      console.error("Failed to fetch service provider data:", error);
      Alert.alert("Error", "Failed to fetch service provider data");
    } finally {
      setIsLoading(false);
    }
  };

  // Time slot handlers
  const handleAddMorningSlot = () => {
    const newSlot: TimeSlot = {
      id: generateId(),
      start: 6,
      end: 12,
      type: 'morning'
    };
    setMorningSlots([...morningSlots, newSlot]);
  };

  const handleAddEveningSlot = () => {
    const newSlot: TimeSlot = {
      id: generateId(),
      start: 12,
      end: 20,
      type: 'evening'
    };
    setEveningSlots([...eveningSlots, newSlot]);
  };

  const handleRemoveSlot = (id: string, type: 'morning' | 'evening') => {
    if (type === 'morning') {
      setMorningSlots(morningSlots.filter(slot => slot.id !== id));
    } else {
      setEveningSlots(eveningSlots.filter(slot => slot.id !== id));
    }
  };

  const handleClearSlots = (type: 'morning' | 'evening') => {
    if (type === 'morning') {
      setMorningSlots([]);
    } else {
      setEveningSlots([]);
    }
  };

  const handleSlotChange = (id: string, newValue: number[], type: 'morning' | 'evening') => {
    const [start, end] = newValue;
    if (type === 'morning') {
      setMorningSlots(morningSlots.map(slot => 
        slot.id === id ? { ...slot, start, end } : slot
      ));
    } else {
      setEveningSlots(eveningSlots.map(slot => 
        slot.id === id ? { ...slot, start, end } : slot
      ));
    }
  };

  const handleContactNumberChange = (value: string) => {
    const cleaned = value.replace(/\D/g, '').slice(0, 10);
    setUserData(prev => ({ ...prev, contactNumber: cleaned }));

    setContactValidation({ loading: false, error: '', isAvailable: null, formatError: false });

    if (cleaned.length === 10) {
      setTimeout(() => checkMobileAvailability(cleaned, false), 800);
    } else if (cleaned) {
      setContactValidation({
        loading: false,
        error: "Please enter a valid 10-digit mobile number",
        isAvailable: null,
        formatError: true
      });
    }
  };

  const handleAltContactNumberChange = (value: string) => {
    const cleaned = value.replace(/\D/g, '').slice(0, 10);
    setUserData(prev => ({ ...prev, altContactNumber: cleaned }));

    setAltContactValidation({ loading: false, error: '', isAvailable: null, formatError: false });

    if (cleaned.length === 10) {
      if (cleaned === userData.contactNumber) {
        setAltContactValidation({
          loading: false,
          error: "Alternate number cannot be same as primary number",
          isAvailable: false,
          formatError: false
        });
      } else {
        setTimeout(() => checkMobileAvailability(cleaned, true), 800);
      }
    } else if (cleaned) {
      setAltContactValidation({
        loading: false,
        error: "Please enter a valid 10-digit mobile number",
        isAvailable: null,
        formatError: true
      });
    }
  };

  const handleIFSCCodeChange = (value: string) => {
    const cleaned = value.toUpperCase();
    setBankDetails(prev => ({ ...prev, ifscCode: cleaned }));
    
    if (cleaned.length === 11 && validateIFSC(cleaned)) {
      fetchBankDetailsFromIFSC(cleaned);
    } else {
      setIfscValidation({ loading: false, error: '', bankName: '' });
      if (cleaned && cleaned.length > 0 && cleaned.length < 11) {
        setIfscValidation({ loading: false, error: 'Please enter complete 11-character IFSC code', bankName: '' });
      }
    }
  };

  const handleAccountNumberChange = (value: string) => {
    const cleaned = value.replace(/\D/g, '');
    if (cleaned.length <= 20) {
      setBankDetails(prev => ({ ...prev, accountNumber: cleaned }));
    }
  };

  const handleRoleToggle = (role: string) => {
    setUserData(prev => ({
      ...prev,
      housekeepingRoles: prev.housekeepingRoles.includes(role)
        ? prev.housekeepingRoles.filter(r => r !== role)
        : [...prev.housekeepingRoles, role]
    }));
  };

  // Improved hasChanges function to detect all changes including bank details and time slots
  const hasChanges = useMemo(() => {
    if (!isEditing) return false;
    
    // Check user data changes
    const userDataChanged = JSON.stringify(userData) !== JSON.stringify(originalData);
    
    // Check bank details changes
    const bankDetailsChanged = JSON.stringify(bankDetails) !== JSON.stringify(originalBankDetails);
    
    // Check time slots changes
    const slotsChanged = 
      JSON.stringify(morningSlots) !== JSON.stringify(originalMorningSlots) ||
      JSON.stringify(eveningSlots) !== JSON.stringify(originalEveningSlots);
    
    return userDataChanged || bankDetailsChanged || slotsChanged;
  }, [userData, originalData, bankDetails, originalBankDetails, morningSlots, originalMorningSlots, eveningSlots, originalEveningSlots, isEditing]);

  const openNewAddressEditor = () => {
    setEditingAddressIndex(null);
    setAddressName("");
    setAddressText("");
    setAddressCoordinates(null);
    setIsAddressEditorVisible(true);
  };

  const openAddressEditor = (index: number) => {
    const savedLocation = savedLocations[index];
    const savedAddress = savedLocation?.location?.address?.[0];
    if (!savedLocation || !savedAddress) return;

    const lat = savedLocation.location.lat || savedAddress.geometry?.location?.lat || 0;
    const lng = savedLocation.location.lng || savedAddress.geometry?.location?.lng || 0;
    setEditingAddressIndex(index);
    setAddressName(savedLocation.name);
    setAddressText(toProfileInputString(savedAddress.formatted_address));
    setAddressCoordinates({
      lat,
      lng,
      addressComponents: savedAddress.address_components || [],
      placeId: savedAddress.place_id,
    });
    setIsAddressEditorVisible(true);
  };

  const handleAddressLocationSelected = (location: SelectedLocation) => {
    const selectedAddress = Array.isArray(location.address) ? location.address[0] : null;
    const formattedAddress = toProfileInputString(selectedAddress?.formatted_address);
    if (!formattedAddress) return;

    setAddressText(formattedAddress);
    setAddressCoordinates({
      lat: location.lat,
      lng: location.lng,
      addressComponents: Array.isArray(selectedAddress?.address_components)
        ? selectedAddress.address_components
        : [],
      placeId: toProfileInputString(selectedAddress?.place_id) || undefined,
    });
  };

  const handleSaveAddress = async () => {
    if (!userId) return;
    const trimmedName = addressName.trim();
    const trimmedAddress = addressText.trim();
    if (!trimmedName || !trimmedAddress) {
      Alert.alert("Address required", "Enter an address name and address.");
      return;
    }

    setIsSavingAddress(true);
    try {
      const settingsResponse = await preferenceInstance.get(`/api/user-settings/${userId}`);
      const settings = Array.isArray(settingsResponse.data)
        ? settingsResponse.data[0]
        : settingsResponse.data;
      const existingLocations = Array.isArray(settings?.savedLocations)
        ? settings.savedLocations as SavedProviderLocation[]
        : [];

      if (!settings) {
        await preferenceInstance.post("/api/user-settings", {
          customerId: userId,
          savedLocations: [],
        });
      }

      const previousLocation =
        editingAddressIndex === null ? undefined : existingLocations[editingAddressIndex];
      const previousAddress = previousLocation?.location?.address?.[0];
      const lat = addressCoordinates?.lat ?? 0;
      const lng = addressCoordinates?.lng ?? 0;
      const savedLocation: SavedProviderLocation = {
        ...previousLocation,
        name: trimmedName,
        location: {
          ...previousLocation?.location,
          lat,
          lng,
          address: [{
            ...previousAddress,
            formatted_address: trimmedAddress,
            address_components: addressCoordinates?.addressComponents || [],
            geometry: { location: { lat, lng } },
            place_id:
              addressCoordinates?.placeId ||
              previousAddress?.place_id ||
              `manual_${userId}_${Date.now()}`,
          }],
        },
      };
      const updatedLocations = [...existingLocations];
      if (editingAddressIndex === null) {
        updatedLocations.push(savedLocation);
      } else {
        updatedLocations[editingAddressIndex] = savedLocation;
      }

      await preferenceInstance.put(`/api/user-settings/${userId}`, {
        customerId: userId,
        savedLocations: updatedLocations,
      });

      setSavedLocations(updatedLocations);
      setIsAddressEditorVisible(false);
      setIsLocationPickerVisible(false);
      Alert.alert("Success", "Address saved successfully");
    } catch (error) {
      console.error("Failed to save provider address:", error);
      Alert.alert("Error", "Failed to save address");
    } finally {
      setIsSavingAddress(false);
    }
  };

  const handleSave = async () => {
    if (!userId) return;

    if (userData.contactNumber && !validateMobileFormat(userData.contactNumber)) {
      Alert.alert("Error", "Please enter a valid 10-digit mobile number");
      return;
    }

    if (userData.altContactNumber && !validateMobileFormat(userData.altContactNumber)) {
      Alert.alert("Error", "Please enter a valid 10-digit mobile number");
      return;
    }

    if (
      userData.contactNumber &&
      userData.altContactNumber &&
      userData.contactNumber === userData.altContactNumber
    ) {
      Alert.alert("Error", "Contact numbers must be different");
      return;
    }

    // Validate bank details if any are provided
    if (bankDetails.accountNumber && bankDetails.accountNumber.length < 9) {
      Alert.alert("Error", "Account number should be at least 9 digits");
      return;
    }

    if (bankDetails.ifscCode && !validateIFSC(bankDetails.ifscCode)) {
      Alert.alert("Error", "Please enter a valid IFSC code");
      return;
    }

    setIsSaving(true);

    try {
      const payload: any = {};

      // Personal info changes
      if (userData.contactNumber !== originalData.contactNumber) {
        payload.mobileNo = userData.contactNumber;
      }

      if (userData.altContactNumber !== originalData.altContactNumber) {
        payload.alternateNo = userData.altContactNumber || null;
      }

      if (userData.gender !== originalData.gender) {
        payload.gender = userData.gender;
      }

      if (userData.diet !== originalData.diet) {
        payload.diet = userData.diet;
      }

      if (userData.cookingSpeciality !== originalData.cookingSpeciality) {
        payload.cookingSpeciality = userData.cookingSpeciality;
      }

      if (userData.nannyCareType !== originalData.nannyCareType) {
        payload.nannyCareType = userData.nannyCareType;
      }

      if (
        JSON.stringify(userData.housekeepingRoles) !== JSON.stringify(originalData.housekeepingRoles)
      ) {
        payload.housekeepingRoles = userData.housekeepingRoles;
      }

      if (userData.experience !== originalData.experience) {
        payload.experience = userData.experience;
      }

      if (userData.languageKnown !== originalData.languageKnown) {
        payload.languageKnown = userData.languageKnown;
      }

      if (userData.currentLocation !== originalData.currentLocation) {
        payload.currentLocation = userData.currentLocation;
      }

      if (userData.locality !== originalData.locality) {
        payload.locality = userData.locality;
      }

      if (userData.street !== originalData.street) {
        payload.street = userData.street;
      }

      if (userData.buildingName !== originalData.buildingName) {
        payload.buildingName = userData.buildingName;
      }

      if (userData.pincode !== originalData.pincode) {
        payload.pincode = parseInt(userData.pincode) || 0;
      }

      if (userData.nearbyLocation !== originalData.nearbyLocation) {
        payload.nearbyLocation = userData.nearbyLocation;
      }

      // Bank details changes
      if (bankDetails.bankName !== originalBankDetails.bankName) {
        payload.bankName = bankDetails.bankName;
      }

      if (bankDetails.ifscCode !== originalBankDetails.ifscCode) {
        payload.ifscCode = bankDetails.ifscCode;
      }

      if (bankDetails.accountHolderName !== originalBankDetails.accountHolderName) {
        payload.accountHolderName = bankDetails.accountHolderName;
      }

      if (bankDetails.accountNumber !== originalBankDetails.accountNumber) {
        payload.accountNumber = bankDetails.accountNumber;
      }

      if (bankDetails.accountType !== originalBankDetails.accountType) {
        payload.accountType = bankDetails.accountType;
      }

      if (bankDetails.upiId !== originalBankDetails.upiId) {
        payload.upiId = bankDetails.upiId;
      }

      // Handle timeslot with merged slots
      let timeslotString = '';
      const allSlots = [...morningSlots, ...eveningSlots];
      if (allSlots.length > 0) {
        const mergedSlots = getMergedTimeSlots(allSlots);
        timeslotString = mergedSlots
          .map(slot => `${formatTimeForPayload(slot[0])}-${formatTimeForPayload(slot[1])}`)
          .join(',');
      }

      const slotsChanged = 
        JSON.stringify(morningSlots) !== JSON.stringify(originalMorningSlots) ||
        JSON.stringify(eveningSlots) !== JSON.stringify(originalEveningSlots);

      if (slotsChanged) {
        payload.timeslot = timeslotString || null;
      }

      if (Object.keys(payload).length === 0) {
        Alert.alert("Info", "No changes detected");
        setIsEditing(false);
        return;
      }

      await providerInstance.put(
        `/api/service-providers/serviceprovider/${userId}`,
        payload
      );

      await fetchServiceProviderData();
      setIsEditing(false);
      Alert.alert("Success", "Profile updated successfully");

    } catch (error) {
      console.error("Failed to save data:", error);
      Alert.alert("Error", "Failed to save changes");
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    setUserData(originalData);
    setBankDetails(originalBankDetails);
    setIsEditing(false);
    setContactValidation({ loading: false, error: '', isAvailable: null, formatError: false });
    setAltContactValidation({ loading: false, error: '', isAvailable: null, formatError: false });
    setMorningSlots(originalMorningSlots);
    setEveningSlots(originalEveningSlots);
    setIfscValidation({ loading: false, error: '', bankName: '' });
    setIsAddressEditorVisible(false);
    setIsLocationPickerVisible(false);
  };

  const toggleSection = (section: keyof typeof expandedSections) => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  const isFormValid = (): boolean => {
    if (userData.contactNumber && !validateMobileFormat(userData.contactNumber)) return false;
    if (userData.altContactNumber && !validateMobileFormat(userData.altContactNumber)) return false;
    if (userData.contactNumber && userData.altContactNumber && 
        userData.contactNumber === userData.altContactNumber) return false;
    
    // Validate bank details if any field is filled
    const hasBankInfo = bankDetails.accountNumber || bankDetails.ifscCode || bankDetails.upiId;
    if (hasBankInfo) {
      if (bankDetails.accountNumber && bankDetails.accountNumber.length < 9) return false;
      if (bankDetails.ifscCode && !validateIFSC(bankDetails.ifscCode)) return false;
    }
    
    return true;
  };

  const kycStatus = getKYCStatus();

  function getKYCStatus() {
    if (!providerData) return { status: "Pending", color: "#f44336", icon: "cancel" };
    
    if (providerData.kyc) {
      return { 
        status: "Verified", 
        color: "#4caf50", 
        icon: "check-circle",
        details: providerData.kycType ? `(${providerData.kycType})` : ""
      };
    }
    
    if (providerData.kycNumber && providerData.kycType) {
      return { 
        status: "Pending Verification", 
        color: "#ff9800", 
        icon: "error-outline",
        details: `${providerData.kycType} number provided, awaiting verification`
      };
    }
    
    return { 
      status: "Not Submitted", 
      color: "#f44336", 
      icon: "cancel",
      details: "Please submit KYC documents"
    };
  }

  const SectionHeader = ({ title, icon, section, expanded }: any) => (
    <TouchableOpacity 
      style={styles.sectionHeader}
      onPress={() => toggleSection(section)}
    >
      <View style={styles.sectionHeaderLeft}>
        <Icon name={icon} size={20} color="#1976d2" />
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      <Icon 
        name={expanded ? "keyboard-arrow-up" : "keyboard-arrow-down"} 
        size={24} 
        color="#666" 
      />
    </TouchableOpacity>
  );

  const InputField = ({ label, value, onChangeText, editable = true, keyboardType = "default", placeholder = "", secureTextEntry = false, maxLength }: any) => (
    <View style={styles.inputContainer}>
      <Text style={styles.inputLabel}>{label}</Text>
      <TextInput
        style={[styles.input, !editable && styles.inputReadOnly]}
        value={toProfileInputString(value)}
        onChangeText={onChangeText}
        editable={editable}
        keyboardType={keyboardType}
        placeholder={placeholder}
        secureTextEntry={secureTextEntry}
        maxLength={maxLength}
      />
    </View>
  );

  // Time marks configuration
  const morningMarks = [
    { value: 6, label: '6AM' },
    { value: 8, label: '8AM' },
    { value: 10, label: '10AM' },
    { value: 12, label: '12PM' },
  ];

  const eveningMarks = [
    { value: 12, label: '12PM' },
    { value: 14, label: '2PM' },
    { value: 16, label: '4PM' },
    { value: 18, label: '6PM' },
    { value: 20, label: '8PM' },
  ];

  if (isLoading) {
    return <ProfileContentSkeleton />;
  }

  return (
    <KeyboardAvoidingView 
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={styles.container}
    >
      <ScrollView 
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled={true}
        contentContainerStyle={styles.scrollContentContainer}
      >
        <View style={styles.contentContainer}>
          {/* Header */}
          <View style={styles.header}>
            <View>
              <Text style={styles.headerTitle}>Service Provider Profile</Text>
              <View style={styles.statusContainer}>
                <View style={[styles.statusBadge, providerData?.isactive ? styles.activeBadge : styles.inactiveBadge]}>
                  <Icon 
                    name={providerData?.isactive ? "check-circle" : "cancel"} 
                    size={12} 
                    color={providerData?.isactive ? "#2e7d32" : "#c62828"} 
                  />
                  <Text style={[styles.statusText, providerData?.isactive ? styles.activeText : styles.inactiveText]}>
                    {providerData?.isactive ? "Active" : "Inactive"}
                  </Text>
                </View>
                {providerData?.rating && providerData.rating > 0 && (
                  <View style={styles.ratingContainer}>
                    <Icon name="star" size={14} color="#ffb300" />
                    <Text style={styles.ratingText}>{providerData.rating}</Text>
                  </View>
                )}
              </View>
            </View>
            {!isEditing && (
              <TouchableOpacity 
                style={styles.editButton}
                onPress={() => {
                  setOriginalData({ ...userData });
                  setOriginalBankDetails({ ...bankDetails });
                  setOriginalMorningSlots([...morningSlots]);
                  setOriginalEveningSlots([...eveningSlots]);
                  setIsEditing(true);
                }}
              >
                <Icon name="edit" size={18} color="#fff" />
                <Text style={styles.editButtonText}>Edit Profile</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Personal Information Section */}
          <View style={styles.section}>
            <SectionHeader 
              title="PERSONAL INFORMATION" 
              icon="person" 
              section="personal" 
              expanded={expandedSections.personal}
            />
            {expandedSections.personal && (
              <View style={styles.sectionContent}>
                <InputField 
                  label="First Name"
                  value={userData.firstName}
                  onChangeText={(text: string) => setUserData(prev => ({ ...prev, firstName: text }))}
                  editable={isEditing}
                />
                <InputField 
                  label="Middle Name"
                  value={userData.middleName}
                  onChangeText={(text: string) => setUserData(prev => ({ ...prev, middleName: text }))}
                  editable={isEditing}
                />
                <InputField 
                  label="Last Name"
                  value={userData.lastName}
                  onChangeText={(text: string) => setUserData(prev => ({ ...prev, lastName: text }))}
                  editable={isEditing}
                />
                <InputField 
                  label="Email"
                  value={userData.email}
                  editable={false}
                />
                <View style={styles.inputContainer}>
                  <Text style={styles.inputLabel}>Contact Number</Text>
                  <View style={styles.phoneInputContainer}>
                    <TextInput
                      style={[styles.input, styles.phoneInput, !isEditing && styles.inputReadOnly]}
                      value={toProfileInputString(userData.contactNumber)}
                      onChangeText={handleContactNumberChange}
                      editable={isEditing}
                      keyboardType="phone-pad"
                      placeholder="Enter 10-digit mobile number"
                      maxLength={10}
                    />
                    {isEditing && (
                      <View style={styles.validationIcon}>
                        {contactValidation.loading && <ActivityIndicator size="small" color="#1976d2" />}
                        {contactValidation.isAvailable && !contactValidation.loading && (
                          <Icon name="check-circle" size={16} color="#4caf50" />
                        )}
                        {contactValidation.isAvailable === false && !contactValidation.loading && (
                          <Icon name="error" size={16} color="#f44336" />
                        )}
                      </View>
                    )}
                  </View>
                  {contactValidation.error && (
                    <Text style={styles.errorText}>{contactValidation.error}</Text>
                  )}
                </View>

                <View style={styles.inputContainer}>
                  <Text style={styles.inputLabel}>Alternate Contact Number</Text>
                  <View style={styles.phoneInputContainer}>
                    <TextInput
                      style={[styles.input, styles.phoneInput, !isEditing && styles.inputReadOnly]}
                      value={toProfileInputString(userData.altContactNumber)}
                      onChangeText={handleAltContactNumberChange}
                      editable={isEditing}
                      keyboardType="phone-pad"
                      placeholder="Enter 10-digit mobile number"
                      maxLength={10}
                    />
                    {isEditing && (
                      <View style={styles.validationIcon}>
                        {altContactValidation.loading && <ActivityIndicator size="small" color="#1976d2" />}
                        {altContactValidation.isAvailable && !altContactValidation.loading && (
                          <Icon name="check-circle" size={16} color="#4caf50" />
                        )}
                        {altContactValidation.isAvailable === false && !altContactValidation.loading && (
                          <Icon name="error" size={16} color="#f44336" />
                        )}
                      </View>
                    )}
                  </View>
                  {altContactValidation.error && (
                    <Text style={styles.errorText}>{altContactValidation.error}</Text>
                  )}
                </View>

                <View style={styles.inputContainer}>
                  <Text style={styles.inputLabel}>Gender</Text>
                  {isEditing ? (
                    <View style={styles.pickerContainer}>
                      <Picker
                        selectedValue={toProfileInputString(userData.gender)}
                        onValueChange={(value) => setUserData(prev => ({ ...prev, gender: value }))}
                      >
                        <Picker.Item label="Select Gender" value="" />
                        {genderOptions.map(option => (
                          <Picker.Item key={option.value} label={option.label} value={option.value} />
                        ))}
                      </Picker>
                    </View>
                  ) : (
                    <Text style={[styles.input, styles.inputReadOnly]}>
                      {userData.gender ? 
                        (genderOptions.find(g => g.value === userData.gender)?.label || userData.gender) 
                        : "Not specified"}
                    </Text>
                  )}
                </View>

                <InputField 
                  label="Date of Birth"
                  value={userData.dob || "Not specified"}
                  editable={false}
                />
              </View>
            )}
          </View>

          <View style={styles.divider} />

          {/* Professional Information Section */}
          <View style={styles.section}>
            <SectionHeader 
              title="PROFESSIONAL INFORMATION" 
              icon="work" 
              section="professional" 
              expanded={expandedSections.professional}
            />
            {expandedSections.professional && (
              <View style={styles.sectionContent}>
                <Text style={styles.subsectionLabel}>Service Types</Text>
                <View style={styles.serviceTypesContainer}>
                  {serviceTypes.map(service => {
                    const isSelected = userData.housekeepingRoles.includes(service.value);
                    return (
                      <TouchableOpacity
                        key={service.value}
                        style={[
                          styles.serviceTypeCard,
                          isSelected && styles.serviceTypeSelected,
                          !isEditing && styles.serviceTypeDisabled
                        ]}
                        onPress={() => isEditing && handleRoleToggle(service.value)}
                        disabled={!isEditing}
                      >
                        <View style={styles.serviceTypeContent}>
                          <Icon name={service.icon} size={20} color={isSelected ? "#1976d2" : "#666"} />
                          <Text style={[styles.serviceTypeText, isSelected && styles.serviceTypeTextSelected]}>
                            {service.label}
                          </Text>
                        </View>
                        {isSelected && (
                          <Icon name="check-circle" size={16} color="#1976d2" />
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Service-specific fields */}
                <View style={styles.serviceFieldsContainer}>
                  {userData.housekeepingRoles.includes('COOK') && (
                    <View style={styles.inputContainer}>
                      <Text style={styles.inputLabel}>Cooking Speciality</Text>
                      {isEditing ? (
                        <View style={styles.pickerContainer}>
                          <Picker
                            selectedValue={userData.cookingSpeciality}
                            onValueChange={(value) => setUserData(prev => ({ ...prev, cookingSpeciality: value }))}
                          >
                            <Picker.Item label="Select Speciality" value="" />
                            {cookingSpecialityOptions.map(opt => (
                              <Picker.Item key={opt.value} label={opt.label} value={opt.value} />
                            ))}
                          </Picker>
                        </View>
                      ) : (
                        <Text style={[styles.input, styles.inputReadOnly]}>
                          {userData.cookingSpeciality
                            ? (cookingSpecialityOptions.find(o => o.value === userData.cookingSpeciality)?.label || userData.cookingSpeciality)
                            : "Not specified"}
                        </Text>
                      )}
                    </View>
                  )}

                  {userData.housekeepingRoles.includes('NANNY') && (
                    <View style={styles.inputContainer}>
                      <Text style={styles.inputLabel}>Care Type</Text>
                      {isEditing ? (
                        <View style={styles.pickerContainer}>
                          <Picker
                            selectedValue={userData.nannyCareType}
                            onValueChange={(value) => setUserData(prev => ({ ...prev, nannyCareType: value }))}
                          >
                            <Picker.Item label="Select Care Type" value="" />
                            {nannyCareOptions.map(opt => (
                              <Picker.Item key={opt.value} label={opt.label} value={opt.value} />
                            ))}
                          </Picker>
                        </View>
                      ) : (
                        <Text style={[styles.input, styles.inputReadOnly]}>
                          {userData.nannyCareType
                            ? (nannyCareOptions.find(o => o.value === userData.nannyCareType)?.label || userData.nannyCareType)
                            : "Not specified"}
                        </Text>
                      )}
                    </View>
                  )}

                  {(userData.housekeepingRoles.includes('COOK') ||
                    userData.housekeepingRoles.includes('NANNY') ||
                    userData.housekeepingRoles.includes('MAID')) && (
                    <View style={styles.inputContainer}>
                      <Text style={styles.inputLabel}>Diet Preference</Text>
                      {isEditing ? (
                        <View style={styles.pickerContainer}>
                          <Picker
                            selectedValue={userData.diet}
                            onValueChange={(value) => setUserData(prev => ({ ...prev, diet: value }))}
                          >
                            <Picker.Item label="Select Diet" value="" />
                            {dietOptions.map(opt => (
                              <Picker.Item key={opt.value} label={opt.label} value={opt.value} />
                            ))}
                          </Picker>
                        </View>
                      ) : (
                        <Text style={[styles.input, styles.inputReadOnly]}>
                          {userData.diet
                            ? (dietOptions.find(o => o.value === userData.diet)?.label || userData.diet)
                            : "Not specified"}
                        </Text>
                      )}
                    </View>
                  )}
                </View>

                <InputField 
                  label="Experience (Years)"
                  value={userData.experience.toString()}
                  onChangeText={(text: string) => setUserData(prev => ({ ...prev, experience: parseInt(text) || 0 }))}
                  editable={isEditing}
                  keyboardType="numeric"
                />

                <InputField 
                  label="Languages Known"
                  value={userData.languageKnown}
                  onChangeText={(text: string) => setUserData(prev => ({ ...prev, languageKnown: text }))}
                  editable={isEditing}
                  placeholder="e.g., English, Hindi, Tamil"
                />
              </View>
            )}
          </View>

          <View style={styles.divider} />

          {/* Bank Details Section */}
          <View style={styles.section}>
            <SectionHeader 
              title="BANK DETAILS" 
              icon="account-balance" 
              section="bank" 
              expanded={expandedSections.bank}
            />
            {expandedSections.bank && (
              <View style={styles.sectionContent}>
                <InputField 
                  label="Account Holder Name"
                  value={bankDetails.accountHolderName}
                  onChangeText={(text: string) => setBankDetails(prev => ({ ...prev, accountHolderName: text }))}
                  editable={isEditing}
                  placeholder="Enter account holder name"
                />

                <View style={styles.inputContainer}>
                  <Text style={styles.inputLabel}>Account Number</Text>
                  <TextInput
                    style={[styles.input, !isEditing && styles.inputReadOnly]}
                    value={toProfileInputString(bankDetails.accountNumber)}
                    onChangeText={handleAccountNumberChange}
                    editable={isEditing}
                    keyboardType="numeric"
                    placeholder="Enter account number"
                    maxLength={20}
                  />
                  {bankDetails.accountNumber && bankDetails.accountNumber.length > 0 && bankDetails.accountNumber.length < 9 && (
                    <Text style={styles.errorText}>Account number should be at least 9 digits</Text>
                  )}
                </View>

                <View style={styles.inputContainer}>
                  <Text style={styles.inputLabel}>Account Type</Text>
                  {isEditing ? (
                    <View style={styles.pickerContainer}>
                      <Picker
                        selectedValue={bankDetails.accountType}
                        onValueChange={(value) => setBankDetails(prev => ({ ...prev, accountType: value }))}
                      >
                        <Picker.Item label="Select Account Type" value="" />
                        {accountTypeOptions.map(option => (
                          <Picker.Item key={option.value} label={option.label} value={option.value} />
                        ))}
                      </Picker>
                    </View>
                  ) : (
                    <Text style={[styles.input, styles.inputReadOnly]}>
                      {bankDetails.accountType
                        ? (accountTypeOptions.find(o => o.value === bankDetails.accountType)?.label || bankDetails.accountType)
                        : "Not specified"}
                    </Text>
                  )}
                </View>

                <View style={styles.inputContainer}>
                  <Text style={styles.inputLabel}>IFSC Code</Text>
                  <View style={styles.ifscInputContainer}>
                    <TextInput
                      style={[styles.input, styles.ifscInput, !isEditing && styles.inputReadOnly]}
                      value={toProfileInputString(bankDetails.ifscCode)}
                      onChangeText={handleIFSCCodeChange}
                      editable={isEditing}
                      placeholder="Enter IFSC code (e.g., SBIN0001234)"
                      maxLength={11}
                      autoCapitalize="characters"
                    />
                    {isEditing && ifscValidation.loading && (
                      <View style={styles.validationIcon}>
                        <ActivityIndicator size="small" color="#1976d2" />
                      </View>
                    )}
                  </View>
                  {ifscValidation.error && (
                    <Text style={styles.errorText}>{ifscValidation.error}</Text>
                  )}
                  {ifscValidation.bankName && (
                    <View style={styles.bankNameContainer}>
                      <Icon name="account-balance" size={14} color="#4caf50" />
                      <Text style={styles.bankNameText}>Bank: {ifscValidation.bankName}</Text>
                    </View>
                  )}
                </View>

                <InputField 
                  label="UPI ID"
                  value={bankDetails.upiId}
                  onChangeText={(text: string) => setBankDetails(prev => ({ ...prev, upiId: text }))}
                  editable={isEditing}
                  placeholder="Enter UPI ID (e.g., username@bankname)"
                />
              </View>
            )}
          </View>

          <View style={styles.divider} />

          {/* Availability Section with TimeSlotSelector */}
          <View style={styles.section}>
            <SectionHeader 
              title="AVAILABILITY" 
              icon="access-time" 
              section="availability" 
              expanded={expandedSections.availability}
            />
            {expandedSections.availability && (
              <View style={styles.sectionContent}>
                {isEditing ? (
                  <View style={styles.timeSlotEditorContainer}>
                    <TimeSlotSelector
                      morningSlots={morningSlots}
                      eveningSlots={eveningSlots}
                      minTime={6}
                      maxTime={20}
                      morningMarks={morningMarks}
                      eveningMarks={eveningMarks}
                      notAvailableMessage="No time slots added yet"
                      addSlotMessage="Click the + button below to add your preferred time slots"
                      slotLabel="Time Slot"
                      addButtonLabel="Add Slot"
                      clearButtonLabel="Clear All"
                      duplicateErrorKey="This time slot already exists. Please select a different time range."
                      onAddMorningSlot={handleAddMorningSlot}
                      onAddEveningSlot={handleAddEveningSlot}
                      onRemoveSlot={handleRemoveSlot}
                      onClearSlots={handleClearSlots}
                      onSlotChange={handleSlotChange}
                      formatDisplayTime={formatDisplayTime}
                    />
                  </View>
                ) : (
                  <View>
                    {providerData?.timeslot ? (
                      <View style={styles.timeSlotsContainer}>
                        {providerData.timeslot.split(',').map((slot: string, index: number) => (
                          <View key={index} style={styles.timeSlotBadge}>
                            <Icon name="access-time" size={12} color="#2e7d32" />
                            <Text style={styles.timeSlotText}>{slot.trim()}</Text>
                          </View>
                        ))}
                      </View>
                    ) : (
                      <Text style={styles.noDataText}>No time slots specified</Text>
                    )}
                  </View>
                )}
              </View>
            )}
          </View>

          <View style={styles.divider} />

          {/* KYC Information Section */}
          <View style={styles.section}>
            <SectionHeader 
              title="KYC INFORMATION" 
              icon="credit-card" 
              section="kyc" 
              expanded={expandedSections.kyc}
            />
            {expandedSections.kyc && (
              <View style={styles.kycContainer}>
                <View style={styles.kycRow}>
                  <Text style={styles.kycLabel}>KYC Status</Text>
                  <View style={[styles.kycStatusBadge, { backgroundColor: `${kycStatus.color}20` }]}>
                    <Icon name={kycStatus.icon} size={14} color={kycStatus.color} />
                    <Text style={[styles.kycStatusText, { color: kycStatus.color }]}>
                      {kycStatus.status}
                    </Text>
                  </View>
                </View>

                {providerData?.kycType && (
                  <View style={styles.kycRow}>
                    <Text style={styles.kycLabel}>KYC Type</Text>
                    <View style={styles.kycValueContainer}>
                      <Icon name="description" size={14} color="#666" />
                      <Text style={styles.kycValue}>{providerData.kycType}</Text>
                    </View>
                  </View>
                )}

                {providerData?.kycNumber && (
                  <View style={styles.kycRow}>
                    <Text style={styles.kycLabel}>KYC Number</Text>
                    <View style={styles.kycValueContainer}>
                      <Icon name="credit-card" size={14} color="#666" />
                      <Text style={styles.kycValue}>
                        {providerData.kycNumber.replace(/(\d{4})(\d{4})(\d{4})/, '$1-$2-$3')}
                      </Text>
                    </View>
                  </View>
                )}

                {kycStatus.details && (
                  <Text style={styles.kycDetails}>{kycStatus.details}</Text>
                )}

                {providerData?.kycImage && (
                  <TouchableOpacity 
                    style={styles.viewDocumentButton}
                    onPress={() => {
                      Alert.alert("Info", "View Document feature coming soon");
                    }}
                  >
                    <Icon name="description" size={16} color="#1976d2" />
                    <Text style={styles.viewDocumentText}>View Document</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
          </View>

          <View style={styles.divider} />

          {/* Address Information Section */}
          <View style={styles.section}>
            <SectionHeader 
              title="ADDRESS INFORMATION" 
              icon="location-on" 
              section="address" 
              expanded={expandedSections.address}
            />
            {expandedSections.address && (
              <View style={styles.addressContainer}>
                {providerData?.permanentAddress && (
                  <View style={styles.addressCard}>
                    <View style={styles.addressHeader}>
                      <Icon name="home" size={16} color="#1976d2" />
                      <Text style={styles.addressTitle}>Permanent Address</Text>
                    </View>
                    <Text style={styles.addressText}>
                      {providerData.permanentAddress.field1} {providerData.permanentAddress.field2}
                    </Text>
                    <Text style={styles.addressText}>
                      {providerData.permanentAddress.ctarea}, {providerData.permanentAddress.state}
                    </Text>
                    <Text style={styles.addressText}>
                      {providerData.permanentAddress.country} - {providerData.permanentAddress.pinno}
                    </Text>
                  </View>
                )}

                {providerData?.correspondenceAddress && (
                  <View style={styles.addressCard}>
                    <View style={styles.addressHeader}>
                      <Icon name="location-on" size={16} color="#1976d2" />
                      <Text style={styles.addressTitle}>Correspondence Address</Text>
                    </View>
                    <Text style={styles.addressText}>
                      {providerData.correspondenceAddress.field1} {providerData.correspondenceAddress.field2}
                    </Text>
                    <Text style={styles.addressText}>
                      {providerData.correspondenceAddress.ctarea}, {providerData.correspondenceAddress.state}
                    </Text>
                    <Text style={styles.addressText}>
                      {providerData.correspondenceAddress.country} - {providerData.correspondenceAddress.pinno}
                    </Text>
                  </View>
                )}

                <View style={styles.addressCard}>
                  <View style={styles.addressHeader}>
                    <Icon name="bookmark" size={16} color="#1976d2" />
                    <Text style={styles.addressTitle}>Additional Addresses</Text>
                    {isEditing && (
                      <TouchableOpacity
                        style={styles.addAddressButton}
                        onPress={openNewAddressEditor}
                      >
                        <Icon name="add" size={18} color="#fff" />
                        <Text style={styles.addAddressButtonText}>Add</Text>
                      </TouchableOpacity>
                    )}
                  </View>

                  {savedLocations.length === 0 ? (
                    <Text style={styles.noDataText}>No additional addresses saved</Text>
                  ) : (
                    savedLocations.map((location, index) => {
                      const formattedAddress = location.location.address[0]?.formatted_address;
                      return (
                        <View key={toProfileInputString(location._id) || `saved-address-${index}`} style={styles.savedAddressRow}>
                          <View style={styles.savedAddressDetails}>
                            <Text style={styles.addressTitle}>{location.name}</Text>
                            <Text style={styles.addressText}>
                              {toProfileInputString(formattedAddress)}
                            </Text>
                          </View>
                          {isEditing && (
                            <TouchableOpacity
                              style={styles.addressActionButton}
                              onPress={() => openAddressEditor(index)}
                              accessibilityLabel={`Edit ${location.name} address`}
                            >
                              <Icon name="edit" size={18} color="#1976d2" />
                            </TouchableOpacity>
                          )}
                        </View>
                      );
                    })
                  )}
                </View>

                {isEditing && isAddressEditorVisible && (
                  <View style={styles.addressEditor}>
                    <Text style={styles.addressTitle}>
                      {editingAddressIndex === null ? "Add address" : "Edit address"}
                    </Text>
                    <View style={styles.inputContainer}>
                      <Text style={styles.inputLabel}>Address name</Text>
                      <TextInput
                        style={styles.input}
                        value={addressName}
                        onChangeText={setAddressName}
                        placeholder="e.g. Work, Alternate location"
                        maxLength={40}
                      />
                    </View>
                    <View style={styles.inputContainer}>
                      <Text style={styles.inputLabel}>Address</Text>
                      <TextInput
                        style={[styles.input, styles.multilineAddressInput]}
                        value={addressText}
                        onChangeText={(text) => {
                          setAddressText(text);
                          setAddressCoordinates(null);
                        }}
                        placeholder="Type the full address"
                        multiline
                        textAlignVertical="top"
                      />
                    </View>
                    <TouchableOpacity
                      style={styles.selectLocationButton}
                      onPress={() => setIsLocationPickerVisible(true)}
                    >
                      <Icon name="map" size={18} color="#1976d2" />
                      <Text style={styles.selectLocationButtonText}>Choose from map</Text>
                    </TouchableOpacity>
                    <View style={styles.addressEditorActions}>
                      <TouchableOpacity
                        style={styles.cancelButton}
                        onPress={() => setIsAddressEditorVisible(false)}
                        disabled={isSavingAddress}
                      >
                        <Text style={styles.cancelButtonText}>Cancel</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.saveButton}
                        onPress={handleSaveAddress}
                        disabled={isSavingAddress}
                      >
                        {isSavingAddress ? (
                          <ActivityIndicator size="small" color="#fff" />
                        ) : (
                          <Text style={styles.saveButtonText}>Save Address</Text>
                        )}
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </View>
            )}
          </View>

          <View style={styles.divider} />

          {/* Additional Information Section */}
          <View style={styles.section}>
            <SectionHeader 
              title="ADDITIONAL INFORMATION" 
              icon="emoji-events" 
              section="additional" 
              expanded={expandedSections.additional}
            />
            {expandedSections.additional && (
              <View style={styles.sectionContent}>
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Enrolled Date</Text>
                  <Text style={styles.infoValue}>
                    {providerData?.enrolleddate ? new Date(providerData.enrolleddate).toLocaleDateString() : "Not available"}
                  </Text>
                </View>
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Key Facts</Text>
                  <Text style={styles.infoValue}>
                    {providerData?.keyFacts ? "Available" : "Not available"}
                  </Text>
                </View>
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Profile Created</Text>
                  <Text style={styles.infoValue}>
                    {providerData?.enrolleddate ? new Date(providerData.enrolleddate).toLocaleDateString() : "Not available"}
                  </Text>
                </View>
              </View>
            )}
          </View>

          {/* Action Buttons */}
          {isEditing && (
            <View style={styles.actionButtons}>
              <TouchableOpacity 
                style={styles.cancelButton}
                onPress={handleCancel}
                disabled={isSaving}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.saveButton, (!isFormValid() || !hasChanges) && styles.saveButtonDisabled]}
                onPress={handleSave}
                disabled={isSaving || !isFormValid() || !hasChanges}
              >
                {isSaving ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.saveButtonText}>Save Changes</Text>
                )}
              </TouchableOpacity>
            </View>
          )}
        </View>
      </ScrollView>
      <Modal
        visible={isLocationPickerVisible}
        animationType="slide"
        onRequestClose={() => setIsLocationPickerVisible(false)}
      >
        <View style={styles.locationPickerModal}>
          <View style={styles.locationPickerHeader}>
            <Text style={styles.addressTitle}>Choose address location</Text>
            <TouchableOpacity
              onPress={() => setIsLocationPickerVisible(false)}
              accessibilityLabel="Close location selector"
            >
              <Icon name="close" size={24} color="#333" />
            </TouchableOpacity>
          </View>
          <MapComponent
            style={styles.mapSelector}
            initialCenter={
              addressCoordinates
                ? { lat: addressCoordinates.lat, lng: addressCoordinates.lng }
                : null
            }
            onLocationSelect={handleAddressLocationSelected}
          />
          <TouchableOpacity
            style={styles.mapDoneButton}
            onPress={() => setIsLocationPickerVisible(false)}
          >
            <Text style={styles.saveButtonText}>Use selected location</Text>
          </TouchableOpacity>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  scrollContentContainer: {
    flexGrow: 1,
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 40,
  },
  loadingContainer: {
    padding: 16,
  },
  skeletonItem: {
    marginBottom: 16,
  },
  skeletonInput: {
    marginTop: 8,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 24,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  activeBadge: {
    backgroundColor: '#e8f5e9',
  },
  inactiveBadge: {
    backgroundColor: '#ffebee',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '500',
  },
  activeText: {
    color: '#2e7d32',
  },
  inactiveText: {
    color: '#c62828',
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  ratingText: {
    fontSize: 12,
    color: '#ffb300',
    fontWeight: '500',
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1976d2',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 8,
  },
  editButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
  },
  section: {
    marginBottom: 8,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
  sectionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1976d2',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  sectionContent: {
    paddingTop: 8,
  },
  subsectionLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#666',
    marginBottom: 12,
  },
  serviceTypesContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 20,
  },
  serviceTypeCard: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    backgroundColor: '#fff',
  },
  serviceTypeSelected: {
    borderColor: '#1976d2',
    backgroundColor: '#e3f2fd',
  },
  serviceTypeDisabled: {
    opacity: 0.8,
  },
  serviceTypeContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  serviceTypeText: {
    fontSize: 14,
    color: '#666',
  },
  serviceTypeTextSelected: {
    color: '#1976d2',
    fontWeight: '500',
  },
  serviceFieldsContainer: {
    marginBottom: 16,
  },
  inputContainer: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#666',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    backgroundColor: '#fff',
  },
  inputReadOnly: {
    backgroundColor: '#f5f5f5',
    color: '#999',
  },
  phoneInputContainer: {
    position: 'relative',
  },
  phoneInput: {
    paddingRight: 40,
  },
  ifscInputContainer: {
    position: 'relative',
  },
  ifscInput: {
    paddingRight: 40,
  },
  validationIcon: {
    position: 'absolute',
    right: 12,
    top: 12,
  },
  errorText: {
    fontSize: 12,
    color: '#f44336',
    marginTop: 4,
  },
  bankNameContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    padding: 8,
    backgroundColor: '#e8f5e9',
    borderRadius: 4,
  },
  bankNameText: {
    fontSize: 12,
    color: '#2e7d32',
  },
  pickerContainer: {
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    backgroundColor: '#fff',
  },
  divider: {
    height: 1,
    backgroundColor: '#e0e0e0',
    marginVertical: 16,
  },
  timeSlotEditorContainer: {
    minHeight: 500,
  },
  timeSlotsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  timeSlotBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e8f5e9',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 4,
  },
  timeSlotText: {
    fontSize: 12,
    color: '#2e7d32',
  },
  noDataText: {
    fontSize: 14,
    color: '#999',
    fontStyle: 'italic',
  },
  kycContainer: {
    backgroundColor: '#fafafa',
    padding: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  kycRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  kycLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: '#666',
  },
  kycStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  kycStatusText: {
    fontSize: 12,
    fontWeight: '500',
  },
  kycValueContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  kycValue: {
    fontSize: 13,
    color: '#333',
  },
  kycDetails: {
    fontSize: 11,
    color: '#999',
    marginTop: 8,
    fontStyle: 'italic',
  },
  viewDocumentButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  viewDocumentText: {
    fontSize: 13,
    color: '#1976d2',
    fontWeight: '500',
  },
  addressContainer: {
    gap: 16,
  },
  addressCard: {
    backgroundColor: '#fafafa',
    padding: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  addressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  addressTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    flex: 1,
  },
  addressText: {
    fontSize: 13,
    color: '#666',
    marginBottom: 4,
  },
  addAddressButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#1976d2',
  },
  addAddressButtonText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  savedAddressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
    paddingTop: 12,
    marginTop: 12,
  },
  savedAddressDetails: {
    flex: 1,
  },
  addressActionButton: {
    padding: 8,
  },
  addressEditor: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#d8e6f4',
  },
  multilineAddressInput: {
    minHeight: 90,
  },
  selectLocationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    paddingVertical: 8,
  },
  selectLocationButtonText: {
    color: '#1976d2',
    fontSize: 14,
    fontWeight: '500',
  },
  addressEditorActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
    marginTop: 12,
  },
  locationPickerModal: {
    flex: 1,
    padding: 12,
    backgroundColor: '#f5f5f5',
  },
  locationPickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
  mapSelector: {
    flex: 1,
  },
  mapDoneButton: {
    alignItems: 'center',
    backgroundColor: '#1976d2',
    paddingVertical: 12,
    marginTop: 12,
    borderRadius: 8,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  infoLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#666',
  },
  infoValue: {
    fontSize: 14,
    color: '#333',
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
    marginTop: 32,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  cancelButton: {
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#f44336',
    backgroundColor: 'transparent',
  },
  cancelButtonText: {
    color: '#f44336',
    fontSize: 14,
    fontWeight: '500',
  },
  saveButton: {
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#1976d2',
  },
  saveButtonDisabled: {
    backgroundColor: '#ccc',
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
  },
});

export default ServiceProviderProfileSection;