import { useEffect, useState } from 'react';
import { Keyboard } from 'react-native';

/** Whether the phone's own keyboard is open. */
export function useKeyboardVisible(): boolean {
  const [isVisible, setVisible] = useState(false);

  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => setVisible(true));
    const hidden = Keyboard.addListener('keyboardDidHide', () => setVisible(false));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);

  return isVisible;
}
