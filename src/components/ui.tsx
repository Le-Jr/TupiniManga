import React, { useSyncExternalStore } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type ViewStyle,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fonts, makeStyles, space, useTheme } from "../theme/theme";
import type { Kanji } from "../theme/kanji";
import { Backdrop, Caption } from "./manga";

export type IconName = React.ComponentProps<typeof Ionicons>["name"];

export function Txt({ style, soft, bold, small, ...rest }: TextProps & { soft?: boolean; bold?: boolean; small?: boolean }) {
  const s = useStyles();
  return (
    <Text {...rest} style={[s.text, small && s.small, soft && s.soft, bold && { fontFamily: fonts.bold }, style]} />
  );
}

export function Heading({ style, ...rest }: TextProps) {
  const s = useStyles();
  return <Text accessibilityRole="header" {...rest} style={[s.heading, style]} />;
}

/** Titled block. */
export function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  const s = useStyles();
  return (
    <View style={s.section}>
      <View style={s.sectionHead}>
        <Caption>{title}</Caption>
        {action}
      </View>
      {children}
    </View>
  );
}

export function Button({
  title,
  onPress,
  icon,
  kind = "secondary",
  disabled,
  style,
}: {
  title: string;
  onPress: () => void;
  icon?: IconName;
  kind?: "primary" | "secondary" | "plain" | "danger";
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const s = useStyles();
  const { c } = useTheme();
  const fg = kind === "primary" ? c.onFill : kind === "secondary" ? c.ink : c.red;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        kind === "plain" && { paddingHorizontal: space.sm },
        pressed && { transform: [{ scale: 0.97 }] },
        disabled && { opacity: 0.45 },
        style,
      ]}
    >
      {kind === "plain" ? null : (
        <View
          style={[
            s.buttonPlate,
            kind === "primary" && { backgroundColor: c.fill, borderColor: c.fill },
            kind === "danger" && { borderColor: c.red },
          ]}
        />
      )}
      {icon ? <Ionicons name={icon} size={18} color={fg} /> : null}
      <Text style={[s.buttonText, { color: fg }]}>{title}</Text>
    </Pressable>
  );
}

export function IconButton({
  icon,
  label,
  onPress,
  disabled,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const s = useStyles();
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [s.iconButton, (pressed || disabled) && { opacity: 0.35 }]}
    >
      <Ionicons name={icon} size={22} color={c.ink} />
    </Pressable>
  );
}

export function Field({
  label,
  hint,
  error,
  style,
  ...rest
}: TextInputProps & { label: string; hint?: string; error?: string }) {
  const s = useStyles();
  const { c } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <Txt small soft>{label}</Txt>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={c.inkFaint}
        {...rest}
        style={[s.input, rest.multiline && s.multiline, error ? { borderColor: c.red } : null, style]}
      />
      {error ? <Txt small style={{ color: c.red }}>{error}</Txt> : hint ? <Txt small soft>{hint}</Txt> : null}
    </View>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  const s = useStyles();
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      hitSlop={{ top: 4, bottom: 4 }}
      style={({ pressed }) => [
        s.chip,
        selected && { backgroundColor: c.ink, borderColor: c.ink },
        pressed && { opacity: 0.7 },
      ]}
    >
      <Text style={[s.chipText, selected && { color: c.bg }]}>{label}</Text>
    </Pressable>
  );
}

/** One choice out of a few, shown as chips under a label. */
export function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Record<T, string>;
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View style={{ gap: 6 }}>
      <Txt small soft>{label}</Txt>
      <Wrap>
        {(Object.keys(options) as T[]).map((k) => (
          <Chip key={k} label={options[k]} selected={k === value} onPress={() => onChange(k)} />
        ))}
      </Wrap>
    </View>
  );
}

export function Wrap({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }, style]}>{children}</View>;
}

/** Fields side by side, wrapping when there is no room. */
export function FieldRow({ children }: { children: React.ReactNode }) {
  return (
    <Wrap style={{ gap: space.md }}>
      {React.Children.map(children, (child) => (
        <View style={{ flexGrow: 1, flexBasis: 140 }}>{child}</View>
      ))}
    </Wrap>
  );
}

