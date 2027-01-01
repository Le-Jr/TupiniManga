import React, { useState } from "react";
import { View } from "react-native";
import { Button, Field, Notice, Txt, Wrap, toast } from "../components/ui";
import { syncNow, useStore } from "../data/store";
import { changePassword, cloudConfigured, sendRecovery, signIn, signInWithGoogle, signOut, signUp } from "../data/supabase";
import { space } from "../theme/theme";

function useTask() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [info, setInfo] = useState<string>();
  const run = async (fn: () => Promise<string | void>) => {
    setBusy(true);
    setError(undefined);
    setInfo(undefined);
    try {
      setInfo((await fn()) ?? undefined);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Algo deu errado.");
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, info, run };
}

export function LoginForm() {
  const { busy, error, info, run } = useTask();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const syncError = useStore((s) => s.syncError);
  // Said on press: a disabled button would not explain what is missing.
  const checkEmail = () => {
    if (!/\S+@\S+\.\S+/.test(email)) throw new Error("Escreva o seu e-mail completo no campo abaixo.");
  };
  const checkFields = () => {
    checkEmail();
    if (password.length < 6) throw new Error("A senha precisa de pelo menos 6 caracteres.");
  };
  return (
    <View style={{ gap: space.md }}>
      {error || syncError ? <Notice strong text={(error ?? syncError)!} /> : null}
      {info ? <Notice icon="mail-outline" text={info} /> : null}
      <Field label="E-mail" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" />
      <Field
        label="Senha"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="password"
        hint="Pelo menos 6 caracteres"
      />
      <Wrap>
        <Button
          title="Entrar"
          kind="primary"
          disabled={busy}
          onPress={() =>
            void run(async () => {
              checkFields();
              await signIn(email, password);
            })
          }
        />
        <Button
          title="Criar conta"
          disabled={busy}
          onPress={() =>
            void run(async () => {
              checkFields();
              if (!(await signUp(email, password)))
                return "Enviamos um link para o seu e-mail. Abra-o neste aparelho para confirmar a conta.";
            })
          }
        />
        <Button title="Entrar com Google" icon="logo-google" disabled={busy} onPress={() => void run(signInWithGoogle)} />
      </Wrap>
      <Button
        title="Esqueci a senha"
        kind="plain"
        style={{ alignSelf: "flex-start", marginLeft: -space.sm }}
        disabled={busy}
        onPress={() =>
          void run(async () => {
            checkEmail();
            await sendRecovery(email);
            return "Se houver conta com este e-mail, o link chega em instantes. Abra-o neste aparelho e defina a nova senha em Ajustes.";
          })
        }
      />
    </View>
  );
}

export function AccountPanel() {
  const account = useStore((s) => s.account);
  const sync = useStore((s) => s.sync);
  const syncError = useStore((s) => s.syncError);
  const lastSyncAt = useStore((s) => s.lastSyncAt);
  const waiting = useStore((s) => s.meta.dirty.length + s.meta.pendingCovers.length);
  const { busy, error, run } = useTask();
  const [password, setPassword] = useState<string>();

  if (!cloudConfigured)
    return (
      <Txt soft>
        A biblioteca está salva só neste aparelho. Para ter conta e sincronização, configure o Supabase
        conforme o README. O que você cadastrar agora sobe quando a conta for ligada.
      </Txt>
    );
  if (!account)
    return (
      <>
        <Txt soft>Entre para guardar a biblioteca na nuvem e usá-la em outros aparelhos.</Txt>
        <LoginForm />
      </>
    );
  const time = lastSyncAt && new Date(lastSyncAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return (
    <View style={{ gap: space.md }}>
      <View>
        <Txt bold>{account.email}</Txt>
        <Txt small soft>
          {sync === "syncing" ? "Sincronizando…" : time ? `Sincronizado às ${time}` : "Ainda não sincronizado"}
          {waiting && sync !== "syncing" ? ` · ${waiting} mudança(s) na fila` : ""}
        </Txt>
      </View>
      {sync === "offline" && syncError ? (
        <Notice text={`${syncError} As mudanças ficam guardadas aqui e sobem sozinhas.`} />
      ) : null}
      {error ? <Notice strong text={error} /> : null}
      {password === undefined ? null : (
        <>
          <Field label="Nova senha" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" hint="Pelo menos 6 caracteres" />
          <Button
            title="Salvar senha"
            kind="primary"
            disabled={busy || password.length < 6}
            onPress={() =>
              void run(async () => {
                await changePassword(password);
                setPassword(undefined);
                toast("Senha alterada.");
              })
            }
          />
        </>
      )}
      <Wrap>
        <Button title="Sincronizar agora" icon="sync" onPress={() => void syncNow(true)} />
        {password === undefined ? <Button title="Trocar senha" onPress={() => setPassword("")} /> : null}
        <Button title="Sair" kind="plain" disabled={busy} onPress={() => void run(signOut)} />
      </Wrap>
    </View>
  );
}
