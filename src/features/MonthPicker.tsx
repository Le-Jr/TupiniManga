import React from "react";
import { View } from "react-native";
import { Chip, IconButton, Txt, Wrap } from "../components/ui";
import { addMonths, monthShort } from "../domain/dates";
import { fonts } from "../theme/theme";

/** A month of a year, or the year without one. */
export function MonthPicker({ label, value, onChange }: { label: string; value: string; onChange: (when: string) => void }) {
  const year = Number(value.slice(0, 4));
  const shift = (by: number) => onChange(`${year + by}${value.slice(4)}`);
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <Txt small soft style={{ flex: 1 }}>{label}</Txt>
        <IconButton icon="chevron-back" label="Ano anterior" onPress={() => shift(-1)} />
        <Txt style={{ fontFamily: fonts.display, fontSize: 20, lineHeight: 28 }}>{year}</Txt>
        <IconButton icon="chevron-forward" label="Próximo ano" onPress={() => shift(1)} />
      </View>
      <Wrap>
        {Array.from({ length: 12 }, (_, i) => addMonths(`${year}-01`, i)).map((month) => (
          <Chip key={month} label={monthShort(month)} selected={month === value} onPress={() => onChange(month)} />
        ))}
        <Chip label="Sem mês" selected={value.length === 4} onPress={() => onChange(String(year))} />
      </Wrap>
    </View>
  );
}
