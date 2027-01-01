// One entry of the reading list: its state, month, progress, rating and notes.
import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { BloomInput } from "../components/Bloom";
import { Cover } from "../components/books";
import { Button, Choice, Field, FieldRow, Notice, Sheet, Txt, toast } from "../components/ui";
import { removeReading, saveReading } from "../data/readingActions";
import { MAX_PAGES } from "../domain/backup";
import { formatDate, parseDate, today } from "../domain/dates";
import { getVolume, volumeStatus, volumeStatusLabel, type Library, type Reading } from "../domain/model";
import { byline, readingArt, readingStatusLabel, readingTitle } from "../domain/reading";
import { space } from "../theme/theme";
import { MonthPicker } from "./MonthPicker";

/** 2027-01 -> 01/2027; whole dates as usual. */
const finishedText = (f: string) => (f.length === 7 ? `${f.slice(5)}/${f.slice(0, 4)}` : formatDate(f));
function parseFinished(text: string): string | undefined {
  const m = /^(\d{1,2})\/(\d{4})$/.exec(text.trim());
  if (!m) return parseDate(text);
  const month = Number(m[1]);
  return month >= 1 && month <= 12 ? `${m[2]}-${String(month).padStart(2, "0")}` : undefined;
}
const pageCount = (text: string) => (text.trim() ? (/^\d{1,4}$/.test(text.trim()) ? Number(text) : NaN) : undefined);

export function ReadingSheet({ lib, reading, onClose }: { lib: Library; reading: Reading; onClose: () => void }) {
  const router = useRouter();
  const [d, setD] = useState(reading);
  const [finished, setFinished] = useState(finishedText(reading.finished ?? today()));
  const [page, setPage] = useState(reading.page ? String(reading.page) : "");
  const [pages, setPages] = useState(reading.pages ? String(reading.pages) : "");
  const [sure, setSure] = useState(false);
  const edit = (patch: Partial<Reading>) => setD({ ...d, ...patch });

  const title = readingTitle(lib, reading);
  const c = reading.collectionId ? lib.byId[reading.collectionId] : undefined;
  const volume = c && reading.number && reading.number <= c.totalVolumes ? getVolume(lib, c.id, reading.number) : undefined;
  const date = parseFinished(finished);
  const late = !!date && date > today();
  const badDate = d.status === "lida" && (!date || late);
  const at = pageCount(page);
  const total = pageCount(pages);
  const badPages = Number.isNaN(at) || Number.isNaN(total) || total === 0 || (!!at && !!total && at > total);
  // Losing a rating, notes or a date needs a second tap.
  const precious = reading.status === "lida" || !!reading.notes || !!reading.rating;

  const save = () => {
    saveReading({
      ...d,
      notes: d.notes.trim(),
      finished: d.status === "lida" ? date : undefined,
      page: at,
      pages: total,
    });
    onClose();
  };

  return (
    <Sheet
      visible
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button
            title={sure ? "Tirar mesmo assim" : "Tirar da lista"}
            kind="danger"
            onPress={() => {
              if (precious && !sure) return setSure(true);
              removeReading(reading);
              toast(`${title} saiu da lista.`);
              onClose();
            }}
          />
          <Button title="Salvar" kind="primary" disabled={badDate || badPages} onPress={save} />
        </>
      }
    >
      {sure ? <Notice strong text="A data, a nota e as anotações desta leitura serão apagadas. O volume na biblioteca não muda." /> : null}
      <View style={{ flexDirection: "row", gap: space.lg }}>
        <Cover {...readingArt(lib, reading)} title={title} width={84} />
        <View style={{ flex: 1, gap: space.xs }}>
          <Txt>{byline(c ?? reading)}</Txt>
          {volume ? <Txt small soft>Na biblioteca: {volumeStatusLabel[volumeStatus(volume)].toLowerCase()}</Txt> : null}
          {reading.reread ? <Txt small soft>Releitura</Txt> : null}
          {volume ? (
            <Button
              title="Abrir volume"
              kind="plain"
              style={{ alignSelf: "flex-start", marginLeft: -space.sm }}
              onPress={() => {
                onClose();
                router.push({ pathname: "/volume/[collection]/[number]", params: { collection: c!.id, number: String(volume.number) } });
              }}
            />
          ) : null}
        </View>
      </View>

      <Choice label="Situação" options={readingStatusLabel} value={d.status} onChange={(status) => edit({ status })} />

      {d.status === "lida" ? (
        <>
          <Field
            label="Terminei em"
            value={finished}
            onChangeText={setFinished}
            keyboardType="numbers-and-punctuation"
            hint="Dia/mês/ano, ou só mês/ano"
            error={late ? "Essa data ainda não chegou" : date ? undefined : "Use dia/mês/ano ou mês/ano"}
          />
          <View style={{ gap: 6 }}>
            <Txt small soft>Nota</Txt>
            <BloomInput value={d.rating} onChange={(rating) => edit({ rating })} />
          </View>
        </>
      ) : null}
      {d.status === "lendo" && d.type === "livro" ? (
        <FieldRow>
          <Field label="Página em que parei" value={page} onChangeText={setPage} keyboardType="number-pad" maxLength={4} />
          <Field
            label="Total de páginas"
            value={pages}
            onChangeText={setPages}
            keyboardType="number-pad"
            maxLength={String(MAX_PAGES).length}
            error={badPages ? "Confira os números das páginas" : undefined}
          />
        </FieldRow>
      ) : null}
      {d.status === "programada" || d.status === "abandonada" ? (
        <MonthPicker label="Programada para" value={d.when} onChange={(when) => edit({ when })} />
      ) : null}
      <Field label="Anotações" value={d.notes} onChangeText={(notes) => edit({ notes })} multiline />
    </Sheet>
  );
}
