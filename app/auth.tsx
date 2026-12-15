// Return address for Google, e-mail confirmation and password recovery.
import React, { useEffect, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Button, Notice, Screen, Txt } from "../src/components/ui";
import { finishAuth } from "../src/data/supabase";

export default function AuthReturn() {
  const { code, error_description: denied } = useLocalSearchParams<{ code?: string; error_description?: string }>();
  const router = useRouter();
  const [error, setError] = useState<string>();
  useEffect(() => {
    if (!code) return;
    finishAuth(code).then(
      () => router.replace("/settings"),
      (e: Error) => setError(e.message),
    );
  }, [code, router]);
  const problem = error ?? denied ?? (code ? undefined : "O link está incompleto.");
  return (
    <Screen title="Entrar">
      {problem ? (
        <>
          <Notice
            strong
            text={`Não deu para concluir o login. ${problem} O link vale uma vez só, e no mesmo aparelho em que foi pedido.`}
          />
          <Button title="Ir para Ajustes" onPress={() => router.replace("/settings")} />
        </>
      ) : (
        <Txt soft>Concluindo o login…</Txt>
      )}
    </Screen>
  );
}
