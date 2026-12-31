// The page every web route is served in.
import React from "react";
import { ScrollViewStyleReset } from "expo-router/html";

export default function Html({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <meta name="theme-color" content="#141216" />
        <meta name="description" content="Sua coleção de mangás, HQs e livros: o que você tem, o que falta e quanto gastou." />
        <title>TupiniManga</title>
        <ScrollViewStyleReset />
        {/* Same ink as the opening, so there is no white flash before it. */}
        <style dangerouslySetInnerHTML={{ __html: "body{background-color:#141216}" }} />
      </head>
      <body>
        <noscript>Ative o JavaScript para usar o TupiniManga.</noscript>
        {children}
      </body>
    </html>
  );
}
