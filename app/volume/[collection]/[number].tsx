import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Cover, CoverZoom, Seal } from "../../../src/components/books";
import { Stamp } from "../../../src/components/motion";
import { Button, Field, FieldRow, Heading, IconButton, Screen, Section, Toggle, Txt } from "../../../src/components/ui";
import { updateVolume } from "../../../src/data/actions";
import { useLibrary } from "../../../src/data/store";
import { formatDate, parseDate } from "../../../src/domain/dates";
import { getVolume, isOwned, volumeArt, volumeStatus, volumeStatusLabel, type Art, type Collection, type Volume } from "../../../src/domain/model";
import { moneyInput, parseMoney } from "../../../src/domain/money";
import { announce, openPurchase } from "../../../src/features/BuySheet";
import { CoverPicker } from "../../../src/features/CoverPicker";
import { space } from "../../../src/theme/theme";

export default function VolumeScreen() {
  const { collection, number } = useLocalSearchParams<{ collection: string; number: string }>();
  const lib = useLibrary();
  const router = useRouter();
  const c = lib.byId[collection];
  const n = Number(number);
  if (!c || !(n >= 1 && n <= c.totalVolumes))
    return (
      <Screen back title="Volume não encontrado">
        <Txt soft>A coleção pode ter sido excluída ou ter menos volumes.</Txt>
      </Screen>
    );
  const go = (to: number) => router.setParams({ number: String(to) });
  return (
    <Screen
      back
      kanji={["巻"]}
      title={`Volume ${n}`}
      actions={
        <>
          <IconButton icon="chevron-back" label="Volume anterior" disabled={n <= 1} onPress={() => go(n - 1)} />
          <IconButton icon="chevron-forward" label="Próximo volume" disabled={n >= c.totalVolumes} onPress={() => go(n + 1)} />
        </>
      }
    >
      {/* The key resets the text fields when moving between volumes. */}
      <Details key={n} c={c} v={getVolume(lib, c.id, n)} art={volumeArt(lib, c, n)} />
    </Screen>
  );
}

function Details({ c, v, art }: { c: Collection; v: Volume; art: Art }) {
  const [zoom, setZoom] = useState(false);
  const [picking, setPicking] = useState(false);
  const owned = isOwned(v);
  const status = volumeStatus(v);
  const change = (patch: Partial<Volume>) => announce(c.title, updateVolume(c.id, v.number, patch));

  return (
    <>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.xl }}>
        <View>
          <Pressable accessibilityRole="button" accessibilityLabel="Ampliar capa" onPress={() => setZoom(true)}>
            <Cover {...art} title={c.title} number={v.number} width={180} missing={!owned} animated />
          </Pressable>
          <View style={{ position: "absolute", right: 8, top: 8, pointerEvents: "none" }}>
            <Stamp stamp={status}>
              <Seal status={status} size={48} />
            </Stamp>
          </View>
          <Button title={!art.borrowed ? "Trocar capa" : "Adicionar capa"} kind="plain" onPress={() => setPicking(true)} />
        </View>
        <View style={{ flexGrow: 1, flexBasis: 240, gap: space.md }}>
          <View>
            <Txt bold>{c.title}</Txt>
            <Heading>{volumeStatusLabel[status]}</Heading>
          </View>
          {owned ? (
            <Button
              title={v.read ? "Desmarcar lido" : "Marcar como lido"}
              kind={v.read ? "secondary" : "primary"}
              icon={v.read ? "arrow-undo-outline" : "checkmark"}
              onPress={() => change({ read: !v.read })}
            />
          ) : (
            <Button title="Registrar compra" kind="primary" icon="add" onPress={() => openPurchase(c.id, v.number)} />
          )}
          <View>
            <Toggle label="Recebido" hint="Está nas suas mãos" value={v.received} onChange={(received) => change({ received })} />
            {v.read ? null : <Toggle label="Lendo" value={v.reading} onChange={(reading) => change({ reading })} />}
            {owned ? null : <Toggle label="Lido" value={v.read} onChange={(read) => change({ read })} />}
            <Toggle label={v.received ? "Foi presente" : "Vou ganhar de presente"} value={v.gift} onChange={(gift) => change({ gift })} />
            {owned ? (
              <Toggle label="Emprestado" value={v.lent} onChange={(lent) => change({ lent })} />
            ) : (
              <>
                <Toggle label="Desejado" value={v.wanted} onChange={(wanted) => change({ wanted })} />
                <Toggle label="Não comprar agora" value={v.skip} onChange={(skip) => change({ skip })} />
              </>
            )}
          </View>
          {v.lent ? <Text v={v} field="lentTo" label="Emprestado para" change={change} /> : null}
        </View>
      </View>

      {v.purchased ? <PurchaseFields v={v} change={change} /> : null}

      <Section title="Anotações">
        <FieldRow>
          <Text v={v} field="title" label="Título do volume" change={change} />
          <Text v={v} field="isbn" label="ISBN" change={change} />
        </FieldRow>
        <Text v={v} field="notes" label="Observação" change={change} multiline />
      </Section>

      <CoverZoom visible={zoom} onClose={() => setZoom(false)} {...art} title={c.title} number={v.number} />
      {picking ? (
        <CoverPicker
          initialQuery={`${c.title} ${v.number}`}
          initialIsbn={v.isbn}
          hasCover={!!v.cover}
          onClose={() => setPicking(false)}
          onPick={(cover, isbn) => {
            change(isbn ? { cover, isbn } : { cover });
            setPicking(false);
          }}
        />
      ) : null}
    </>
  );
}

type Change = (patch: Partial<Volume>) => void;

/** Text field that saves as you type. */
function Text({
  v,
  field,
  label,
  change,
  multiline,
}: {
  v: Volume;
  field: "lentTo" | "title" | "isbn" | "notes" | "place";
  label: string;
  change: Change;
  multiline?: boolean;
}) {
  return <Field label={label} value={v[field]} onChangeText={(t) => change({ [field]: t })} multiline={multiline} />;
}

function PurchaseFields({ v, change }: { v: Volume; change: Change }) {
  const [price, setPrice] = useState(moneyInput(v.price));
  const [date, setDate] = useState(v.date ? formatDate(v.date) : "");
  const badPrice = !!price.trim() && parseMoney(price) === undefined;
  const badDate = !!date.trim() && !parseDate(date);
  return (
    <Section
      title="Compra"
      action={
        <Button
          title="Desfazer compra"
          kind="plain"
          onPress={() => change({ purchased: false, price: undefined, date: undefined, place: "", impulse: false })}
        />
      }
    >
      <FieldRow>
        <Field
          label="Preço pago (R$)"
          value={price}
          onChangeText={(t) => {
            setPrice(t);
            if (!t.trim() || parseMoney(t) !== undefined) change({ price: parseMoney(t) });
          }}
          keyboardType="decimal-pad"
          error={badPrice ? "Use um valor como 39,90" : undefined}
        />
        <Field
          label="Data da compra"
          value={date}
          placeholder="dia/mês/ano"
          onChangeText={(t) => {
            setDate(t);
            if (!t.trim() || parseDate(t)) change({ date: parseDate(t) });
          }}
          keyboardType="numbers-and-punctuation"
          error={badDate ? "Use dia/mês/ano" : undefined}
        />
        <Text v={v} field="place" label="Onde comprou" change={change} />
      </FieldRow>
      <Toggle label="Compra por impulso" value={v.impulse} onChange={(impulse) => change({ impulse })} />
    </Section>
  );
}
