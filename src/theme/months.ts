import type { Kanji } from "./kanji";

/** The months as the old Japanese calendar called them, January first. */
export const OLD_MONTHS: { kanji: Kanji[]; name: string; meaning: string }[] = [
  { kanji: ["睦", "月"], name: "Mutsuki", meaning: "mês da harmonia" },
  { kanji: ["如", "月"], name: "Kisaragi", meaning: "mês de trocar de roupa" },
  { kanji: ["弥", "生"], name: "Yayoi", meaning: "mês dos brotos" },
  { kanji: ["卯", "月"], name: "Uzuki", meaning: "mês da flor de deutzia" },
  { kanji: ["皐", "月"], name: "Satsuki", meaning: "mês de plantar arroz" },
  { kanji: ["水", "無", "月"], name: "Minazuki", meaning: "mês da água" },
  { kanji: ["文", "月"], name: "Fumizuki", meaning: "mês das letras" },
  { kanji: ["葉", "月"], name: "Hazuki", meaning: "mês das folhas" },
  { kanji: ["長", "月"], name: "Nagatsuki", meaning: "mês das noites longas" },
  { kanji: ["神", "無", "月"], name: "Kannazuki", meaning: "mês dos deuses" },
  { kanji: ["霜", "月"], name: "Shimotsuki", meaning: "mês da geada" },
  { kanji: ["師", "走"], name: "Shiwasu", meaning: "mês da correria" },
];
