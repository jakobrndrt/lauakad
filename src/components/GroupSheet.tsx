import { useState } from "react";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Check } from "@/lib/icons";
import { useGroup } from "@/contexts/GroupContext";
import { codeUrl, groupError, inviteUrl, renameGroup, resetGroupCodes } from "@/lib/group";
import { fieldClass } from "@/components/AuthShell";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const ROLE = { owner: "Looja", editor: "Mängija", viewer: "Vaatleja" } as const;

/** The group at a glance: how a friend joins, who may change what, and how to leave. */
const GroupSheet = ({ open, onOpenChange }: Props) => {
  const { group, isOwner, canEdit, setGroup, signOut } = useGroup();
  const [copied, setCopied] = useState<string | null>(null);
  const [name, setName] = useState(group.name);
  const [renaming, setRenaming] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [problem, setProblem] = useState("");

  const share = async (what: string, text: string, url: string) => {
    try {
      if (navigator.share) await navigator.share({ text, url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(what);
        window.setTimeout(() => setCopied(null), 2000);
      }
    } catch {
      // the share sheet was closed
    }
  };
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

          {group.code && (
            <div className={card}>
              <p className={label}>Grupi kood</p>
              <p className="mt-1 text-center font-heading text-[40px] font-bold leading-tight tracking-[0.25em] tabular-nums">{group.code}</p>
              <p className="text-center text-caption text-muted-foreground">Sõbrad sisestavad selle, et tulemusi panna.</p>
              <Button
                variant="secondary"
                className="mt-3 w-full"
                onClick={() => share("code", `Liitu meie lauakate grupiga "${group.name}". Kood: ${group.code}`, codeUrl(group.code!))}
              >
                {copied === "code" ? (
                  <>
                    <Check /> Link kopeeritud
                  </>
                ) : (
                  "Saada kutse koodiga"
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
              onClick={() => share("invite", `Vaata, kuidas meie lauakatel läheb: ${group.name}`, inviteUrl(group.invite_token))}
            >
              {copied === "invite" ? (
                <>
                  <Check /> Link kopeeritud
                </>
              ) : (
                "Jaga vaatamislinki"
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
        </div>
      </DrawerContent>
    </Drawer>
  );
};

export default GroupSheet;