export function Toggle({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  const s = useStyles();
  const { c } = useTheme();
  return (
    <View style={s.toggle}>
      <Pressable accessible={false} style={{ flex: 1 }} onPress={() => onChange(!value)}>
        <Txt>{label}</Txt>
        {hint ? <Txt small soft>{hint}</Txt> : null}
      </Pressable>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ true: c.fill, false: c.lineStrong }}
        thumbColor="#FFFFFF"
        {...(Platform.OS === "web" ? { activeThumbColor: "#FFFFFF" } : null)}
      />
    </View>
  );
}

export function Notice({ text, strong, icon }: { text: string; strong?: boolean; icon?: IconName }) {
  const { c } = useTheme();
  return (
    <View
      accessibilityRole="alert"
      style={{
        flexDirection: "row",
        gap: space.sm,
        padding: space.md,
        backgroundColor: c.blush,
        borderLeftWidth: 5,
        borderLeftColor: strong ? c.fill : c.ink,
      }}
    >
      <Ionicons
        name={icon ?? (strong ? "hand-left-outline" : "alert-circle-outline")}
        size={19}
        color={strong ? c.red : c.ink}
        style={{ marginTop: 1 }}
      />
      <Txt style={{ flex: 1 }}>{text}</Txt>
    </View>
  );
}

/** Bottom sheet on phones, centred dialog on wide screens. */
export function Sheet({
  visible,
  onClose,
  title,
  children,
  footer,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const s = useStyles();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const wide = width >= 720;
  return (
    <Modal visible={visible} transparent animationType={wide ? "fade" : "slide"} onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView
        behavior="padding"
        enabled={Platform.OS !== "web"}
        style={[s.sheetRoot, wide && { justifyContent: "center" }]}
      >
        <Pressable accessibilityLabel="Fechar" style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          accessibilityViewIsModal
          style={[s.sheet, { maxHeight: height * 0.9, paddingBottom: space.lg + insets.bottom }, wide && { borderWidth: 3 }]}
        >
          <View style={s.sheetHead}>
            <Heading style={{ flex: 1 }}>{title}</Heading>
            <IconButton icon="close" label="Fechar" onPress={onClose} />
          </View>
          <ScrollView
            style={{ flexShrink: 1 }}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: space.lg, padding: space.lg, paddingTop: space.xs }}
          >
            {children}
          </ScrollView>
          {footer ? <View style={s.sheetFoot}>{footer}</View> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function Confirm({
  visible,
  title,
  body,
  action,
  onConfirm,
  onClose,
}: {
  visible: boolean;
  title: string;
  body: string;
  action: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button title="Cancelar" kind="plain" onPress={onClose} />
          <Button
            title={action}
            kind="primary"
            onPress={() => {
              onClose();
              onConfirm();
            }}
          />
        </>
      }
    >
      <Txt>{body}</Txt>
    </Sheet>
  );
}

/** Page frame: safe area, scroll, centred column on wide screens. */
export function Screen({
  title,
  back,
  kanji,
  hero,
  actions,
  children,
}: {
  title?: string;
  back?: boolean;
  /** Drawn large and hollow behind the title. */
  kanji?: [Kanji, Kanji] | [Kanji];
  /** Full-width opening that replaces the title bar. */
  hero?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const s = useStyles();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  return (
    <View style={[s.screen, { paddingTop: hero ? 0 : insets.top }]}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1 }}
      >
        {hero}
        {kanji ? <Backdrop kanji={kanji} /> : null}
        <View style={[s.body, { paddingBottom: space.xxl + (back ? insets.bottom : 0) }]}>
        {hero ? null : (
        <View style={s.head}>
          {back ? (
            <IconButton
              icon="arrow-back"
              label="Voltar"
              onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
            />
          ) : null}
          <Text accessibilityRole="header" style={s.title} numberOfLines={2}>
            {title ?? ""}
          </Text>
          {actions}
        </View>
        )}
        {children}
        </View>
      </ScrollView>
    </View>
  );
}

/** Content width of `Screen`, for grids. */
export const MAX_WIDTH = 920;
export function useGrid(minItem: number, gap: number = space.md): { gap: number; item: number } {
  const { width } = useWindowDimensions();
  const inner = Math.min(width, MAX_WIDTH) - space.lg * 2;
  const columns = Math.max(2, Math.floor((inner + gap) / (minItem + gap)));
  return { gap, item: Math.floor((inner - gap * (columns - 1)) / columns) };
}

