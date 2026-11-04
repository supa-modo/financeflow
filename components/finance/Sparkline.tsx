import React from "react";
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from "react-native-svg";

type SparklineProps = {
  values: number[];
  width: number;
  height: number;
  color?: string;
  id: string;
};

export function Sparkline({ values, width, height, color = "#FFFFFF", id }: SparklineProps) {
  if (values.length < 2) return null;

  const pad = 4;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const step = (width - pad * 2) / (values.length - 1);
  const points = values.map((value, index) => ({
    x: pad + index * step,
    y: pad + (1 - (value - min) / range) * (height - pad * 2),
  }));

  const line = points
    .map((point, index) => {
      if (index === 0) return `M${point.x},${point.y}`;
      const prev = points[index - 1]!;
      const midX = (prev.x + point.x) / 2;
      return `C${midX},${prev.y} ${midX},${point.y} ${point.x},${point.y}`;
    })
    .join(" ");
  const last = points[points.length - 1]!;
  const first = points[0]!;
  const area = `${line} L${last.x},${height} L${first.x},${height} Z`;

  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={color} stopOpacity="0.28" />
          <Stop offset="1" stopColor={color} stopOpacity="0" />
        </LinearGradient>
      </Defs>
      <Path d={area} fill={`url(#${id})`} />
      <Path d={line} stroke={color} strokeWidth={2} fill="none" strokeLinecap="round" />
      <Circle cx={last.x} cy={last.y} r={3.5} fill={color} />
    </Svg>
  );
}
