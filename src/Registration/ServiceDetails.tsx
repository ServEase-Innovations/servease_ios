// components/Registration/ServiceDetails.tsx
import React, { useMemo, useState, useEffect } from "react";
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ScrollView,
} from "react-native";
import { Text, TextInput } from "../theme/BrandTypography";
import { useTheme } from "../Settings/ThemeContext";
import Icon from 'react-native-vector-icons/MaterialIcons';
import AvailabilityPicker from "../common/AvailabilityPicker/AvailabilityPicker";
import { registrationKeyboardInputProps } from "../common/RegistrationKeyboardAccessory";
import {
  fetchProviderLanguages,
  PROVIDER_REGISTRATION_LANGUAGES_FALLBACK,
} from "../services/providerLanguagesApi";

interface ServiceDetailsProps {
  formData: any;
  errors: any;
  isCookSelected: boolean;
  isNannySelected: boolean;
  onServiceTypeChange: (value: string) => void;
  onDriverLicenseNumberChange: (value: string) => void;
  onCookingSpecialityChange: (value: string) => void;
  onNannyCareTypeChange: (value: string) => void;
  onDietChange: (value: string) => void;
  onExperienceChange: (text: string) => void;
  onDescriptionChange: (text: string) => void;
  onReferralCodeChange: (text: string) => void;
  onAgentReferralIdChange: (text: string) => void;
  selectedLanguages?: string[];
  onLanguagesChange?: (languages: string[]) => void;
  // NEW: callback to notify parent when time slots change
  onTimeSlotsChange?: (timeslotString: string) => void;
}

