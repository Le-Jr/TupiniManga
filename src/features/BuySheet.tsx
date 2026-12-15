// Records a purchase from anywhere in the app. This is where impulse buying
// meets the facts: what is already owned, unread, paused or over budget.
import React, { useState, useSyncExternalStore } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { Cover } from "../components/books";
import { Button, Chip, Field, FieldRow, Notice, Sheet, Toggle, Txt, Wrap, toast } from "../components/ui";
import { buyVolume, saveCollection, type VolumeOutcome } from "../data/actions";
import { useLibrary } from "../data/store";
import { formatDate, parseDate, today } from "../domain/dates";
import { getVolume, progress, statusLabel, volumeArt, volumeStatus, volumeStatusLabel } from "../domain/model";
import { parseMoney } from "../domain/money";
import { purchaseWarnings } from "../domain/rules";
import { collectionCost } from "../domain/spending";
import { space } from "../theme/theme";

interface Request {
  key: number;
  collectionId?: string;
  number?: number;
}
let request: Request | undefined;
let count = 0;
const listeners = new Set<() => void>();
function set(r: Request | undefined) {
  request = r;
  listeners.forEach((l) => l());
}
export function openPurchase(collectionId?: string, number?: number) {
  set({ key: ++count, collectionId, number });
}

export function BuySheetHost() {
  const r = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => request,
    () => request,
  );
  return r ? <BuySheet key={r.key} start={r} onClose={() => set(undefined)} /> : null;
}

export function announce(title: string, o: VolumeOutcome, fallback?: string) {
  if (o.completed) toast(`${title}: todos os volumes na estante. Já pode concluir a coleção.`);
  else if (o.reopened) toast(`${title} voltou para “Ativa”: falta volume.`);
  else if (fallback) toast(fallback);
}

function BuySheet({ start, onClose }: { start: Request; onClose: () => void }) {
  const lib = useLibrary();
  const router = useRouter();
  const [collectionId, setCollectionId] = useState(start.collectionId);
  const [numberText, setNumberText] = useState(start.number ? String(start.number) : "");
  const [priceText, setPriceText] = useState("");
  const [dateText, setDateText] = useState(formatDate(today()));
  const [place, setPlace] = useState("");
  const [impulse, setImpulse] = useState(false);
  const [received, setReceived] = useState(false);

  const c = collectionId ? lib.byId[collectionId] : undefined;
  const n = /^\d{1,3}$/.test(numberText) ? Number(numberText) : 0;
  const price = priceText.trim() ? parseMoney(priceText) : undefined;
  const badPrice = !!priceText.trim() && price === undefined;
  const date = parseDate(dateText);
  const beyond = !!c && n > c.totalVolumes;
  const valid = !!c && n > 0 && !beyond;
  const warnings = valid ? purchaseWarnings(lib, c, n, price ?? 0, date ?? today()) : [];
  const blocked = warnings.some((w) => w.block);
  const volume = valid ? getVolume(lib, c.id, n) : undefined;
  const unit = c ? collectionCost(lib, c).unit : undefined;

  const save = () => {
    if (!valid || !date || badPrice) return;
    const result = buyVolume(c.id, n, { price, date, place: place.trim(), impulse, received });
    if (result === "duplicada") return;
    onClose();
    announce(c.title, result, `Compra registrada: ${c.title} ${n}.`);
  };

  return (
    <Sheet
      visible
      onClose={onClose}
      title="Registrar compra"
      footer={
        <Button
          title={warnings.length && !blocked ? "Registrar mesmo assim" : "Registrar compra"}
          kind="primary"
          disabled={!valid || blocked || !date || badPrice}
          onPress={save}
        />
      }
    >
      {c ? (
        <View style={{ flexDirection: "row", gap: space.lg }}>
          <Cover {...volumeArt(lib, c, n)} title={c.title} number={valid ? n : undefined} width={84} />
          <View style={{ flex: 1, gap: space.xs }}>
            <Txt bold>{c.title}</Txt>
            <Txt small soft>{statusLabel[c.status]}</Txt>
            {volume ? <Txt small soft>Este volume: {volumeStatusLabel[volumeStatus(volume)].toLowerCase()}</Txt> : null}
            <Button
              title="Trocar coleção"
              kind="plain"
              style={{ alignSelf: "flex-start", marginLeft: -space.sm }}
              onPress={() => {
                setCollectionId(undefined);
                setNumberText("");
              }}
            />
          </View>
        </View>
      ) : (
        <View style={{ gap: space.sm }}>
          <Txt soft>De qual coleção?</Txt>
          <Wrap>
            {lib.collections.map((x) => (
              <Chip key={x.id} label={x.title} onPress={() => setCollectionId(x.id)} />
            ))}
          </Wrap>
          <Button
            title="Nova coleção"
            icon="add"
            style={{ alignSelf: "flex-start" }}
            onPress={() => {
              onClose();
              router.push("/add");
            }}
          />
        </View>
      )}

      {c ? (
        <>
          <View style={{ gap: space.sm }}>
            <Field label="Volume" value={numberText} onChangeText={setNumberText} keyboardType="number-pad" maxLength={3} />
            <Wrap>
              {progress(lib, c)
                .missing.slice(0, 12)
                .map((m) => (
                  <Chip key={m} label={String(m)} selected={m === n} onPress={() => setNumberText(String(m))} />
                ))}
            </Wrap>
          </View>
          {beyond ? (
            <View style={{ gap: space.sm }}>
              <Notice text={`${c.title} está cadastrada com ${c.totalVolumes} volume(s).`} />
              <Button title={`Aumentar o total para ${n}`} onPress={() => saveCollection({ ...c, totalVolumes: n })} />
            </View>
          ) : null}
          {warnings.map((w) => (
            <Notice key={w.text} text={w.text} strong={w.block} />
          ))}
          {blocked ? null : (
            <>
              <FieldRow>
                <Field
                  label="Preço pago (R$)"
                  value={priceText}
                  onChangeText={setPriceText}
                  keyboardType="decimal-pad"
                  placeholder={unit ? `costuma ser ${(unit / 100).toFixed(2).replace(".", ",")}` : "0,00"}
                  error={badPrice ? "Use um valor como 39,90" : undefined}
                />
                <Field
                  label="Data"
                  value={dateText}
                  onChangeText={setDateText}
                  keyboardType="numbers-and-punctuation"
                  error={date ? undefined : "Use dia/mês/ano"}
                />
              </FieldRow>
              <Field label="Onde comprou" value={place} onChangeText={setPlace} placeholder="Banca, livraria, site…" />
              <View>
                <Toggle label="Já está comigo" hint="Deixe desligado se ainda vai chegar" value={received} onChange={setReceived} />
                <Toggle label="Foi por impulso" value={impulse} onChange={setImpulse} />
              </View>
            </>
          )}
        </>
      ) : null}
    </Sheet>
  );
}
