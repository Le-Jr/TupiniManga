// Supabase adapter: account, records, cover photos and realtime.
// Table, bucket and access rules are in supabase/schema.sql.
import { Platform } from "react-native";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import type { Rec } from "../domain/model";
import { storage } from "../services/storage";
import type { PullResult, Remote } from "./sync";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "";
export const cloudConfigured = url.length > 0 && key.length > 0;

let client: SupabaseClient | undefined;
function db(): SupabaseClient {
  if (!cloudConfigured) throw new Error("Sincronização não configurada neste app.");
  client ??= createClient(url, key, {
    auth: {
      storage,
      persistSession: true,
      autoRefreshToken: true,
      // The /auth route handles the return link on every platform.
      detectSessionInUrl: false,
      flowType: "pkce",
    },
  });
  return client;
}

function explain(message: string): string {
  if (/invalid login/i.test(message)) return "E-mail ou senha incorretos.";
  if (/not confirmed/i.test(message)) return "Confirme o e-mail pelo link que enviamos e entre de novo.";
  if (/already registered/i.test(message)) return "Este e-mail já tem conta. Use “Entrar”.";
  if (/password should/i.test(message)) return "A senha precisa de pelo menos 6 caracteres.";
  if (/invalid format|validate email|email.*invalid/i.test(message)) return "Confira o e-mail.";
  if (/rate limit|security purposes/i.test(message)) return "Muitas tentativas. Espere um minuto e tente de novo.";
  if (/provider is not enabled/i.test(message)) return "O login com Google ainda não foi ativado no Supabase.";
  if (/fetch|network/i.test(message)) return "Sem conexão com o servidor.";
  return message;
}
function check(error: { message: string } | null): void {
  if (error) throw new Error(explain(error.message));
}

// ---------- account ----------

export interface Account {
  id: string;
  email: string;
}
const toAccount = (u: User): Account => ({ id: u.id, email: u.email ?? "" });

export function onAccount(cb: (account: Account | undefined) => void): void {
  db().auth.onAuthStateChange((event, session) => {
    // Supabase calls made inside this callback would deadlock its lock.
    if (event !== "TOKEN_REFRESHED") setTimeout(() => cb(session ? toAccount(session.user) : undefined), 0);
  });
}

const returnUrl = () => Linking.createURL("/auth");

export async function signIn(email: string, password: string): Promise<void> {
  check((await db().auth.signInWithPassword({ email: email.trim(), password })).error);
}

/** True when signed in right away; false when the e-mail must be confirmed. */
export async function signUp(email: string, password: string): Promise<boolean> {
  const { data, error } = await db().auth.signUp({
    email: email.trim(),
    password,
    options: { emailRedirectTo: returnUrl() },
  });
  check(error);
  return !!data.session;
}

export async function sendRecovery(email: string): Promise<void> {
  check((await db().auth.resetPasswordForEmail(email.trim(), { redirectTo: returnUrl() })).error);
}

export async function changePassword(password: string): Promise<void> {
  check((await db().auth.updateUser({ password })).error);
}

const exchanges = new Map<string, Promise<void>>();
/** A code is valid once, but Android may hand it to us twice. */
export function finishAuth(code: string): Promise<void> {
  let p = exchanges.get(code);
  if (!p) {
    p = db().auth.exchangeCodeForSession(code).then(({ error }) => check(error));
    exchanges.set(code, p);
  }
  return p;
}

export async function signInWithGoogle(): Promise<void> {
  const native = Platform.OS !== "web";
  const redirectTo = returnUrl();
  const { data, error } = await db().auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo, skipBrowserRedirect: native },
  });
  check(error);
  if (!native || !data.url) return;
  const res = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (res.type !== "success") return;
  const params = Linking.parse(res.url).queryParams;
  if (typeof params?.code === "string") await finishAuth(params.code);
  else throw new Error("O Google não concluiu o login.");
}

export async function signOut(): Promise<void> {
  // "local" also works offline.
  check((await db().auth.signOut({ scope: "local" })).error);
}

// ---------- records ----------

const PAGE = 1000;
export function remoteFor(userId: string): Remote {
  return {
    async push(rows: Rec[]) {
      for (let i = 0; i < rows.length; i += PAGE) {
        const { error } = await db()
          .from("records")
          .upsert(
            rows.slice(i, i + PAGE).map((r) => ({
              user_id: userId,
              id: r.id,
              kind: r.kind,
              data: r,
              updated_at: r.updatedAt,
              deleted: !!r.deleted,
            })),
          );
        check(error);
      }
    },
    async pull(sinceSeq: number): Promise<PullResult> {
      const rows: Rec[] = [];
      let seq = sinceSeq;
      for (;;) {
        const { data, error } = await db()
          .from("records")
          .select("data, seq")
          .eq("user_id", userId)
          .gt("seq", seq)
          .order("seq", { ascending: true })
          .limit(PAGE);
        check(error);
        const page = (data ?? []) as { data: Rec; seq: number }[];
        for (const row of page) {
          rows.push(row.data);
          seq = Math.max(seq, Number(row.seq));
        }
        if (page.length < PAGE) return { rows, seq };
      }
    },
  };
}

export function subscribeRemote(userId: string, onChange: () => void): () => void {
  const channel = db()
    .channel(`records:${userId}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "records", filter: `user_id=eq.${userId}` },
      onChange,
    )
    .subscribe();
  return () => void db().removeChannel(channel);
}

// ---------- cover photos ----------

const coverPath = (userId: string, id: string) => `${userId}/${id}.jpg`;

export async function uploadCover(userId: string, id: string, bytes: Uint8Array): Promise<void> {
  const { error } = await db()
    .storage.from("covers")
    .upload(coverPath(userId, id), bytes as Uint8Array<ArrayBuffer>, { contentType: "image/jpeg", upsert: true });
  check(error);
}

export async function downloadCover(userId: string, id: string): Promise<Uint8Array | undefined> {
  // A signed URL avoids Blob, which React Native only half supports.
  const { data } = await db().storage.from("covers").createSignedUrl(coverPath(userId, id), 120);
  if (!data) return undefined;
  const res = await fetch(data.signedUrl);
  return res.ok ? new Uint8Array(await res.arrayBuffer()) : undefined;
}
