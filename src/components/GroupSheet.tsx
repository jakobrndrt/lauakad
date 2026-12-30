import { useEffect, useState } from "react";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Check } from "@/lib/icons";
import { supabase } from "@/integrations/supabase/client";
import { useGroup } from "@/contexts/GroupContext";
import { codeUrl, createGroup, fetchMyGroups, groupError, inviteUrl, joinWithCode, renameGroup, resetGroupCodes, switchGroup, type GroupSummary } from "@/lib/group";
import { readPending } from "@/lib/pendingScores";
import { track } from "@/lib/analytics";
import LegalLinks from "@/components/LegalLinks";
import { fieldClass } from "@/components/AuthShell";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const ROLE = { owner: "Looja", editor: "Mängija", viewer: "Vaatleja" } as const;

/** The group at a glance: how a friend joins, who may change what, and how to leave. */
const GroupSheet = ({ open, onOpenChange }: Props) => {
  const { group, isOwner, canEdit, setGroup, switchTo, isAnonymous, signOut } = useGroup();
  const [groups, setGroups] = useState<GroupSummary[]>([]);
  const [adding, setAdding] = useState<"new" | "code" | null>(null);
  const [addValue, setAddValue] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [name, setName] = useState(group.name);
  const [renaming, setRenaming] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [problem, setProblem] = useState("");

  const copy = async (what: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      window.setTimeout(() => setCopied(null), 2000);
    } catch {
      setProblem("Kopeerimine ei õnnestunud.");
    }
  };

  const run = async (action: () => Promise<typeof group>) => {
    setProblem("");
    try {
      setGroup(await action());
    } catch (error) {
      console.error("Group change failed:", error);
      setProblem(groupError(error));
    }
  };

  useEffect(() => {
    if (open) fetchMyGroups().then(setGroups).catch(() => undefined);
  }, [open, group.id]);

  // rounds still waiting to be sent belong to this group, so they go first
  const guard = () => {
    if (readPending().length === 0) return true;
    setProblem("Mõned tulemused ootavad saatmist. Oota, kuni need on kohal, siis vaheta gruppi.");
    return false;
  };

  const change = async (action: () => Promise<typeof group>, event?: "group_created" | "group_joined") => {
    if (!guard()) return;
    setBusy(true);
    setProblem("");
    try {
      const next = await action();
      if (event) track(event);
      onOpenChange(false);
      switchTo(next);
    } catch (error) {
      console.error("Switching group failed:", error);
      setProblem(groupError(error));
      setBusy(false);
    }
  };

  const card = "rounded-[22px] bg-card p-4 shadow-[0_8px_22px_-14px_rgba(60,35,15,0.5)]";
  const label = "text-body-sm font-medium text-muted-foreground";

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="inset-x-0 bottom-0 max-h-[92dvh] rounded-b-none rounded-t-[32px] bg-background" aria-describedby={undefined}>
        <div className="min-h-0 flex-auto space-y-3 overflow-y-auto overscroll-contain px-4 pb-8 pt-6">
          <div className="text-center">
            <DrawerTitle className="font-heading text-title-xl font-bold">{group.name}</DrawerTitle>
            <p className="mt-0.5 text-body-sm text-muted-foreground">
              {ROLE[group.role]}
              {!canEdit && " · saad tulemusi ainult vaadata"}
            </p>
          </div>

          <div className={card}>
            <p className={label}>Sinu grupid</p>
            <ul className="mt-1">
              {groups.map((g) => (
                <li key={g.id}>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => (g.id === group.id ? undefined : void change(() => switchGroup(g.id)))}
                    className="flex min-h-12 w-full items-center gap-3 rounded-2xl px-2 text-left active:bg-muted"
                  >
                    <span className="min-w-0 flex-1 truncate font-heading text-body font-bold">{g.name}</span>
                    <span className="text-caption text-muted-foreground">{ROLE[g.role]}</span>
                    <span className="flex size-5 items-center justify-center">{g.id === group.id && <Check />}</span>
                  </button>
                </li>
              ))}
            </ul>
            {adding ? (
              <form
                className={`mt-2 ${adding === "new" && isAnonymous ? "space-y-2" : "flex gap-2"}`}
                onSubmit={(e) => {
                  e.preventDefault();
                  if (adding === "new")
                    void change(async () => {
                      if (isAnonymous) {
                        // a guest becomes an account with an email; the groups already joined stay
                        const { error } = await supabase.auth.updateUser({ email: email.trim(), password });
                        if (error) throw error;
                      }
                      return createGroup(addValue);
                    }, "group_created");
                  else void change(() => joinWithCode(addValue), "group_joined");
                }}
              >
                {adding === "new" && isAnonymous && (
                  <div className="space-y-2">
                    <p className="text-body-sm text-muted-foreground">Oma grupi loomiseks on vaja e-posti ja parooli. Praegused grupid jäävad alles.</p>
                    <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="E-post" aria-label="E-post" className={fieldClass} />
                    <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Parool (vähemalt 6 märki)" aria-label="Parool" className={fieldClass} />
                  </div>
                )}
                <input
                  autoFocus
                  value={addValue}
                  onChange={(e) => setAddValue(adding === "code" ? e.target.value.toUpperCase() : e.target.value)}
                  maxLength={adding === "code" ? 8 : 60}
                  aria-label={adding === "new" ? "Uue grupi nimi" : "Grupi kood"}
                  placeholder={adding === "new" ? "nt Pühapäeva pere" : "Grupi kood"}
                  className={`${fieldClass} ${adding === "code" ? "text-center tracking-[0.2em]" : ""}`}
                />
                <Button disabled={busy || !addValue.trim() || (adding === "new" && isAnonymous && (!email.trim() || password.length < 6))}>{adding === "new" ? "Loo" : "Liitu"}</Button>
              </form>
            ) : (
              <div className="mt-1 flex flex-col">
                <Button variant="ghost" className="w-full justify-start" onClick={() => setAdding("new")}>
                  Lisa uus grupp
                </Button>
                <Button variant="ghost" className="w-full justify-start" onClick={() => setAdding("code")}>
                  Liitu koodiga
                </Button>
              </div>
            )}
          </div>

          {group.code && (
            <div className={card}>
              <p className={label}>Grupi kood</p>
              <p className="mt-1 text-center font-heading text-[40px] font-bold leading-tight tracking-[0.25em] tabular-nums">{group.code}</p>
              <p className="text-center text-caption text-muted-foreground">Sõbrad sisestavad selle, et tulemusi panna.</p>
              <Button
                variant="secondary"
                className="mt-3 w-full"
                onClick={() => copy("code", codeUrl(group.code!))}
              >
                {copied === "code" ? (
                  <>
                    <Check /> Kopeeritud
                  </>
                ) : (
                  "Kopeeri liitumislink"
                )}
              </Button>
            </div>
          )}

          <div className={card}>
            <p className={label}>Vaatamislink</p>
            <p className="mt-1 text-body-sm">Kes selle avab, näeb seisu, aga ei saa midagi muuta. Hea vanematele, sõpradele ja pealtvaatajatele.</p>
            <Button
              variant="secondary"
              className="mt-3 w-full"
              onClick={() => copy("invite", inviteUrl(group.invite_token))}
            >
              {copied === "invite" ? (
                <>
                  <Check /> Kopeeritud
                </>
              ) : (
                "Kopeeri vaatamislink"
              )}
            </Button>
          </div>

          {isOwner && (
            <div className={card}>
              {renaming ? (
                <form
                  className="flex gap-2"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await run(() => renameGroup(name));
                    setRenaming(false);
                  }}
                >
                  <input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={60} aria-label="Grupi nimi" className={fieldClass} />
                  <Button disabled={!name.trim()}>Salvesta</Button>
                </form>
              ) : (
                <Button variant="ghost" className="w-full justify-start" onClick={() => setRenaming(true)}>
                  Muuda grupi nime
                </Button>
              )}
              {confirmReset ? (
                <div className="mt-2 space-y-2 px-1">
                  <p className="text-body-sm text-muted-foreground">Vana kood ja vaatamislink lakkavad kehtimast. Need, kes juba liitunud, jäävad alles.</p>
                  <div className="flex gap-2">
                    <Button variant="secondary" className="flex-1" onClick={() => setConfirmReset(false)}>
                      Jäta
                    </Button>
                    <Button
                      className="flex-1"
                      onClick={async () => {
                        await run(resetGroupCodes);
                        setConfirmReset(false);
                      }}
                    >
                      Uus kood
                    </Button>
                  </div>
                </div>
              ) : (
                <Button variant="ghost" className="w-full justify-start" onClick={() => setConfirmReset(true)}>
                  Vaheta kood ja link välja
                </Button>
              )}
            </div>
          )}

          {problem && (
            <p role="alert" className="text-center text-body-sm font-bold text-destructive">
              {problem}
            </p>
          )}

          {confirmLeave ? (
            <div className={`${card} space-y-2`}>
              <p className="text-body-sm">
                {isOwner ? "Tulemused jäävad alles, logi lihtsalt uuesti sisse." : "Järgmine kord on vaja uuesti koodi või linki."}
              </p>
              <div className="flex gap-2">
                <Button variant="secondary" className="flex-1" onClick={() => setConfirmLeave(false)}>
                  Jään
                </Button>
                <Button variant="destructive" className="flex-1" onClick={() => void signOut()}>
                  Logi välja
                </Button>
              </div>
            </div>
          ) : (
            <Button variant="ghost" className="w-full text-muted-foreground" onClick={() => setConfirmLeave(true)}>
              Logi välja
            </Button>
          )}
          <LegalLinks />
        </div>
      </DrawerContent>
    </Drawer>
  );
};

export default GroupSheet;
