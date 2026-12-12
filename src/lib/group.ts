import { supabase } from "@/integrations/supabase/client";
import { readCache, writeCache } from "@/lib/cache";

export type Role = "owner" | "editor" | "viewer";

export interface Group {
  id: string;
  name: string;
  role: Role;
  /** only owners and editors see the room code */
  code: string | null;
  invite_token: string;
}

/** What the person did wrong or what went wrong, as a sentence for the screen. */
export function groupError(error: unknown): string {
  const text = String((error as { message?: unknown })?.message ?? error ?? "");
  if (text.includes("unknown_code")) return "Sellist koodi ei leitud. Kontrolli, kas kood on õige.";
  if (text.includes("unknown_invite")) return "See kutse ei kehti enam. Küsi uut linki.";
  if (text.includes("not_a_member")) return "Sa ei kuulu sellesse gruppi.";
  if (text.includes("owner_cannot_leave")) return "Looja ei saa oma gruppi maha jätta.";
  if (text.includes("account_required")) return "Uue grupi loomiseks on vaja e-posti kontot.";
  if (text.includes("bad_name")) return "Nimi peab olema 1 kuni 60 märki.";
  if (text.includes("owner_only")) return "Seda saab teha ainult grupi looja.";
  if (/anonymous/i.test(text) && /disabled|not enabled/i.test(text)) return "Külalise sisselogimine pole Supabases sisse lülitatud.";
  if (/already registered|already been registered/i.test(text)) return "Selle e-postiga konto on olemas. Logi sisse.";
  if (/invalid login/i.test(text)) return "E-post või parool ei klapi.";
  if (/password/i.test(text) && /least|short|weak/i.test(text)) return "Parool on liiga lühike (vähemalt 6 märki).";
  if (/rate limit|too many/i.test(text)) return "Liiga palju katseid. Proovi mõne minuti pärast uuesti.";
  if (/signups? not allowed|signup.*disabled/i.test(text)) return "Registreerimine pole Supabases sisse lülitatud.";
  if (/fetch|network/i.test(text)) return "Ühendus puudub. Proovi uuesti.";
  return "Midagi läks valesti. Proovi uuesti.";
}

export async function fetchMyGroup(): Promise<Group | null> {
  const { data, error } = await supabase.rpc("my_group");
  if (error) throw error;
  const group = (data as unknown as Group | null) ?? null;
  writeCache("group", group);
  return group;
}

export interface GroupSummary {
  id: string;
  name: string;
  role: Role;
}

export async function fetchMyGroups(): Promise<GroupSummary[]> {
  const { data, error } = await supabase.rpc("my_groups" as never);
  if (error) throw error;
  return (data as unknown as GroupSummary[]) ?? [];
}

export const cachedGroup = () => readCache<Group>("group");

const call = async (fn: "create_group" | "switch_group" | "leave_group" | "join_with_code" | "join_with_invite" | "rename_group" | "reset_group_codes", args?: Record<string, string>) => {
  const { data, error } = await supabase.rpc(fn as never, args as never);
  if (error) throw error;
  const group = data as unknown as Group;
  writeCache("group", group);
  return group;
};

export const createGroup = (name: string) => call("create_group", { group_name: name });
export const joinWithCode = (code: string) => call("join_with_code", { room_code: code });
export const joinWithInvite = (token: string) => call("join_with_invite", { token });
export const switchGroup = (id: string) => call("switch_group", { target: id });
export const leaveGroup = (id: string) => call("leave_group", { target: id });
export const renameGroup = (name: string) => call("rename_group", { new_name: name });
export const resetGroupCodes = () => call("reset_group_codes");

/** Gives a visitor a session without an email; it is what the room code and invite link use. */
export async function ensureSession() {
  const { data } = await supabase.auth.getSession();
  if (data.session) return;
  const { error } = await supabase.auth.signInAnonymously();
  if (error) throw error;
}

export const isAnonymousUser = async () => {
  const { data } = await supabase.auth.getUser();
  return !!data.user?.is_anonymous;
};

/** Links into the app. Query strings survive a static host, unlike paths. */
const appUrl = (query: string) => `${window.location.origin}${import.meta.env.BASE_URL}${query}`;
export const inviteUrl = (token: string) => appUrl(`?kutse=${token}`);
export const codeUrl = (code: string) => appUrl(`?kood=${code}`);
export const createUrl = () => appUrl("?loo=1");

/** Reads what the link asked for, then removes it from the address bar. */
export function readEntryParams() {
  const params = new URLSearchParams(window.location.search);
  const entry = {
    create: params.has("loo"),
    code: params.get("kood"),
    invite: params.get("kutse"),
    pin: params.has("pin"),
  };
  return entry;
}

export function clearEntryParams() {
  const url = new URL(window.location.href);
  for (const key of ["loo", "kood", "kutse"]) url.searchParams.delete(key);
  window.history.replaceState(null, "", url.pathname + url.search + url.hash);
}
