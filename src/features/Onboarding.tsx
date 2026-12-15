import React, { useState } from "react";
import { View } from "react-native";
import { Spines } from "../components/books";
import { Logo } from "../components/Logo";
import { Reveal } from "../components/motion";
import { Button, Notice, Screen, Txt } from "../components/ui";
import { chooseBackup, restoreBackup, startWithSeed } from "../data/actions";
import { setOnboarded } from "../data/store";
import { cloudConfigured } from "../data/supabase";
import { blankVolume } from "../domain/model";
import { space } from "../theme/theme";
import { LoginForm } from "./Account";

const shelf = Array.from({ length: 24 }, (_, i) => ({
  ...blankVolume("x", i + 1),
  purchased: i < 15 || i === 18,
  read: i < 9,
}));

export function Onboarding() {
  const [login, setLogin] = useState(false);
  const [error, setError] = useState<string>();
  return (
    <Screen kanji={["漫", "画"]} hero={null}>
      <View style={{ gap: space.lg, maxWidth: 480 }}>
        <Reveal from="left">
          <Logo width={300} />
        </Reveal>
        <Spines volumes={shelf} height={72} />
        <Txt>
          O que você já tem, o que falta, o que está lendo e quanto gastou com mangás, HQs e livros.
        </Txt>
        {error ? <Notice strong text={error} /> : null}
        <Button title="Começar com a minha lista inicial" kind="primary" onPress={startWithSeed} />
        <Txt small soft>Astro Boy, Absolute Batman, Death Note e as outras oito coleções do projeto.</Txt>
        <Button title="Começar do zero" onPress={setOnboarded} />
        <Button
          title="Restaurar um backup"
          onPress={() => {
            setError(undefined);
            chooseBackup()
              .then((b) => b && restoreBackup(b))
              .catch((e: Error) => setError(e.message));
          }}
        />
        {cloudConfigured ? (
          login ? <LoginForm /> : <Button title="Já tenho conta" onPress={() => setLogin(true)} />
        ) : null}
      </View>
    </Screen>
  );
}
