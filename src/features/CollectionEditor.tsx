import React, { useState, useSyncExternalStore } from "react";
import { View } from "react-native";
import { Button, Choice, Field, FieldRow, Notice, Sheet, Toggle } from "../components/ui";
import { newCollection, saveCollection } from "../data/actions";
import { useLibrary } from "../data/store";
import { MAX_VOLUMES } from "../domain/backup";
import { priorityLabel, statusLabel, typeLabel, type Collection } from "../domain/model";
import { moneyInput, parseMoney } from "../domain/money";
import { openCollections, priorityNote } from "../domain/rules";

interface Request {
  start: Collection;
  isNew: boolean;
  onSaved?: (id: string) => void;
}
let request: Request | undefined;
const listeners = new Set<() => void>();
function set(r: Request | undefined) {
  request = r;
  listeners.forEach((l) => l());
}
export function openCollectionEditor(c?: Collection, onSaved?: (id: string) => void) {
  set({ start: c ?? newCollection(), isNew: !c, onSaved });
}

export function CollectionEditorHost() {
  const r = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => request,
    () => request,
  );
  return r ? <Editor key={r.start.id} request={r} /> : null;
}

function Editor({ request: r }: { request: Request }) {
  const lib = useLibrary();
  const [d, setD] = useState(r.start);
  const [total, setTotal] = useState(String(r.start.totalVolumes));
  const [price, setPrice] = useState(moneyInput(r.start.estPrice));
  const [error, setError] = useState<string>();
  const edit = (patch: Partial<Collection>) => {
    setError(undefined);
    setD({ ...d, ...patch });
  };
  const totalVolumes = /^\d{1,3}$/.test(total) ? Number(total) : 0;
  const estPrice = price.trim() ? parseMoney(price) : undefined;
  const badPrice = !!price.trim() && estPrice === undefined;

  const open = openCollections(lib).filter((c) => c.id !== d.id);
  const tooMany =
    lib.prefs.alerts.abertas && d.status === "ativa" && !d.short && open.length >= lib.prefs.maxOpen
      ? `Você já tem ${open.length} séries abertas: ${open.map((c) => c.title).join(", ")}. Que tal deixar esta na fila (“Futura”)?`
      : undefined;
  const note = priorityNote(lib, d);

  const save = () => {
    if (totalVolumes < 1) return setError(`O total de volumes vai de 1 a ${MAX_VOLUMES}.`);
    if (badPrice) return setError("Confira o preço médio.");
    const why = saveCollection({ ...d, totalVolumes, estPrice });
    if (why) return setError(why);
    set(undefined);
    r.onSaved?.(d.id);
  };

  return (
    <Sheet
      visible
      onClose={() => set(undefined)}
      title={r.isNew ? "Nova coleção" : "Editar coleção"}
      footer={<Button title={r.isNew ? "Criar coleção" : "Salvar"} kind="primary" onPress={save} />}
    >
      {error ? <Notice strong text={error} /> : null}
      <Field label="Nome" value={d.title} onChangeText={(title) => edit({ title })} autoFocus={r.isNew} />
      <Choice label="Tipo" options={typeLabel} value={d.type} onChange={(type) => edit({ type })} />
      <FieldRow>
        <Field label="Autor" value={d.author} onChangeText={(author) => edit({ author })} />
        <Field label="Editora" value={d.publisher} onChangeText={(publisher) => edit({ publisher })} />
      </FieldRow>
      <FieldRow>
        <Field
          label={d.ongoing ? "Volumes lançados até agora" : "Total de volumes"}
          value={total}
          onChangeText={(t) => {
            setError(undefined);
            setTotal(t);
          }}
          keyboardType="number-pad"
          maxLength={3}
        />
        <Field
          label="Preço médio esperado (R$)"
          value={price}
          onChangeText={setPrice}
          keyboardType="decimal-pad"
          placeholder="opcional"
          error={badPrice ? "Use um valor como 39,90" : undefined}
        />
      </FieldRow>
      <View>
        <Toggle label="Ainda em publicação" value={d.ongoing} onChange={(ongoing) => edit({ ongoing })} />
        <Toggle
          label="Obra curta ou fechada"
          hint="Não conta no limite de séries abertas"
          value={d.short}
          onChange={(short) => edit({ short })}
        />
      </View>
      <Choice label="Status" options={statusLabel} value={d.status} onChange={(status) => edit({ status })} />
      <Choice label="Prioridade" options={priorityLabel} value={d.priority} onChange={(priority) => edit({ priority })} />
      {note ? <Notice text={note} /> : null}
      {tooMany ? <Notice text={tooMany} /> : null}
      <Field label="Observações" value={d.notes} onChangeText={(notes) => edit({ notes })} multiline />
    </Sheet>
  );
}
