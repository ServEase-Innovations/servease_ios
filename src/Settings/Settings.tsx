// Settings.tsx - Modern Redesign with Gradient Navy Blue Theme
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  Alert,
  TouchableWithoutFeedback,
  Animated,
  Dimensions,
  BackHandler,
  StatusBar,
  InteractionManager,
  ActivityIndicator,
  SafeAreaView,
  Linking,
} from 'react-native';
import { Text, TextInput } from '../theme/BrandTypography';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MaterialIcon from 'react-native-vector-icons/MaterialIcons';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import LinearGradient from 'react-native-linear-gradient';
import { useTheme } from './ThemeContext';
// import { fontSizes, themeOptions, languages } from './settingsConfig';
import AsyncStorage from '@react-native-async-storage/async-storage';
import SecuritySettingsModal from './SecuritySettingsModal';
import ContactUs from '../ContactUs/ContactUs';
import AboutUs from '../AboutUs/AboutPage';
import TnC from '../TermsAndConditions/TnC';
import PrivacyPolicy from '../TermsAndConditions/PrivacyPolicy';
import { HomeHeroPageHeader } from '../common/HomeHeroPageHeader';
import { useTranslation } from 'react-i18next';
import { changeLanguage } from '../../i18n';
import { HOME_M3, HOME_HERO_GRADIENT } from '../theme/brandColors';
import { requestPushNotificationPermission } from '../services/pushNotifications';
import { refreshPushRegistration } from '../services/pushApi';
import { useAppUser } from '../context/AppUserContext';
import { useAuth0 } from 'react-native-auth0';
import { getMobileTabBarHeight } from '../Constants/mobileLayout';
import DeviceInfo from 'react-native-device-info';

const { width, height } = Dimensions.get('window');
const HORIZONTAL_GUTTER = 10;

interface SettingsProps {
  onBack: () => void;
}

