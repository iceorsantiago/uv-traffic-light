import { Image, View } from "react-native";
import { useReduceMotion } from "./useReduceMotion";

const ANIMATED = require("../../assets/brand/uv-willak-logo.gif");
const STATIC = require("../../assets/brand/uv-willak-logo-static.png");
const RATIO = 726 / 315;

/**
 * The UV Willak logo (docs/brand). The sun sets behind the campus mountains and the traffic light goes red, yellow, green.
 * The animation is a GIF because React Native cannot run the CSS animation inside the SVG; with "remove animations"
 * on, the still noon frame is shown instead. The artwork has a light background, so give it a light surface.
 */
export default function BrandLogo({ width = 280 }: { width?: number }) {
  const reduce = useReduceMotion();
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel="UV Willak: alerta UV, Yachay Tech"
      style={{ width, height: width / RATIO, backgroundColor: "#FFFFFF", borderRadius: 18, overflow: "hidden" }}
    >
      <Image source={reduce ? STATIC : ANIMATED} style={{ width, height: width / RATIO }} resizeMode="contain" />
    </View>
  );
}
