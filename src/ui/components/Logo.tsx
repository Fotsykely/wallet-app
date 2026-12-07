import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { useTheme } from '@/ui/theme';

/** The mark of the app, as in `assets/images/logo.svg`: a coin going into an envelope. */
export function Logo({ size }: { size: number }) {
  const { colors } = useTheme();

  return (
    <Svg width={size} height={size} viewBox="-320 -320 640 660" accessibilityElementsHidden>
      <Circle cx={0} cy={-183} r={125} fill={colors.warning} />
      <Circle cx={0} cy={-183} r={68} fill="none" stroke={colors.background} strokeWidth={24} />
      {/* Outlined in the background color, to stand apart from the coin. */}
      <Rect x={-302} y={-95} width={604} height={424} rx={94} fill={colors.background} />
      <Rect x={-280} y={-73} width={560} height={380} rx={72} fill={colors.primary} />
      <Path
        d="M -216 -8 L 0 148 L 216 -8"
        fill="none"
        stroke={colors.background}
        strokeWidth={46}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