const Settings: React.FC<SettingsProps> = ({ onBack }) => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { appUser } = useAppUser();
  const { user: auth0User } = useAuth0();
  const iconGradient = [...HOME_HERO_GRADIENT];
  const {
    theme,
    isDarkMode,
    setTheme,
    colors,
    fontSize,
    setFontSize,
    language,
    setLanguage,
    notifications,
    setNotifications,
    compactMode,
    setCompactMode,
  } = useTheme();

  // Animation values
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const footerClearance = getMobileTabBarHeight(insets.bottom) + 28;
  const [showLanguageModal, setShowLanguageModal] = useState(false);
  const [showSecurityModal, setShowSecurityModal] = useState(false);
  const [showFontSizeModal, setShowFontSizeModal] = useState(false);
  const [showThemeModal, setShowThemeModal] = useState(false);
  const [showAboutModal, setShowAboutModal] = useState(false);
  const [showContactModal, setShowContactModal] = useState(false);
  const [showTnCModal, setShowTnCModal] = useState(false);
  const [showPrivacyPolicyModal, setShowPrivacyPolicyModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [appVersionLabel, setAppVersionLabel] = useState('');
  const [isChangingLanguage, setIsChangingLanguage] = useState(false);

  useEffect(() => {
    const version = DeviceInfo.getVersion();
    const build = DeviceInfo.getBuildNumber();
    const versionIncludesBuild =
      version === build || version.endsWith(`.${build}`);
    setAppVersionLabel(
      versionIncludesBuild ? `ServEaso ${version}` : `ServEaso ${version} (${build})`
    );
  }, []);

  const languages = [
    { code: 'en', name: 'English', nativeName: 'English' },
    { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी' },
    { code: 'bn', name: 'Bengali', nativeName: 'বাংলা' },
    { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ' },
  ];

  const [filteredLanguages, setFilteredLanguages] = useState(languages);

  const fontSizes = [
    { value: 'small', label: 'Small', icon: 'format-size', size: 14, preview: 'Aa' },
    { value: 'medium', label: 'Medium', icon: 'format-size', size: 16, preview: 'Aa' },
    { value: 'large', label: 'Large', icon: 'format-size', size: 18, preview: 'Aa' },
  ];

  const themeOptions = [
    { value: 'light', label: 'Light Mode', icon: 'wb-sunny', description: 'Bright and clean interface' },
    { value: 'dark', label: 'Dark Mode', icon: 'nights-stay', description: 'Easy on the eyes at night' },
  ];

  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      onBack();
      return true;
    });
    return () => backHandler.remove();
  }, [onBack]);

  useEffect(() => {
    if (searchQuery.trim() === '') {
      setFilteredLanguages(languages);
    } else {
      const query = searchQuery.toLowerCase().trim();
      const filtered = languages.filter(
        lang => 
          lang.name.toLowerCase().includes(query) || 
          lang.nativeName.toLowerCase().includes(query)
      );
      setFilteredLanguages(filtered);
    }
  }, [searchQuery]);

  const getFontSizeStyles = () => {
    switch (fontSize) {
      case 'small':
        return { textSize: 14, headingSize: 18, smallText: 12 };
      case 'large':
        return { textSize: 18, headingSize: 24, smallText: 16 };
      default:
        return { textSize: 16, headingSize: 20, smallText: 14 };
    }
  };

  const fontStyles = getFontSizeStyles();

  const handleLanguageChange = async (code: string) => {
    try {
      setIsChangingLanguage(true);
      setShowLanguageModal(false);
      setSearchQuery('');
      
      InteractionManager.runAfterInteractions(async () => {
        try {
          setLanguage(code);
          await changeLanguage(code);
          setIsChangingLanguage(false);
        } catch (error) {
          console.error('❌ Error changing language:', error);
          setIsChangingLanguage(false);
          Alert.alert('Language Change Failed', 'Failed to change language. Please try again.', [{ text: 'OK' }]);
        }
      });
    } catch (error) {
      console.error('❌ Error in handleLanguageChange:', error);
      setIsChangingLanguage(false);
    }
  };

  const handleNotificationToggle = async (enabled: boolean) => {
    if (!enabled) {
      setNotifications(false);
      return;
    }
    const granted = await requestPushNotificationPermission();
    if (!granted) {
      setNotifications(false);
      Alert.alert(
        'Notifications disabled',
        'Enable notifications in iPhone Settings → Serveaso → Notifications to receive booking alerts.',
        [{ text: 'OK' }]
      );
      return;
    }

    const registered = await refreshPushRegistration({
      email: appUser?.email || auth0User?.email,
      role: appUser?.role,
      userId: appUser?.id || appUser?.userId,
      serviceProviderId: appUser?.serviceProviderId,
      customerId: appUser?.customerid || appUser?.customerId,
    });
    setNotifications(registered);
    if (!registered) {
      Alert.alert(
        'Registration failed',
        'Notification permission was granted but device registration failed. Try again after signing in, or reinstall the app.',
        [{ text: 'OK' }]
      );
    }
  };

  const SettingItem = ({ icon, label, value, onPress, rightIcon = 'chevron-right', showSwitch = false, switchValue = false, onSwitchChange, isLast = false, valueDanger = false }: any) => {
    const scaleAnim = useRef(new Animated.Value(1)).current;

    const handlePressIn = () => {
      Animated.spring(scaleAnim, { toValue: 0.98, friction: 5, useNativeDriver: true }).start();
    };
    const handlePressOut = () => {
      Animated.spring(scaleAnim, { toValue: 1, friction: 5, useNativeDriver: true }).start();
    };

    return (
      <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
        <TouchableOpacity
          style={[
            styles.settingItem,
            {
              borderBottomWidth: isLast ? 0 : StyleSheet.hairlineWidth,
              borderBottomColor: isDarkMode ? 'rgba(255,255,255,0.08)' : '#e2e8f0',
            },
          ]}
          onPress={onPress}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          disabled={showSwitch}
          activeOpacity={0.65}
        >
          <View style={styles.settingItemLeft}>
            <View style={styles.settingIconBg}>
              <LinearGradient
                colors={iconGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFillObject}
                pointerEvents="none"
              />
              <MaterialIcon name={icon} size={20} color="#ffffff" />
            </View>
            <Text style={[styles.settingLabel, { color: isDarkMode ? '#f8fafc' : '#0f172a', fontSize: fontStyles.textSize }]}>
              {label}
            </Text>
          </View>
          <View style={styles.settingItemRight}>
            {value && !showSwitch ? (
              <View style={styles.valuePill}>
                <LinearGradient
                  colors={
                    valueDanger
                      ? isDarkMode
                        ? ['#7F1D1D', '#B91C1C']
                        : ['#EF4444', '#B91C1C']
                      : iconGradient
                  }
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={StyleSheet.absoluteFillObject}
                  pointerEvents="none"
                />
                <Text
                  style={[styles.settingValue, { fontSize: fontStyles.smallText }]}
                  numberOfLines={1}
                >
                  {value}
                </Text>
              </View>
            ) : null}
            {showSwitch ? (
              <TouchableOpacity
                onPress={() => onSwitchChange?.(!switchValue)}
                activeOpacity={0.85}
                accessibilityRole="switch"
                accessibilityState={{ checked: switchValue }}
                accessibilityLabel={label}
                style={[
                  styles.gradientSwitch,
                  { justifyContent: switchValue ? 'flex-end' : 'flex-start' },
                ]}
              >
                <LinearGradient
                  colors={
                    switchValue
                      ? isDarkMode
                        ? ['#0891B2', '#22D3EE']
                        : [...HOME_HERO_GRADIENT]
                      : isDarkMode
                        ? ['#334155', '#475569']
                        : ['#CBD5E1', '#E2E8F0']
                  }
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={StyleSheet.absoluteFill}
                  pointerEvents="none"
                />
                <View style={styles.gradientSwitchThumb} />
              </TouchableOpacity>
            ) : (
              <MaterialIcon name={rightIcon} size={20} color={isDarkMode ? '#94a3b8' : '#64748b'} />
            )}
          </View>
        </TouchableOpacity>
      </Animated.View>
    );
  };

  const SectionHeader = ({ title }: { title: string; icon?: string }) => (
    <View style={styles.sectionHeaderContainer}>
      <LinearGradient
        colors={iconGradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFillObject}
        pointerEvents="none"
      />
      <View
        style={[
          styles.sectionHeaderMark,
          { backgroundColor: isDarkMode ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.75)' },
        ]}
      />
      <Text style={[styles.sectionHeader, { fontSize: fontStyles.smallText - 1 }]}>
        {title.toUpperCase()}
      </Text>
    </View>
  );

  const CustomModal = ({ visible, onClose, title, icon = "settings", children }: any) => (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.bottomSheetOverlay}>
          <TouchableWithoutFeedback>
            <Animated.View 
              style={[
                styles.bottomSheetContent, 
                { 
                  backgroundColor: isDarkMode ? '#1e293b' : '#ffffff',
                  paddingBottom: insets.bottom + 20,
                }
              ]}
            >
              <View style={styles.bottomSheetHeader}>
                <View style={[styles.bottomSheetHandle, { backgroundColor: isDarkMode ? '#475569' : '#cbd5e1' }]} />
                <View style={styles.bottomSheetTitleRow}>
                  <View style={styles.bottomSheetIconBg}>
                    <LinearGradient
                      colors={iconGradient}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={StyleSheet.absoluteFillObject}
                      pointerEvents="none"
                    />
                    <MaterialIcon name={icon} size={24} color="#ffffff" />
                  </View>
                  <Text style={[styles.bottomSheetTitle, { color: isDarkMode ? '#f8fafc' : '#0f172a', fontSize: fontStyles.headingSize }]}>
                    {title}
                  </Text>
                  <TouchableOpacity 
                    onPress={onClose} 
                    style={styles.bottomSheetCloseBtn}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <MaterialIcon name="close" size={24} color={isDarkMode ? '#94a3b8' : '#64748b'} />
                  </TouchableOpacity>
                </View>
              </View>
              <ScrollView 
                style={styles.bottomSheetScrollView}
                showsVerticalScrollIndicator={false}
                bounces={true}
              >
                {children}
              </ScrollView>
            </Animated.View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );

  const renderSettingsHeader = () => (
    <View style={[styles.headerShell, { paddingTop: insets.top }]}>
      <LinearGradient
        colors={[...HOME_HERO_GRADIENT]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <View style={styles.headerTopRow}>
        <TouchableOpacity
          style={styles.headerIconBtn}
          onPress={onBack}
          accessibilityLabel="Go back"
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Icon name="arrow-left" size={24} color="#ffffff" />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { fontSize: fontStyles.headingSize }]} numberOfLines={1}>
          Settings
        </Text>
        <View style={styles.headerSideSlot} />
      </View>
    </View>
  );

  const cardStyle = [
    styles.card,
    {
      backgroundColor: isDarkMode ? colors.card : '#ffffff',
      borderWidth: isDarkMode ? 1 : 0,
      borderColor: isDarkMode ? colors.border : 'transparent',
    },
  ];

  return (
    <View style={[styles.container, { backgroundColor: HOME_M3.primary }]}>
      {renderSettingsHeader()}

      <ScrollView
        style={[styles.mainScrollView, { backgroundColor: isDarkMode ? colors.background : '#f1f5f9' }]}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: footerClearance, paddingTop: 8 }}
      >
        <View style={styles.section}>
          <SectionHeader title="Appearance" />
          <View style={cardStyle}>
            <SettingItem
              icon="palette"
              label="Theme"
              iconBg={isDarkMode ? '#1e3a5f' : '#dbeafe'}
              value={themeOptions.find(t => t.value === theme)?.label}
              onPress={() => setShowThemeModal(true)}
            />
            <SettingItem
              icon="format-size"
              label="Font Size"
              iconBg={isDarkMode ? '#1e3a5f' : '#dbeafe'}
              value={fontSizes.find(f => f.value === fontSize)?.label}
              onPress={() => setShowFontSizeModal(true)}
            />
            <SettingItem
              icon="language"
              label="Language"
              iconBg={isDarkMode ? '#1e3a5f' : '#dbeafe'}
              value={languages.find(l => l.code === language)?.name}
              onPress={() => setShowLanguageModal(true)}
              isLast
            />
          </View>
        </View>

        <View style={styles.section}>
          <SectionHeader title="Preferences" />
          <View style={cardStyle}>
            <SettingItem
              icon="notifications-active"
              label="Push Notifications"
              iconBg={isDarkMode ? '#1e3a5f' : '#dbeafe'}
              showSwitch
              switchValue={notifications}
              onSwitchChange={handleNotificationToggle}
            />
            <SettingItem
              icon="dashboard"
              label="Compact Mode"
              iconBg={isDarkMode ? '#1e3a5f' : '#dbeafe'}
              showSwitch
              switchValue={compactMode}
              onSwitchChange={setCompactMode}
              isLast
            />
          </View>
        </View>

        <View style={styles.section}>
          <SectionHeader title="Permissions" />
          <View style={cardStyle}>
            <SettingItem
              icon="location-on"
              label="Location Services"
              iconBg={isDarkMode ? '#1e3a5f' : '#dbeafe'}
              value="Manage"
              onPress={() => {
                Alert.alert(
                  'Location Permissions',
                  'To enable location services:\n\n1. Open device Settings\n2. Tap ServEaso\n3. Tap Permissions\n4. Enable Location\n\nLocation helps find nearby service providers and set your service address.',
                  [
                    { text: 'Cancel', style: 'cancel' },
                    { 
                      text: 'Open Settings', 
                      onPress: () => Linking.openSettings()
                    },
                  ]
                );
              }}
              isLast
            />
          </View>
        </View>

        <View style={styles.section}>
          <SectionHeader title="Privacy & Security" />
          <View style={cardStyle}>
            <SettingItem
              icon="lock"
              label="Privacy Policy"
              iconBg={isDarkMode ? '#3b2800' : '#fef3c7'}
              onPress={() => setShowPrivacyPolicyModal(true)}
            />
            <SettingItem
              icon="security"
              label="Security"
              iconBg={isDarkMode ? '#3b2800' : '#fef3c7'}
              onPress={() => setShowSecurityModal(true)}
            />
            <SettingItem
              icon="gpp-good"
              label="Data Sharing"
              iconBg={isDarkMode ? '#3b2800' : '#fef3c7'}
              value="Disabled"
              valueDanger
              onPress={() => Alert.alert('Coming Soon', 'This feature will be available soon.')}
              isLast
            />
          </View>
        </View>

        <View style={styles.section}>
          <SectionHeader title="About" />
          <View style={cardStyle}>
            <View style={[styles.aboutRow, { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: isDarkMode ? 'rgba(255,255,255,0.08)' : '#e2e8f0' }]}>
              <Text style={[styles.aboutLabel, { color: isDarkMode ? '#94a3b8' : '#64748b', fontSize: fontStyles.textSize }]}>Version</Text>
              <Text style={[styles.aboutValue, { color: isDarkMode ? '#f8fafc' : '#0f172a', fontSize: fontStyles.textSize }]}>{appVersionLabel || '2.4.0 (Enterprise)'}</Text>
            </View>
            <View style={[styles.aboutRow, { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: isDarkMode ? 'rgba(255,255,255,0.08)' : '#e2e8f0' }]}>
              <Text style={[styles.aboutLabel, { color: isDarkMode ? '#94a3b8' : '#64748b', fontSize: fontStyles.textSize }]}>Last Updated</Text>
              <Text style={[styles.aboutValue, { color: isDarkMode ? '#f8fafc' : '#0f172a', fontSize: fontStyles.textSize }]}>Oct 12, 2023</Text>
            </View>
            <TouchableOpacity
              style={styles.termsLinkRow}
              onPress={() => setShowTnCModal(true)}
              activeOpacity={0.7}
            >
              <View style={styles.termsLinkGradient}>
                <LinearGradient
                  colors={iconGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={StyleSheet.absoluteFillObject}
                  pointerEvents="none"
                />
                <Text style={[styles.termsLink, { fontSize: fontStyles.textSize }]}>Terms of Service</Text>
                <MaterialIcon name="arrow-forward" size={18} color="#ffffff" />
              </View>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

        <CustomModal visible={showThemeModal} onClose={() => setShowThemeModal(false)} title="Select Theme" icon="palette">
          {themeOptions.map((option, idx) => (
            <TouchableOpacity
              key={option.value}
              style={[
                styles.modalItem,
                { borderBottomWidth: idx === themeOptions.length - 1 ? 0 : StyleSheet.hairlineWidth, borderBottomColor: isDarkMode ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)' },
                theme === option.value && { backgroundColor: isDarkMode ? 'rgba(56,189,248,0.14)' : 'rgba(0,191,255,0.1)' }
              ]}
              onPress={() => {
                setTheme(option.value as 'light' | 'dark');
                setShowThemeModal(false);
              }}
            >
              <View style={styles.modalItemLeft}>
                <View style={styles.modalIconBg}>
                  <LinearGradient
                    colors={iconGradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={StyleSheet.absoluteFillObject}
                    pointerEvents="none"
                  />
                  <MaterialIcon name={option.icon} size={20} color="#ffffff" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.modalItemText, { color: theme === option.value ? (isDarkMode ? '#38bdf8' : HOME_M3.primaryContainer) : (isDarkMode ? '#f8fafc' : '#0f172a'), fontSize: fontStyles.textSize }]}>
                    {option.label}
                  </Text>
                  <Text style={[styles.modalItemSubText, { color: isDarkMode ? '#94a3b8' : '#64748b', fontSize: fontStyles.smallText }]}>
                    {option.description}
                  </Text>
                </View>
              </View>
              {theme === option.value && (
                <View style={styles.selectionCheck}>
                  <LinearGradient
                    colors={iconGradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={StyleSheet.absoluteFillObject}
                    pointerEvents="none"
                  />
                  <MaterialIcon name="check" size={16} color="#ffffff" />
                </View>
              )}
            </TouchableOpacity>
          ))}
        </CustomModal>

        {/* Font Size Selection Modal */}
        <CustomModal visible={showFontSizeModal} onClose={() => setShowFontSizeModal(false)} title="Font Size" icon="format-size">
          {fontSizes.map((option, idx) => (
            <TouchableOpacity
              key={option.value}
              style={[
                styles.modalItem,
                { borderBottomWidth: idx === fontSizes.length - 1 ? 0 : StyleSheet.hairlineWidth, borderBottomColor: isDarkMode ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)' },
                fontSize === option.value && { backgroundColor: isDarkMode ? 'rgba(56,189,248,0.14)' : 'rgba(0,191,255,0.1)' }
              ]}
              onPress={() => {
                setFontSize(option.value as 'small' | 'medium' | 'large');
                setShowFontSizeModal(false);
              }}
            >
              <View style={styles.modalItemLeft}>
                <View style={styles.modalIconBg}>
                  <LinearGradient
                    colors={iconGradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={StyleSheet.absoluteFillObject}
                    pointerEvents="none"
                  />
                  <Text style={[styles.previewText, { fontSize: option.size }]}>{option.preview}</Text>
                </View>
                <Text style={[styles.modalItemText, { color: fontSize === option.value ? (isDarkMode ? '#38bdf8' : HOME_M3.primaryContainer) : (isDarkMode ? '#f8fafc' : '#0f172a'), fontSize: option.size }]}>
                  {option.label}
                </Text>
              </View>
              {fontSize === option.value && (
                <View style={styles.selectionCheck}>
                  <LinearGradient
                    colors={iconGradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={StyleSheet.absoluteFillObject}
                    pointerEvents="none"
                  />
                  <MaterialIcon name="check" size={16} color="#ffffff" />
                </View>
              )}
            </TouchableOpacity>
          ))}
        </CustomModal>

        {/* Language Selection Modal - Bottom Sheet Style */}
        <Modal 
          visible={showLanguageModal} 
          transparent 
          animationType="slide"
          onRequestClose={() => { 
            setShowLanguageModal(false); 
            setSearchQuery(''); 
          }}
        >
          <TouchableWithoutFeedback onPress={() => { setShowLanguageModal(false); setSearchQuery(''); }}>
            <View style={styles.bottomSheetOverlay}>
              <TouchableWithoutFeedback>
                <Animated.View 
                  style={[
                    styles.bottomSheetContent, 
                    { 
                      backgroundColor: isDarkMode ? '#1e293b' : '#ffffff',
                      paddingBottom: insets.bottom + 20,
                    }
                  ]}
                >
                  {/* Bottom Sheet Header */}
                  <View style={styles.bottomSheetHeader}>
                    <View style={[styles.bottomSheetHandle, { backgroundColor: isDarkMode ? '#475569' : '#cbd5e1' }]} />
                    <View style={styles.bottomSheetTitleRow}>
                      <View style={styles.bottomSheetIconBg}>
                        <LinearGradient
                          colors={iconGradient}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 1 }}
                          style={StyleSheet.absoluteFillObject}
                          pointerEvents="none"
                        />
                        <MaterialIcon name="language" size={24} color="#ffffff" />
                      </View>
                      <Text style={[styles.bottomSheetTitle, { color: isDarkMode ? '#f8fafc' : '#0f172a', fontSize: fontStyles.headingSize }]}>
                        Select Language
                      </Text>
                      <TouchableOpacity 
                        onPress={() => { setShowLanguageModal(false); setSearchQuery(''); }} 
                        style={styles.bottomSheetCloseBtn}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      >
                        <MaterialIcon name="close" size={24} color={isDarkMode ? '#94a3b8' : '#64748b'} />
                      </TouchableOpacity>
                    </View>
                  </View>

                  {/* Search Bar */}
                  <View style={[styles.bottomSheetSearchContainer, { 
                    backgroundColor: isDarkMode ? '#0f172a' : '#f8fafc',
                    borderColor: isDarkMode ? '#334155' : '#e2e8f0',
                  }]}>
                    <MaterialIcon name="search" size={20} color={isDarkMode ? '#67E8F9' : HOME_M3.primaryContainer} />
                    <TextInput
                      style={[styles.bottomSheetSearchInput, { color: isDarkMode ? '#f8fafc' : '#1e293b', fontSize: fontStyles.textSize }]}
                      placeholder="Search language..."
                      placeholderTextColor={isDarkMode ? '#64748b' : '#94a3b8'}
                      value={searchQuery}
                      onChangeText={setSearchQuery}
                      autoFocus={false}
                    />
                    {searchQuery.length > 0 && (
                      <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                        <MaterialIcon name="clear" size={20} color={isDarkMode ? '#67E8F9' : HOME_M3.primaryContainer} />
                      </TouchableOpacity>
                    )}
                  </View>

                  {/* Language List */}
                  <ScrollView 
                    style={styles.bottomSheetScrollView}
                    showsVerticalScrollIndicator={false}
                    bounces={true}
                  >
                    {filteredLanguages.length > 0 ? (
                      filteredLanguages.map((lang, idx) => (
                        <TouchableOpacity
                          key={lang.code}
                          style={[
                            styles.bottomSheetLanguageItem,
                            { borderBottomColor: isDarkMode ? '#334155' : '#e2e8f0' },
                            language === lang.code && { 
                              backgroundColor: isDarkMode ? 'rgba(56,189,248,0.12)' : 'rgba(59,130,246,0.08)',
                              borderLeftWidth: 3,
                              borderLeftColor: HOME_M3.primaryContainer,
                            }
                          ]}
                          onPress={() => handleLanguageChange(lang.code)}
                          activeOpacity={0.7}
                        >
                          <View style={styles.bottomSheetLanguageLeft}>
                            <View style={[
                              styles.bottomSheetLanguageIconBg,
                              language === lang.code 
                                ? { backgroundColor: isDarkMode ? '#1e3a8a' : '#dbeafe' }
                                : { backgroundColor: isDarkMode ? '#334155' : '#f1f5f9' }
                            ]}>
                              <Text style={styles.bottomSheetLanguageEmoji}>
                                {lang.code === 'en' ? '🇬🇧' : '🇮🇳'}
                              </Text>
                            </View>
                            <View style={styles.bottomSheetLanguageTextContainer}>
                              <Text style={[
                                styles.bottomSheetLanguageName, 
                                { 
                                  color: language === lang.code
                                    ? (isDarkMode ? '#67E8F9' : HOME_M3.primaryContainer)
                                    : (isDarkMode ? '#f8fafc' : '#1e293b'),
                                  fontSize: fontStyles.textSize,
                                  fontWeight: language === lang.code ? '700' : '600',
                                }
                              ]}>
                                {lang.name}
                              </Text>
                              <Text style={[
                                styles.bottomSheetLanguageNative, 
                                { color: isDarkMode ? '#94a3b8' : '#64748b', fontSize: fontStyles.smallText }
                              ]}>
                                {lang.nativeName}
                              </Text>
                            </View>
                          </View>
                          {language === lang.code && (
                            <View style={styles.bottomSheetCheckBg}>
                              <LinearGradient
                                colors={iconGradient}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 1 }}
                                style={StyleSheet.absoluteFillObject}
                                pointerEvents="none"
                              />
                              <MaterialIcon name="check" size={18} color="#ffffff" />
                            </View>
                          )}
                        </TouchableOpacity>
                      ))
                    ) : (
                      <View style={styles.bottomSheetNoResults}>
                        <MaterialIcon name="search-off" size={48} color={isDarkMode ? '#38bdf8' : HOME_M3.primaryContainer} />
                        <Text style={[styles.bottomSheetNoResultsText, { color: isDarkMode ? '#94a3b8' : '#64748b', fontSize: fontStyles.textSize }]}>
                          No languages found
                        </Text>
                        <Text style={[styles.bottomSheetNoResultsSubtext, { color: isDarkMode ? '#64748b' : '#94a3b8', fontSize: fontStyles.smallText }]}>
                          Try a different search term
                        </Text>
                      </View>
                    )}
                  </ScrollView>
                </Animated.View>
              </TouchableWithoutFeedback>
            </View>
          </TouchableWithoutFeedback>
        </Modal>

        {/* About Us Modal */}
        <Modal visible={showAboutModal} animationType="slide" onRequestClose={() => setShowAboutModal(false)}>
          <AboutUs onBack={() => setShowAboutModal(false)} visible={showAboutModal} />
        </Modal>

        {/* Contact Us Modal */}
        <Modal visible={showContactModal} animationType="slide" onRequestClose={() => setShowContactModal(false)}>
          <ContactUs onBack={() => setShowContactModal(false)} />
        </Modal>

        {/* Terms & Conditions Modal */}
        <Modal visible={showTnCModal} animationType="slide" onRequestClose={() => setShowTnCModal(false)}>
          <View style={{ flex: 1, backgroundColor: isDarkMode ? colors.background : HOME_M3.surface }}>
            <HomeHeroPageHeader
              title="Terms & Conditions"
              onBack={() => setShowTnCModal(false)}
              titleFontSize={fontStyles.headingSize}
            />
            <TnC />
          </View>
        </Modal>

        {/* Privacy Policy Modal */}
        <Modal visible={showPrivacyPolicyModal} animationType="slide" onRequestClose={() => setShowPrivacyPolicyModal(false)}>
          <View style={{ flex: 1, backgroundColor: isDarkMode ? colors.background : HOME_M3.surface }}>
            <HomeHeroPageHeader
              title="Privacy Policy"
              onBack={() => setShowPrivacyPolicyModal(false)}
              titleFontSize={fontStyles.headingSize}
            />
            <PrivacyPolicy embedded />
          </View>
        </Modal>

        {/* Language Change Loading Overlay */}
        {isChangingLanguage && (
          <View style={styles.loadingOverlay}>
            <View style={[styles.loadingCard, { backgroundColor: isDarkMode ? '#1e293b' : '#ffffff' }]}>
              <ActivityIndicator size="large" color={HOME_M3.primaryContainer} />
              <Text style={[styles.loadingText, { color: isDarkMode ? '#f8fafc' : '#0f172a', fontSize: fontStyles.textSize }]}>
                {t('common.changingLanguage') || 'Changing language...'}
              </Text>
            </View>
          </View>
        )}

        {/* Security Settings Modal */}
        <SecuritySettingsModal 
          visible={showSecurityModal} 
          onClose={() => setShowSecurityModal(false)} 
        />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  // ── Header ──────────────────────────────────────────────────────
  headerShell: {
    width: '100%',
    backgroundColor: HOME_M3.primary,
    paddingBottom: 6,
    overflow: 'hidden',
    position: 'relative',
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    height: 44,
    paddingHorizontal: 12,
  },
  headerIconBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  headerTitle: {
    flex: 1,
    color: '#ffffff',
    fontWeight: '700',
    letterSpacing: -0.3,
    textAlign: 'left',
    lineHeight: 24,
    marginLeft: 4,
    includeFontPadding: false,
  },
  headerSideSlot: {
    width: 40,
    height: 40,
    flexShrink: 0,
  },
  // ── Scroll / Sections ───────────────────────────────────────────
  mainScrollView: {
    flex: 1,
  },
  section: {
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 2,
  },
  sectionHeader: {
    color: '#ffffff',
    fontWeight: '700',
    letterSpacing: 0.7,
    flexShrink: 1,
    lineHeight: 16,
    includeFontPadding: false,
  },
  // ── Card ────────────────────────────────────────────────────────
  card: {
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  // ── Setting row ─────────────────────────────────────────────────
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    paddingHorizontal: 16,
    minHeight: 58,
  },
  settingItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 10,
  },
  settingIconBg: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  settingLabel: {
    fontWeight: '600',
    flexShrink: 1,
    lineHeight: 22,
    includeFontPadding: false,
  },
  settingItemRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  gradientSwitch: {
    width: 52,
    height: 30,
    borderRadius: 16,
    padding: 3,
    justifyContent: 'flex-start',
    overflow: 'hidden',
  },
  gradientSwitchThumb: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#ffffff',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  valuePill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    minHeight: 26,
    borderRadius: 20,
    maxWidth: 160,
    overflow: 'hidden',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingValue: {
    color: '#ffffff',
    fontWeight: '600',
    lineHeight: 16,
    textAlign: 'center',
    includeFontPadding: false,
  },
  // ── About section rows ──────────────────────────────────────────
  aboutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 16,
    minHeight: 50,
  },
  aboutLabel: {
    fontWeight: '500',
    lineHeight: 20,
    includeFontPadding: false,
  },
  aboutValue: {
    fontWeight: '700',
    lineHeight: 20,
    includeFontPadding: false,
  },
  termsLinkRow: {
    alignSelf: 'stretch',
    marginHorizontal: 16,
    marginVertical: 14,
  },
  termsLinkGradient: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    width: '100%',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  termsLink: {
    color: '#ffffff',
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'center',
    lineHeight: 20,
    includeFontPadding: false,
  },
  // ── Modals ──────────────────────────────────────────────────────
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: width * 0.85,
    maxHeight: height * 0.7,
    borderRadius: 16,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  modalTitle: {
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  modalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  modalItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginBottom: 4,
  },
  modalItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 14,
  },
  modalIconBg: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  modalItemText: {
    fontWeight: '600',
    lineHeight: 22,
    includeFontPadding: false,
  },
  modalItemSubText: {
    marginTop: 2,
    lineHeight: 18,
    includeFontPadding: false,
  },
  previewText: {
    color: '#ffffff',
    fontWeight: '700',
    includeFontPadding: false,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  searchInput: {
    flex: 1,
    marginLeft: 10,
    paddingVertical: 8,
  },
  noResultsContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
  },
  noResultsText: {
    marginTop: 16,
    fontWeight: '600',
  },
  // ── Bottom Sheet Styles ─────────────────────────────────────────
  bottomSheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  bottomSheetContent: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: height * 0.85,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 16,
  },
  bottomSheetHeader: {
    paddingTop: 8,
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  bottomSheetHandle: {
    width: 40,
    height: 4,
    backgroundColor: '#cbd5e1',
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 16,
  },
  bottomSheetTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  bottomSheetIconBg: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  bottomSheetTitle: {
    flex: 1,
    fontWeight: '700',
    letterSpacing: -0.3,
    lineHeight: 26,
    includeFontPadding: false,
  },
  bottomSheetCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomSheetSearchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginBottom: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  bottomSheetSearchInput: {
    flex: 1,
    marginLeft: 10,
    paddingVertical: 6,
  },
  bottomSheetScrollView: {
    maxHeight: height * 0.6,
    paddingHorizontal: 20,
  },
  bottomSheetLanguageItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    marginBottom: 8,
  },
  bottomSheetLanguageLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 14,
  },
  bottomSheetLanguageIconBg: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomSheetLanguageEmoji: {
    fontSize: 24,
  },
  bottomSheetLanguageTextContainer: {
    flex: 1,
  },
  bottomSheetLanguageName: {
    fontWeight: '600',
    marginBottom: 2,
    lineHeight: 20,
    includeFontPadding: false,
  },
  bottomSheetLanguageNative: {
    fontWeight: '400',
    lineHeight: 18,
    includeFontPadding: false,
  },
  bottomSheetCheckBg: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  bottomSheetNoResults: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  bottomSheetNoResultsText: {
    marginTop: 16,
    fontWeight: '600',
  },
  bottomSheetNoResultsSubtext: {
    marginTop: 4,
    fontWeight: '400',
  },
  // ── Loading Overlay ─────────────────────────────────────────────
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 9999,
  },
  loadingCard: {
    paddingHorizontal: 32,
    paddingVertical: 24,
    borderRadius: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  loadingText: {
    marginTop: 16,
    fontWeight: '600',
  },
  // kept for legacy modal usage
  resetButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 12,
    marginBottom: 8,
    marginHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderRadius: 12,
  },
  resetButtonText: {
    fontWeight: '700',
  },
  sectionHeaderContainer: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
    minHeight: 28,
    borderRadius: 10,
    maxWidth: '100%',
    overflow: 'hidden',
    position: 'relative',
  },
  sectionHeaderMark: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  selectionCheck: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
});

export default Settings;