const ServiceDetails: React.FC<ServiceDetailsProps> = ({
  formData,
  errors,
  isCookSelected,
  isNannySelected,
  onServiceTypeChange,
  onDriverLicenseNumberChange,
  onCookingSpecialityChange,
  onNannyCareTypeChange,
  onDietChange,
  onExperienceChange,
  onDescriptionChange,
  onReferralCodeChange,
  onAgentReferralIdChange,
  selectedLanguages = [],
  onLanguagesChange,
  onTimeSlotsChange,
}) => {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [languageModalVisible, setLanguageModalVisible] = useState(false);
  const [availableLanguages, setAvailableLanguages] = useState<string[]>(
    PROVIDER_REGISTRATION_LANGUAGES_FALLBACK
  );

  useEffect(() => {
    let cancelled = false;
    fetchProviderLanguages().then((languages) => {
      if (!cancelled && languages.length) {
        setAvailableLanguages(languages);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);
  
  const handleLanguageSelect = (language: string) => {
    if (selectedLanguages.includes(language)) {
      const newLanguages = selectedLanguages.filter(l => l !== language);
      if (onLanguagesChange) onLanguagesChange(newLanguages);
    } else {
      if (onLanguagesChange) onLanguagesChange([...selectedLanguages, language]);
    }
  };

  const serviceTypes = [
    { value: "COOK", label: "Cook", icon: "restaurant" },
    { value: "NANNY", label: "Nanny", icon: "child-care" },
    { value: "MAID", label: "Maid", icon: "cleaning-services" },
    { value: "DRIVER", label: "Driver", icon: "directions-car" },
  ];

  const dietOptions = [
    { value: "VEG", label: "Veg" },
    { value: "NONVEG", label: "Non-Veg" },
    { value: "BOTH", label: "Both" },
  ];

  const nannyCareOptions = [
    { value: "BABY_CARE", label: "Baby Care" },
    { value: "ELDERLY_CARE", label: "Elderly Care" },
    { value: "BOTH", label: "Both" },
  ];

  const ServiceTypeCard = ({ service, isSelected, onPress }: any) => (
    <TouchableOpacity
      style={[styles.serviceCard, isSelected && styles.serviceCardSelected]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <Icon name={service.icon} size={24} color={isSelected ? colors.primary : colors.textSecondary} />
      <Text style={[styles.serviceCardText, isSelected && styles.serviceCardTextSelected]}>
        {service.label}
      </Text>
      {isSelected && <Icon name="check-circle" size={18} color={colors.primary} style={styles.checkIcon} />}
    </TouchableOpacity>
  );

  return (
    <View style={styles.wrapper}>
    <View style={styles.container}>
      {/* Service Type Selection */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Select Service Type *</Text>
        <View style={styles.serviceTypesContainer}>
          {serviceTypes.map((service) => (
            <ServiceTypeCard
              key={service.value}
              service={service}
              isSelected={formData.housekeepingRole?.includes(service.value)}
              onPress={() => onServiceTypeChange(service.value)}
            />
          ))}
        </View>
        {errors.housekeepingRole && <Text style={styles.errorText}>{errors.housekeepingRole}</Text>}
      </View>

      {formData.housekeepingRole?.includes("DRIVER") && (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Driving License Number *</Text>
          <TextInput
            {...registrationKeyboardInputProps}
            style={[styles.input, errors.driverLicenseNumber && styles.inputError]}
            placeholder="Enter your driving license number"
            placeholderTextColor={colors.placeholder}
            value={formData.driverLicenseNumber || ""}
            onChangeText={onDriverLicenseNumberChange}
            autoCapitalize="characters"
            accessibilityLabel="Required driving license number"
          />
          {errors.driverLicenseNumber ? (
            <Text style={styles.errorText}>{errors.driverLicenseNumber}</Text>
          ) : null}
          <Text style={styles.driverLicenseNote}>
            Driver registration is demo-only and replaces other service selections.
            No driver details are sent to a server.
          </Text>
        </View>
      )}

      {/* Cooking Speciality */}
      {isCookSelected && (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Cooking Speciality</Text>
          <View style={styles.optionsContainer}>
            {dietOptions.map((option) => (
              <TouchableOpacity
                key={option.value}
                style={[styles.optionButton, formData.cookingSpeciality === option.value && styles.optionButtonSelected]}
                onPress={() => onCookingSpecialityChange(option.value)}
              >
                <Text style={[styles.optionButtonText, formData.cookingSpeciality === option.value && styles.optionButtonTextSelected]}>
                  {option.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          {errors.cookingSpeciality && <Text style={styles.errorText}>{errors.cookingSpeciality}</Text>}
        </View>
      )}

      {/* Nanny Care Type */}
      {isNannySelected && (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Care Type</Text>
          <View style={styles.optionsContainer}>
            {nannyCareOptions.map((option) => (
              <TouchableOpacity
                key={option.value}
                style={[styles.optionButton, formData.nannyCareType === option.value && styles.optionButtonSelected]}
                onPress={() => onNannyCareTypeChange(option.value)}
              >
                <Text style={[styles.optionButtonText, formData.nannyCareType === option.value && styles.optionButtonTextSelected]}>
                  {option.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          {errors.nannyCareType && <Text style={styles.errorText}>{errors.nannyCareType}</Text>}
        </View>
      )}

      {/* Diet Preference */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Diet Preference</Text>
        <View style={styles.optionsContainer}>
          {dietOptions.map((option) => (
            <TouchableOpacity
              key={option.value}
              style={[styles.optionButton, formData.diet === option.value && styles.optionButtonSelected]}
              onPress={() => onDietChange(option.value)}
            >
              <Text style={[styles.optionButtonText, formData.diet === option.value && styles.optionButtonTextSelected]}>
                {option.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        {errors.diet && <Text style={styles.errorText}>{errors.diet}</Text>}
      </View>

      {/* Description */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Description</Text>
        <TextInput
          {...registrationKeyboardInputProps}
          style={styles.textArea}
          placeholder="Tell us about your skills and experience..."
          placeholderTextColor={colors.placeholder}
          value={formData.description}
          onChangeText={onDescriptionChange}
          multiline
          numberOfLines={4}
          textAlignVertical="top"
        />
      </View>

      {/* Languages */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Languages Spoken</Text>
        <TouchableOpacity style={styles.languageSelector} onPress={() => setLanguageModalVisible(true)}>
          <Text style={styles.languageSelectorText}>
            {selectedLanguages.length > 0 
              ? `${selectedLanguages.length} language${selectedLanguages.length > 1 ? 's' : ''} selected`
              : "Select languages you speak"}
          </Text>
          <Icon name="arrow-drop-down" size={24} color={colors.textSecondary} />
        </TouchableOpacity>
        {selectedLanguages.length > 0 && (
          <View style={styles.languageChipsContainer}>
            {selectedLanguages.map((language, index) => (
              <TouchableOpacity key={index} style={styles.languageChip} onPress={() => handleLanguageSelect(language)}>
                <Text style={styles.languageChipText}>{language}</Text>
                <Icon name="close" size={14} color={colors.textTertiary} />
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>

      {/* Experience and Referral Row */}
      <View style={styles.rowContainer}>
        <View style={[styles.card, styles.halfCard]}>
          <Text style={styles.sectionTitle}>Experience (years)</Text>
          <TextInput
            {...registrationKeyboardInputProps}
            style={styles.input}
            placeholder="Years"
            placeholderTextColor={colors.placeholder}
            value={formData.experience}
            onChangeText={onExperienceChange}
            keyboardType="numeric"
          />
          {errors.experience && <Text style={styles.errorText}>{errors.experience}</Text>}
        </View>
        <View style={[styles.card, styles.halfCard]}>
          <Text style={styles.sectionTitle}>Referral Code</Text>
          <TextInput
            {...registrationKeyboardInputProps}
            style={styles.input}
            placeholder="Enter code"
            placeholderTextColor={colors.placeholder}
            value={formData.referralCode || ""}
            onChangeText={onReferralCodeChange}
          />
        </View>
      </View>

      {/* Agent Referral ID */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Agent Referral ID (Optional)</Text>
        <TextInput
          {...registrationKeyboardInputProps}
          style={styles.input}
          placeholder="Enter agent referral ID"
          placeholderTextColor={colors.placeholder}
          value={formData.agentReferralId || ""}
          onChangeText={onAgentReferralIdChange}
        />
      </View>
      

      <AvailabilityPicker
        value={formData.timeslot}
        onChange={onTimeSlotsChange ?? (() => undefined)}
      />
    </View>
    <Modal
      visible={languageModalVisible}
      transparent
      animationType="slide"
      onRequestClose={() => setLanguageModalVisible(false)}
    >
      <View style={styles.modalOverlay}>
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={() => setLanguageModalVisible(false)}
        />
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Select Languages</Text>
            <TouchableOpacity onPress={() => setLanguageModalVisible(false)}>
              <Icon name="close" size={24} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>
          <ScrollView
            style={styles.languageList}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator
          >
            {availableLanguages.map((item) => (
              <TouchableOpacity
                key={item}
                style={[styles.languageItem, selectedLanguages.includes(item) && styles.languageItemSelected]}
                onPress={() => handleLanguageSelect(item)}
              >
                <Text style={[styles.languageItemText, selectedLanguages.includes(item) && styles.languageItemTextSelected]}>
                  {item}
                </Text>
                {selectedLanguages.includes(item) && <Icon name="check" size={20} color={colors.primary} />}
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
    </View>
  );
};

const createStyles = (colors: ReturnType<typeof useTheme>["colors"]) => StyleSheet.create({
  wrapper: { flex: 1 },
  container: { flex: 1, backgroundColor: colors.background, paddingBottom: 24 },
  card: {
    backgroundColor: colors.card, borderRadius: 16, marginHorizontal: 16, marginVertical: 6,
    padding: 16, borderWidth: 1, borderColor: colors.border,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05, shadowRadius: 2, elevation: 1,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.text, marginBottom: 12 },
  serviceTypesContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  serviceCard: {
    flexBasis: '47%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, paddingVertical: 12, paddingHorizontal: 8, borderRadius: 10,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, position: 'relative',
  },
  serviceCardSelected: { borderColor: colors.primary, backgroundColor: colors.accentSoft },
  serviceCardText: { fontSize: 14, fontWeight: '500', color: colors.textSecondary },
  serviceCardTextSelected: { color: colors.primary, fontWeight: "700" },
  checkIcon: { position: 'absolute', top: 4, right: 4 },
  optionsContainer: { flexDirection: 'row', gap: 12 },
  optionButton: { flex: 1, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, alignItems: 'center' },
  optionButtonSelected: { borderColor: colors.primary, backgroundColor: colors.accentSoft },
  optionButtonText: { fontSize: 14, color: colors.textSecondary },
  optionButtonTextSelected: { color: colors.primary, fontWeight: '700' },
  textArea: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 12, fontSize: 14, color: colors.text, backgroundColor: colors.surface, minHeight: 100, textAlignVertical: 'top' },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 12, fontSize: 14, color: colors.text, backgroundColor: colors.surface },
  inputError: { borderColor: colors.error },
  driverLicenseNote: { fontSize: 12, color: colors.textSecondary, marginTop: 8, lineHeight: 17 },
  errorText: { fontSize: 12, color: colors.error, marginTop: 6 },
  rowContainer: { flexDirection: 'row', marginHorizontal: 16, gap: 12 },
  halfCard: { flex: 1, marginHorizontal: 0 },
  languageSelector: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: 10, padding: 12 },
  languageSelectorText: { fontSize: 14, color: colors.textSecondary },
  languageChipsContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  languageChip: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.accentSoft, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 16, gap: 4 },
  languageChipText: { fontSize: 12, color: colors.primaryDark },
  modalOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'flex-end',
    zIndex: 1000,
    elevation: 1000,
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  modalContent: { backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '80%' },
  languageList: { maxHeight: 360 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: colors.border },
  modalTitle: { fontSize: 18, fontWeight: '700', color: colors.text },
  languageItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: colors.border },
  languageItemSelected: { backgroundColor: colors.accentSoft },
  languageItemText: { fontSize: 16, color: colors.text },
  languageItemTextSelected: { color: colors.primary, fontWeight: '700' },
});

export default ServiceDetails;