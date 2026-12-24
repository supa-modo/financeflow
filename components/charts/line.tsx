import React, { useId, useMemo, useState } from "react";
import { View, type GestureResponderEvent } from "react-native";
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from "react-native-svg";
import { compact } from "../../lib/finance";
import { displayDate } from "../../lib/calendar";
import { colors } from "../../lib/theme";
import { T } from "../ui/kit";

type Point = { x: number; y: number };

/** Smooth line that never rises above or dips below the values it joins (monotone cubic). */
export function smoothPath(points: Point[]) {
  if (!points.length) return "";
  const slopes = points.slice(1).map((point, index) => (point.y - points[index]!.y) / (point.x - points[index]!.x || 1));
  const tangents = points.map((_, index) => {
    const before = slopes[index - 1], after = slopes[index];
    if (before === undefined) return after ?? 0;
    if (after === undefined) return before;
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
  return points.reduce((path, point, index) => {
    if (!index) return `M${point.x.toFixed(1)},${point.y.toFixed(1)}`;
    const last = points[index - 1]!;
    const third = (point.x - last.x) / 3;
    return path + `C${(last.x + third).toFixed(1)},${(last.y + tangents[index - 1]! * third).toFixed(1)} ${(point.x - third).toFixed(1)},${(point.y - tangents[index]! * third).toFixed(1)} ${point.x.toFixed(1)},${point.y.toFixed(1)}`;
  }, "");
}

function niceTicks(low: number, high: number, count = 3) {
  const raw = (high - low) / count || Math.max(Math.abs(high), 100) / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((unit) => unit * power).find((unit) => unit >= raw) ?? raw;
  const start = Math.floor(low / step) * step;
  const ticks: number[] = [];
  for (let value = start; ticks.length < 8; value += step) { ticks.push(value); if (value >= high) break; }
  return ticks;
}

export function Sparkline({ values, width = 64, height = 26, color }: { values: number[]; width?: number; height?: number; color?: string }) {
  const low = Math.min(...values), high = Math.max(...values);
  const points = values.map((value, index) => ({ x: 1 + (index * (width - 2)) / Math.max(1, values.length - 1), y: high === low ? height / 2 : 2 + ((high - value) * (height - 4)) / (high - low) }));
  return <Svg width={width} height={height}><Path d={smoothPath(points)} stroke={color ?? colors.primary} strokeWidth={1.75} fill="none" strokeLinecap="round" /></Svg>;
}

/** A balance over time. Touch and slide to read any day. */
export function LineChart({ dates, values, height = 120, onDark, color = "#1668E3", axis = true, hidden, format, summary, onScrub }: {
  dates: string[]; values: number[]; height?: number; onDark?: boolean; color?: string; axis?: boolean; hidden?: boolean; format: (value: number) => string; summary: string;
  onScrub?: (index: number | null) => void;
}) {
  const id = useId().replace(/[^a-z0-9]/gi, "");
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);
  const ink = onDark ? "#FFFFFF" : color;
  const quiet = onDark ? "rgba(255,255,255,0.7)" : colors.muted;
  const chart = useMemo(() => {
    if (!width || values.length < 2) return null;
    const low = Math.min(...values), high = Math.max(...values);
    const ticks = axis ? niceTicks(low, high === low ? high + Math.max(100, Math.abs(high) * 0.1) : high) : [];
    const bottom = axis ? ticks[0]! : low, top = axis ? ticks[ticks.length - 1]! : high;
    const left = axis ? 32 : 0;
    const y = (value: number) => (top === bottom ? height / 2 : 8 + ((top - value) * (height - 16)) / (top - bottom));
    const points = values.map((value, index) => ({ x: left + 3 + (index * (width - left - 9)) / (values.length - 1), y: y(value) }));
    const line = smoothPath(points);
    return { ticks, left, y, points, line, area: high === low ? null : `${line}L${points.at(-1)!.x},${height}L${points[0]!.x},${height}Z` };
  }, [width, values, height, axis]);
  const move = (index: number | null) => { setActive(index); onScrub?.(index); };
  const track = (event: GestureResponderEvent) => {
    if (!chart) return;
    const step = (width - chart.left - 9) / (values.length - 1);
    const index = Math.max(0, Math.min(values.length - 1, Math.round((event.nativeEvent.locationX - chart.left - 3) / step)));
    if (index !== active) move(index);
  };
  const spot = chart && (active === null ? chart.points.at(-1) : chart.points[active]);
  const middle = dates[Math.floor((dates.length - 1) / 2)]!;
  const short = (day: string) => displayDate(day, { day: "numeric", month: "short" });
  return <View>
    <View accessible accessibilityRole="image" accessibilityLabel={summary} style={{ height }} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderTerminationRequest={() => true}
      onResponderGrant={track} onResponderMove={track} onResponderRelease={() => move(null)} onResponderTerminate={() => move(null)}>
      {chart && spot ? <View pointerEvents="none">
        <Svg width={width} height={height}>
          <Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={ink} stopOpacity={0.16} /><Stop offset="1" stopColor={ink} stopOpacity={0} /></LinearGradient></Defs>
          {chart.ticks.map((tick) => <Line key={tick} x1={chart.left} x2={width} y1={chart.y(tick)} y2={chart.y(tick)} stroke={onDark ? "rgba(255,255,255,0.18)" : colors.line} strokeWidth={1} />)}
          {/* Under a flat line the shading would be a plain pale box. */}
          {chart.area && !onDark ? <Path d={chart.area} fill={`url(#${id})`} /> : null}
          <Path d={chart.line} stroke={ink} strokeWidth={onDark ? 2 : 1.75} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          {active === null ? null : <Line x1={spot.x} x2={spot.x} y1={0} y2={height} stroke={quiet} strokeWidth={1} />}
          <Circle cx={spot.x} cy={spot.y} r={3.5} fill={ink} stroke={onDark ? "#0D59DE" : colors.white} strokeWidth={2} />
        </Svg>
        {chart.ticks.map((tick) => <T key={tick} v="tag" num color={quiet} style={{ position: "absolute", left: 0, top: chart.y(tick) - 7, fontSize: 9 }}>{hidden ? "••" : compact(tick)}</T>)}
        {active === null || onScrub ? null : <View style={{ position: "absolute", top: -6, left: Math.max(chart.left, Math.min(width - 104, spot.x - 52)), width: 104, alignItems: "center", backgroundColor: colors.ink, borderRadius: 9, paddingVertical: 5 }}>
          <T v="tag" num color="#FFFFFF">{format(values[active]!)}</T><T v="tag" color="rgba(255,255,255,0.7)" style={{ fontSize: 9 }}>{short(dates[active]!)}</T>
        </View>}
      </View> : null}
    </View>
    <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 6, paddingLeft: axis ? 32 : 0 }}>
      {[dates[0]!, ...(dates.length > 4 ? [middle] : []), dates.at(-1)!].map((day, index) => <T key={index} v="tag" color={quiet} style={{ fontSize: 9 }}>{short(day)}</T>)}
    </View>
  </View>;
}
