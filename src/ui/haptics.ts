import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

type Feedback = 'key' | 'success' | 'reject';

const android = {
  key: Haptics.AndroidHaptics.Keyboard_Tap,
  success: Haptics.AndroidHaptics.Confirm,
  reject: Haptics.AndroidHaptics.Reject,
};

const ios = {
  key: () => Haptics.selectionAsync(),
  success: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
  reject: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
};

/** Vibrations are a bonus: a phone without them must not break anything. */
export function haptic(feedback: Feedback): void {
  const played =
    Platform.OS === 'android'
      ? Haptics.performAndroidHapticsAsync(android[feedback])
      : ios[feedback]();
  played.catch(() => {});
}
