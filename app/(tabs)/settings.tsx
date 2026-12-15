import React, { useState } from "react";
import { View } from "react-native";
import { Button, Choice, Confirm, IconButton, Notice, Screen, Section, Toggle, Txt, Wrap, toast } from "../../src/components/ui";
import { chooseBackup, exportBackup, restoreBackup, savePrefs, startWithSeed } from "../../src/data/actions";
import { eraseDevice, useLibrary, useStore } from "../../src/data/store";
import type { Backup } from "../../src/domain/backup";
import type { AlertKind } from "../../src/domain/model";
import { AccountPanel } from "../../src/features/Account";

const alertText: Record<AlertKind, string> = {
  duplicada: "Presente a caminho",
  naoLido: "Volumes da coleção ainda não lidos",
  pausada: "Coleção pausada",
  abertas: "Muitas séries abertas",
  orcamento: "Orçamento do mês",
};

export default function Settings() {
  const { prefs } = useLibrary();
  const account = useStore((s) => s.account);
  const waiting = useStore((s) => s.meta.dirty.length + s.meta.pendingCovers.length);
  const [backup, setBackup] = useState<Backup>();
  const [erasing, setErasing] = useState(false);
  const [error, setError] = useState<string>();
  const run = (fn: () => Promise<unknown>) => {
    setError(undefined);
    fn().catch((e: unknown) => setError(e instanceof Error ? e.message : "Algo deu errado."));
  };
  const count = (kind: string) => backup?.records.filter((r) => r.kind === kind).length ?? 0;

  return (
    <Screen title="Ajustes" kanji={["設"]}>
      <Section title="Conta e sincronização">
        <AccountPanel />
      </Section>

      <Section title="Aparência">
        <Choice
          label="Tema"
          options={{ sistema: "Igual ao aparelho", claro: "Claro", escuro: "Escuro" }}
          value={prefs.theme}
          onChange={(theme) => savePrefs({ theme })}
        />
      </Section>

      <Section title="Capas">
        <Toggle
          label="Buscar capas sozinho"
          hint="Envia só título e autor ao AniList, MangaDex e Open Library"
          value={prefs.autoCovers}
          onChange={(autoCovers) => savePrefs({ autoCovers })}
        />
      </Section>

      <Section title="Disciplina">
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <View style={{ flex: 1 }}>
            <Txt>Limite de séries abertas</Txt>
            <Txt small soft>Obras curtas e a fila não contam</Txt>
          </View>
          <IconButton icon="remove" label="Diminuir limite" disabled={prefs.maxOpen <= 1} onPress={() => savePrefs({ maxOpen: prefs.maxOpen - 1 })} />
          <Txt bold>{prefs.maxOpen}</Txt>
          <IconButton icon="add" label="Aumentar limite" disabled={prefs.maxOpen >= 20} onPress={() => savePrefs({ maxOpen: prefs.maxOpen + 1 })} />
        </View>
      </Section>

      <Section title="Avisos">
        <Txt soft>Aparecem dentro do app. O aviso de volume que você já tem fica sempre ligado.</Txt>
        <View>
          {(Object.keys(alertText) as AlertKind[]).map((k) => (
            <Toggle
              key={k}
              label={alertText[k]}
              value={prefs.alerts[k]}
              onChange={(on) => savePrefs({ alerts: { ...prefs.alerts, [k]: on } })}
            />
          ))}
        </View>
      </Section>

      <Section title="Backup">
        <Txt soft>Um arquivo com coleções, volumes, gastos, ajustes e as fotos de capa.</Txt>
        {error ? <Notice strong text={error} /> : null}
        <Wrap>
          <Button title="Exportar" icon="download-outline" onPress={() => run(exportBackup)} />
          <Button title="Importar" icon="push-outline" onPress={() => run(async () => setBackup(await chooseBackup()))} />
        </Wrap>
      </Section>

      <Section title="Biblioteca neste aparelho">
        <Wrap>
          <Button
            title="Adicionar a lista inicial"
            onPress={() => {
              startWithSeed();
              toast("Coleções da lista inicial que faltavam foram adicionadas.");
            }}
          />
          <Button title="Apagar deste aparelho" kind="danger" onPress={() => setErasing(true)} />
        </Wrap>
      </Section>

      <Confirm
        visible={!!backup}
        title="Importar backup"
        body={`O arquivo tem ${count("collection")} coleções e ${count("volume")} volumes. Eles substituem os mesmos itens da biblioteca atual; o que não está no arquivo continua como está.`}
        action="Importar"
        onClose={() => setBackup(undefined)}
        onConfirm={() =>
          run(async () => {
            await restoreBackup(backup!);
            toast("Backup importado.");
          })
        }
      />
      <Confirm
        visible={erasing}
        title="Apagar deste aparelho"
        body={
          account
            ? `A biblioteca sai deste aparelho e continua na sua conta.${waiting ? ` Atenção: ${waiting} mudança(s) ainda não subiram e serão perdidas.` : ""}`
            : "Sem conta conectada, isto apaga a biblioteca de vez. Exporte um backup antes se quiser guardá-la."
        }
        action="Apagar"
        onClose={() => setErasing(false)}
        onConfirm={() => run(eraseDevice)}
      />
    </Screen>
  );
}
