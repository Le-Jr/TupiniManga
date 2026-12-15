import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { Bar, Button, Field, FieldRow, IconButton, Notice, Screen, Section, Sheet, Txt, Wrap } from "../../src/components/ui";
import { deleteExpense, saveBudget, saveExpense } from "../../src/data/actions";
import { useLibrary } from "../../src/data/store";
import { formatDate, monthLong, monthOf, monthShort, parseDate, today } from "../../src/domain/dates";
import type { Expense } from "../../src/domain/model";
import { formatMoney, moneyInput, parseMoney } from "../../src/domain/money";
import {
  averagePerVolume,
  budgetFor,
  budgetLevel,
  byMonth,
  categoryLabel,
  collectionCost,
  purchases,
  spentInMonth,
  spentInYear,
  type Category,
} from "../../src/domain/spending";
import { SpendRow } from "../../src/features/rows";
import { fonts, space, useTheme } from "../../src/theme/theme";

const CHART = 150;

export default function Spending() {
  const lib = useLibrary();
  const router = useRouter();
  const { c: colors } = useTheme();
  const now = monthOf(today());
  const [month, setMonth] = useState(now);
  const [editing, setEditing] = useState<"budget" | { expense?: Expense }>();

  const year = month.slice(0, 4);
  const all = purchases(lib);
  const spent = spentInMonth(all, month);
  const limit = budgetFor(lib, month);
  const level = budgetLevel(spent, limit);
  const months = byMonth(all, year);
  const top = Math.max(limit, ...months.map((m) => m.total), 1);
  const average = averagePerVolume(lib);
  const inMonth = all.filter((s) => s.date && monthOf(s.date) === month);
  const unpriced = all.filter((s) => s.volume && !s.price).length;
  const undated = all.filter((s) => s.price > 0 && !s.date);
  const categories = (Object.keys(categoryLabel) as Category[]).map((k) => ({
    k,
    total: spentInYear(all.filter((s) => s.category === k), year),
  }));
  const maxCategory = Math.max(...categories.map((x) => x.total));
  const costs = lib.collections
    .map((c) => ({ c, cost: collectionCost(lib, c) }))
    .filter((x) => x.cost.spent > 0 || (x.cost.toComplete ?? 0) > 0)
    .sort((a, b) => b.cost.spent - a.cost.spent);
  const shiftYear = (by: number) => setMonth(`${Number(year) + by}-${month.slice(5)}`);

  return (
    <Screen title="Gastos" kanji={["金"]}>
      <View style={{ gap: space.sm }}>
        <Txt soft>{monthLong(month).replace(/^./, (x) => x.toUpperCase())}</Txt>
        <Txt style={{ fontFamily: fonts.display, fontSize: 36, lineHeight: 48 }}>{formatMoney(spent)}</Txt>
        {limit ? (
          <>
            <Bar value={spent} max={limit} over={level === "passou"} />
            <Txt soft>
              {level === "passou"
                ? `Passou ${formatMoney(spent - limit)} do orçamento de ${formatMoney(limit)}.`
                : `Sobram ${formatMoney(limit - spent)} do orçamento de ${formatMoney(limit)}.`}
            </Txt>
          </>
        ) : null}
        {level === "quase" ? <Notice text="Orçamento do mês quase no limite." /> : null}
        <Wrap style={{ marginTop: space.xs }}>
          <Button title={limit ? "Mudar orçamento" : "Definir orçamento mensal"} onPress={() => setEditing("budget")} />
          <Button title="Gasto extra" icon="add" onPress={() => setEditing({})} />
        </Wrap>
      </View>

      <Section
        title={`${year}: ${formatMoney(spentInYear(all, year))}`}
        action={
          <View style={{ flexDirection: "row" }}>
            <IconButton icon="chevron-back" label="Ano anterior" onPress={() => shiftYear(-1)} />
            <IconButton icon="chevron-forward" label="Próximo ano" disabled={year >= now.slice(0, 4)} onPress={() => shiftYear(1)} />
          </View>
        }
      >
        {months.some((m) => m.total) ? (
          <>
        <View>
          <View style={{ height: CHART, flexDirection: "row", alignItems: "flex-end", borderBottomWidth: 3, borderBottomColor: colors.ink }}>
            {limit ? (
              <View
                style={{
                  position: "absolute",
                  left: 0,
                  right: 0,
                  bottom: (limit / top) * (CHART - 8),
                  borderTopWidth: 1,
                  borderStyle: "dashed",
                  borderColor: colors.red,
                }}
              />
            ) : null}
            {months.map((m) => (
              <Pressable
                key={m.month}
                accessibilityRole="button"
                accessibilityState={{ selected: m.month === month }}
                accessibilityLabel={`${monthLong(m.month)}: ${formatMoney(m.total)}`}
                onPress={() => setMonth(m.month)}
                style={{ flex: 1, height: CHART, justifyContent: "flex-end", alignItems: "center" }}
              >
                <View
                  style={{
                    width: "62%",
                    maxWidth: 34,
                    height: m.total ? Math.max(3, (m.total / top) * (CHART - 8)) : 0,
                    backgroundColor: m.month === month ? colors.fill : colors.ink,
                  }}
                />
              </Pressable>
            ))}
          </View>
          <View style={{ flexDirection: "row", paddingTop: 6 }}>
            {months.map((m) => (
              <Txt
                key={m.month}
                small
                soft={m.month !== month}
                bold={m.month === month}
                style={{ flex: 1, textAlign: "center", fontSize: 11 }}
              >
                {monthShort(m.month)}
              </Txt>
            ))}
          </View>
        </View>
        <Txt small soft>
          Toque num mês para ver os detalhes.{limit ? ` A linha tracejada é o orçamento de ${monthLong(month)}.` : ""}
        </Txt>
          </>
        ) : (
          <Txt soft>Nenhum gasto com data neste ano.</Txt>
        )}
      </Section>

      <Section title={`Compras de ${monthLong(month)}`}>
        {inMonth.length ? (
          <View style={{ gap: space.sm }}>
            {inMonth.map((s) => (
              <SpendRow
                key={s.id}
                lib={lib}
                item={s}
                onPress={() =>
                  s.volume
                    ? router.push({
                        pathname: "/volume/[collection]/[number]",
                        params: { collection: s.volume.collectionId, number: String(s.volume.number) },
                      })
                    : setEditing({ expense: lib.expenses.find((e) => e.id === s.id) })
                }
              />
            ))}
          </View>
        ) : (
          <Txt soft>Nenhuma compra neste mês.</Txt>
        )}
        {unpriced || undated.length ? (
          <Txt small soft>
            {[
              unpriced ? `${unpriced} ${unpriced === 1 ? "volume comprado está" : "volumes comprados estão"} sem preço` : "",
              undated.length ? `${undated.length} sem data, fora dos totais por mês e ano` : "",
            ]
              .filter(Boolean)
              .join("; ")}
            .
          </Txt>
        ) : null}
      </Section>

      {maxCategory > 0 ? (
        <Section title={`Por categoria em ${year}`}>
          {categories.map(({ k, total }) => (
            <View key={k} style={{ gap: space.xs }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Txt>{categoryLabel[k]}</Txt>
                <Txt soft>{formatMoney(total)}</Txt>
              </View>
              <Bar value={total} max={maxCategory} />
            </View>
          ))}
        </Section>
      ) : null}

      <Section title="Por coleção">
        {average ? <Txt soft>Média de {formatMoney(average)} por volume com preço registrado.</Txt> : null}
        {costs.length ? (
          costs.map(({ c, cost }) => (
            <Pressable
              key={c.id}
              accessibilityRole="button"
              onPress={() => router.push({ pathname: "/collection/[id]", params: { id: c.id } })}
            >
              <View style={{ flexDirection: "row", justifyContent: "space-between", gap: space.md }}>
                <Txt bold style={{ flexShrink: 1 }}>{c.title}</Txt>
                <Txt>{formatMoney(cost.spent)}</Txt>
              </View>
              <Txt small soft>
                {cost.average ? `média ${formatMoney(cost.average)}, ` : ""}
                {cost.missing === 0
                  ? "nada faltando"
                  : `faltam ${cost.missing}, cerca de ${formatMoney(cost.toComplete ?? 0)} para completar`}
              </Txt>
            </Pressable>
          ))
        ) : (
          <Txt soft>Registre o preço de uma compra, ou o preço médio esperado de uma coleção, para ver os totais aqui.</Txt>
        )}
      </Section>

      {editing === "budget" ? <BudgetSheet month={month} current={limit} onClose={() => setEditing(undefined)} /> : null}
      {editing && editing !== "budget" ? <ExpenseSheet expense={editing.expense} onClose={() => setEditing(undefined)} /> : null}
    </Screen>
  );
}

function BudgetSheet({ month, current, onClose }: { month: string; current: number; onClose: () => void }) {
  const [text, setText] = useState(current ? moneyInput(current) : "");
  const value = text.trim() ? parseMoney(text) : 0;
  return (
    <Sheet
      visible
      onClose={onClose}
      title="Orçamento mensal"
      footer={
        <Button
          title="Salvar"
          kind="primary"
          disabled={value === undefined}
          onPress={() => {
            saveBudget(value ?? 0, month);
            onClose();
          }}
        />
      }
    >
      <Field
        label="Limite por mês (R$)"
        value={text}
        onChangeText={setText}
        keyboardType="decimal-pad"
        autoFocus
        hint={`Vale de ${monthLong(month)} em diante. Deixe vazio para não ter limite.`}
        error={value === undefined ? "Use um valor como 150,00" : undefined}
      />
    </Sheet>
  );
}

function ExpenseSheet({ expense, onClose }: { expense?: Expense; onClose: () => void }) {
  const [description, setDescription] = useState(expense?.description ?? "");
  const [priceText, setPrice] = useState(moneyInput(expense?.price));
  const [dateText, setDate] = useState(formatDate(expense?.date ?? today()));
  const [place, setPlace] = useState(expense?.place ?? "");
  const price = parseMoney(priceText);
  const date = parseDate(dateText);
  return (
    <Sheet
      visible
      onClose={onClose}
      title={expense ? "Editar gasto extra" : "Gasto extra"}
      footer={
        <>
          {expense ? (
            <Button
              title="Excluir"
              kind="danger"
              onPress={() => {
                deleteExpense(expense.id);
                onClose();
              }}
            />
          ) : null}
          <Button
            title="Salvar"
            kind="primary"
            disabled={!description.trim() || price === undefined || !date}
            onPress={() => {
              saveExpense({ id: expense?.id, description: description.trim(), price: price!, date: date!, place: place.trim() });
              onClose();
            }}
          />
        </>
      }
    >
      <Field label="O que foi" value={description} onChangeText={setDescription} placeholder="Caderno, plástico protetor, estante…" />
      <FieldRow>
        <Field
          label="Valor (R$)"
          value={priceText}
          onChangeText={setPrice}
          keyboardType="decimal-pad"
          error={priceText && price === undefined ? "Use um valor como 39,90" : undefined}
        />
        <Field label="Data" value={dateText} onChangeText={setDate} error={date ? undefined : "Use dia/mês/ano"} />
      </FieldRow>
      <Field label="Onde comprou" value={place} onChangeText={setPlace} />
    </Sheet>
  );
}
