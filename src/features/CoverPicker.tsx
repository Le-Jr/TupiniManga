import React, { useState } from "react";
import { Platform, Pressable } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { Cover } from "../components/books";
import { Button, Field, Notice, Sheet, Txt, Wrap } from "../components/ui";
import { coverFromPhoto } from "../data/actions";
import { cleanIsbn, lookupIsbn, searchCovers, type CoverHit } from "../services/catalog";
import { space } from "../theme/theme";

/** Photo, ISBN, title search or link. Mount it only while open. */
export function CoverPicker({
  initialQuery,
  initialIsbn,
  hasCover,
  onPick,
  onClose,
}: {
  initialQuery: string;
  initialIsbn?: string;
  hasCover: boolean;
  /** `isbn` comes along when the cover was found through it. */
  onPick: (cover: string | undefined, isbn?: string) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState(initialIsbn || initialQuery);
  const [hits, setHits] = useState<(CoverHit & { isbn?: string })[]>();
  const [info, setInfo] = useState<string>();
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setInfo(undefined);
    try {
      await fn();
    } catch (e) {
      setInfo(e instanceof Error ? e.message : "Não deu certo. Tente de novo.");
    } finally {
      setBusy(false);
    }
  };

  const photo = (camera: boolean) =>
    run(async () => {
      if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted)
        throw new Error("Libere a câmera para o app nas configurações do aparelho.");
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 1 };
      const res = camera
        ? await ImagePicker.launchCameraAsync({ ...options, allowsEditing: true })
        : await ImagePicker.launchImageLibraryAsync(options);
      const asset = res.canceled ? undefined : res.assets[0];
      if (asset) onPick(await coverFromPhoto(asset.uri));
    });

  const find = () =>
    run(async () => {
      const q = text.trim();
      if (!q) return;
      if (/^https?:\/\//i.test(q)) {
        onPick(q.replace(/^http:/i, "https:"));
        return;
      }
      setHits(undefined);
      const isbn = cleanIsbn(q);
      if (!isbn) {
        const found = await searchCovers(q);
        setHits(found);
        if (!found.length) setInfo("Nenhuma capa encontrada. Tente o título original ou envie uma foto.");
        return;
      }
      const book = await lookupIsbn(isbn);
      if (!book) setInfo("ISBN não encontrado.");
      else if (book.cover) setHits([{ url: book.cover, title: book.title, isbn }]);
      else setInfo(`Achei “${book.title}”, mas sem imagem de capa. Envie uma foto ou busque pelo título.`);
    });

  return (
    <Sheet visible onClose={onClose} title="Escolher capa">
      <Wrap>
        {Platform.OS === "web" ? null : (
          <Button title="Tirar foto" icon="camera-outline" disabled={busy} onPress={() => void photo(true)} />
        )}
        <Button title="Enviar imagem" icon="image-outline" disabled={busy} onPress={() => void photo(false)} />
        {hasCover ? <Button title="Remover a minha capa" kind="plain" onPress={() => onPick(undefined)} /> : null}
      </Wrap>
      <Field
        label="Título, ISBN ou link da imagem"
        value={text}
        onChangeText={setText}
        onSubmitEditing={() => void find()}
        returnKeyType="search"
        autoCapitalize="none"
        autoCorrect={false}
      />
      <Button title={busy ? "Buscando…" : "Buscar"} icon="search" kind="primary" disabled={busy} onPress={() => void find()} />
      {info ? <Notice text={info} /> : null}
      {hits?.length ? (
        <>
          <Txt small soft>Resultados do Open Library e da BrasilAPI. A edição pode ser estrangeira.</Txt>
          <Wrap style={{ gap: space.md }}>
            {hits.map((h) => (
              <Pressable
                key={h.url}
                accessibilityRole="button"
                accessibilityLabel={`Usar capa: ${h.title}`}
                onPress={() => onPick(h.url, h.isbn)}
                style={{ width: 92, gap: space.xs }}
              >
                <Cover cover={h.url} title={h.title} width={92} />
                <Txt small soft numberOfLines={2}>{h.title}</Txt>
              </Pressable>
            ))}
          </Wrap>
        </>
      ) : null}
    </Sheet>
  );
}