export function Bar({ value, max, over }: { value: number; max: number; over?: boolean }) {
  const { c } = useTheme();
  const share = max > 0 ? Math.min(1, value / max) : 0;
  return (
    <View style={{ height: 12, backgroundColor: c.inset, overflow: "hidden", transform: [{ skewX: "-20deg" }], marginHorizontal: 2 }}>
      <View style={{ width: `${share * 100}%`, height: 12, backgroundColor: over ? c.fill : c.ink }} />
    </View>
  );
}

// ---------- toast ----------

let message: string | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;
const toastListeners = new Set<() => void>();
function setMessage(m: string | undefined) {
  message = m;
  toastListeners.forEach((l) => l());
}
export function toast(m: string) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => setMessage(undefined), 3500);
  setMessage(m);
}
const subscribeToast = (l: () => void) => {
  toastListeners.add(l);
  return () => toastListeners.delete(l);
};
export function Toast() {
  const s = useStyles();
  const { c } = useTheme();
  const m = useSyncExternalStore(subscribeToast, () => message, () => message);
  if (!m) return null;
  return (
    <View style={s.toastWrap}>
      <View accessibilityLiveRegion="polite" style={s.toast}>
        <Txt style={{ color: c.bg }}>{m}</Txt>
      </View>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  text: { color: c.ink, fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  small: { fontSize: 13, lineHeight: 18 },
  soft: { color: c.inkSoft },
  heading: { color: c.ink, fontFamily: fonts.display, fontSize: 20, lineHeight: 28 },
  section: { gap: space.md, marginTop: space.xxl },
  sectionHead: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    columnGap: space.md,
    minHeight: 32,
  },
  button: {
    minHeight: 46,
    paddingHorizontal: space.xl,
    paddingVertical: space.sm,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
  },
  buttonPlate: {
    ...StyleSheet.absoluteFillObject,
    marginHorizontal: 5,
    backgroundColor: c.paper,
    borderWidth: 2,
    borderColor: c.ink,
    transform: [{ skewX: "-12deg" }],
  },
  buttonText: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 20, flexShrink: 1 },
  iconButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  input: {
    minHeight: 46,
    borderWidth: 2,
    borderColor: c.ink,
    backgroundColor: c.paper,
    color: c.ink,
    fontFamily: fonts.body,
    fontSize: 16,
    paddingHorizontal: space.md,
    paddingVertical: 10,
  },
  multiline: { minHeight: 92, textAlignVertical: "top", lineHeight: 23 },
  chip: {
    minHeight: 36,
    paddingHorizontal: space.md,
    borderWidth: 1.5,
    borderColor: c.lineStrong,
    backgroundColor: c.paper,
    alignItems: "center",
    justifyContent: "center",
  },
  chipText: { fontFamily: fonts.medium, fontSize: 14, color: c.inkSoft },
  toggle: { flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 46 },
  sheetRoot: { flex: 1, justifyContent: "flex-end", alignItems: "center", backgroundColor: c.overlay },
  sheet: {
    width: "100%",
    maxWidth: 560,
    backgroundColor: c.bg,
    borderTopWidth: 4,
    borderColor: c.ink,
  },
  sheetHead: { flexDirection: "row", alignItems: "center", paddingLeft: space.lg, paddingRight: space.sm, paddingTop: space.sm },
  sheetFoot: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
    justifyContent: "flex-end",
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    borderTopWidth: 1,
    borderTopColor: c.line,
  },
  screen: { flex: 1, backgroundColor: c.bg },
  body: { width: "100%", maxWidth: MAX_WIDTH, alignSelf: "center", padding: space.lg },
  head: { flexDirection: "row", alignItems: "center", gap: space.xs, minHeight: 60, marginBottom: space.md },
  title: { flex: 1, color: c.ink, fontFamily: fonts.display, fontSize: 32, lineHeight: 42 },
  toastWrap: {
    pointerEvents: "none",
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 96,
    alignItems: "center",
    paddingHorizontal: space.lg,
  },
  toast: {
    maxWidth: 520,
    backgroundColor: c.ink,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
}));
