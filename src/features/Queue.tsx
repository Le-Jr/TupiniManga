import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { Cover } from "../components/books";
import { Button, Confirm, IconButton, Section, Txt, toast } from "../components/ui";
import { moveUpQueue, queueOf, startCollection } from "../data/actions";
import { collectionCover, type Collection, type Library } from "../domain/model";
import { openCollections } from "../domain/rules";
import { fonts, space, useTheme } from "../theme/theme";

export function startText(lib: Library, c: Collection): string {
  const open = openCollections(lib);
  return !c.short && open.length >= lib.prefs.maxOpen
    ? `Você já tem ${open.length} séries abertas (${open.map((o) => o.title).join(", ")}) e o seu limite é ${lib.prefs.maxOpen}. Começar ${c.title} mesmo assim?`
    : `${c.title} sai da fila e passa a ser uma coleção ativa.`;
}

/** Collections to start later, in the order the user wants. */
export function Queue({ lib }: { lib: Library }) {
  const router = useRouter();
  const { c: colors } = useTheme();
  const [starting, setStarting] = useState<Collection>();
  const queue = queueOf(lib);
  return (
    <Section title="Para começar depois" action={<Button title="Adicionar" icon="add" kind="plain" onPress={() => router.push("/add")} />}>
      {queue.length ? null : <Txt soft>A fila está vazia. Guarde aqui as séries que quer começar um dia.</Txt>}
      {queue.map((c, i) => (
        <View key={c.id} style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
          <Txt style={{ width: 24, textAlign: "center", fontFamily: fonts.display, fontSize: 22, lineHeight: 30, color: i ? colors.ink : colors.red }}>
            {i + 1}
          </Txt>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={c.title}
            onPress={() => router.push({ pathname: "/collection/[id]", params: { id: c.id } })}
            style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: space.md }}
          >
            <Cover cover={collectionCover(lib, c)} title={c.title} width={48} />
            <View style={{ flex: 1 }}>
              <Txt bold numberOfLines={1}>{c.title}</Txt>
              <Txt small soft numberOfLines={1}>{c.totalVolumes} {c.totalVolumes === 1 ? "volume" : "volumes"}</Txt>
            </View>
          </Pressable>
          <IconButton icon="arrow-up" label={`Subir ${c.title} na fila`} disabled={i === 0} onPress={() => moveUpQueue(c.id)} />
          <Button title="Começar" style={{ paddingHorizontal: space.lg }} onPress={() => setStarting(c)} />
        </View>
      ))}
      <Confirm
        visible={!!starting}
        title={`Começar ${starting?.title ?? ""}?`}
        body={starting ? startText(lib, starting) : ""}
        action="Começar"
        onClose={() => setStarting(undefined)}
        onConfirm={() => {
          startCollection(starting!);
          toast(`${starting!.title} começou. Boa leitura!`);
        }}
      />
    </Section>
  );
}
