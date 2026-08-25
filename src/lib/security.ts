import * as LocalAuthentication from 'expo-local-authentication';

export interface DeviceSecurity {
  hasHardware: boolean;
  enrolled: boolean;
  /** True when the device can actually protect what is stored here. */
  protected: boolean;
}

/**
 * Encryption keys live in the Keychain behind the device passcode. Without a
 * passcode set there is nothing holding the door shut, so the app says so
 * plainly instead of implying a protection it does not have.
 */
export async function checkDeviceSecurity(): Promise<DeviceSecurity> {
  try {
    const [hasHardware, enrolled] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
    ]);
    return { hasHardware, enrolled, protected: enrolled };
  } catch {
    return { hasHardware: false, enrolled: false, protected: false };
  }
}
