import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import LegalLinks from "@/components/LegalLinks";
import AuthShell, { fieldClass } from "@/components/AuthShell";
import { supabase } from "@/integrations/supabase/client";
import { setAnalyticsGroup, track } from "@/lib/analytics";
import { ensureSession, groupError, joinWithCode, joinWithInvite, clearEntryParams, type Group } from "@/lib/group";

type View = "start" | "code" | "signup" | "signin" | "mail";

interface Props {
  entry: { create: boolean; code: string | null; invite: string | null };
  onJoined: (group: Group) => void;
}

/** Signed out: make a group, join one with its room code, or sign in. A link can skip straight ahead. */
const Welcome = ({ entry, onJoined }: Props) => {
  const [view, setView] = useState<View>(entry.create ? "signup" : entry.code ? "code" : "start");
  const [code, setCode] = useState(entry.code?.toUpperCase() ?? "");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(!!entry.invite);
  const [problem, setProblem] = useState("");
  const ran = useRef(false);

  const join = async (run: () => Promise<Group>) => {
    setBusy(true);
    setProblem("");
    try {
      await ensureSession();
      const group = await run();
      clearEntryParams();
      setAnalyticsGroup(group.id);
      track("group_joined", { props: { via: entry.invite ? "invite" : "code" } });
      onJoined(group);
    } catch (error) {
      console.error("Join failed:", error);
      setProblem(groupError(error));
      setBusy(false);
      if (entry.invite) setView("start");
    }
  };

  // opened from an invite link or a shared code link
  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    if (entry.invite) void join(() => joinWithInvite(entry.invite!));
    else if (entry.code && entry.code.length >= 6) void join(() => joinWithCode(entry.code!));
  }, []);

  const submitCode = (e: FormEvent) => {
    e.preventDefault();
    if (code.replace(/[^A-Za-z0-9]/g, "").length < 6) return setProblem("Kood on kuus tähte või numbrit.");
    void join(() => joinWithCode(code));
  };

  const submitAccount = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setProblem("");
    try {
      if (view === "signup") {
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
        if (error) throw error;
        // with e-mail confirmation on there is no session yet
        if (!data.session) setView("mail");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      }
      // the app notices the new session by itself
    } catch (error) {
      console.error("Sign-in failed:", error);
      setProblem(groupError(error));
    } finally {
      setBusy(false);
    }
  };

  const back = (to: View = "start") => {
    setProblem("");
    setView(to);
  };

  const error = (
    <p role="alert" className="min-h-6 text-center text-body-sm font-bold text-destructive">
      {problem}
    </p>
  );
  const link = "mx-auto flex h-11 items-center px-4 text-body-sm font-semibold text-muted-foreground";

  if (busy && entry.invite && view !== "signup") {
    return (
      <AuthShell subtitle="Avan sõprade lauakaid…">
        <div role="status" aria-label="Laadimine" className="mx-auto h-8 w-8 animate-spin rounded-full border-[3px] border-foreground/15 border-t-foreground/60" />
      </AuthShell>
    );
  }

  if (view === "start")
    return (
      <AuthShell subtitle="Lauamängude punktiseis sõpradega">
        <div className="space-y-3">
          <Button size="lg" className="w-full" onClick={() => back("signup")}>
            Loo oma grupp
          </Button>
          <Button size="lg" variant="secondary" className="w-full" onClick={() => back("code")}>
            Liitu koodiga
          </Button>
          {error}
          <button type="button" className={link} onClick={() => back("signin")}>
            Mul on konto
          </button>
          <LegalLinks />
        </div>
      </AuthShell>
    );

  if (view === "code")
    return (
      <AuthShell subtitle="Sisesta grupi kood">
        <form onSubmit={submitCode} className="space-y-3">
          <input
            autoFocus
            value={code}
            onChange={(e) => {
              setCode(e.target.value.toUpperCase().slice(0, 7));
              setProblem("");
            }}
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            aria-label="Grupi kood"
            placeholder="ABC123"
            className={`${fieldClass} text-center font-heading text-title tracking-[0.3em]`}
          />
          {error}
          <Button size="lg" className="w-full" disabled={busy}>
            {busy ? "Liitun…" : "Liitu"}
          </Button>
          <button type="button" className={link} onClick={() => back()}>
            Tagasi
          </button>
        </form>
        <p className="text-center text-caption text-muted-foreground/80">Koodi näeb grupi looja oma Lauakate seadetes.</p>
      </AuthShell>
    );

  if (view === "mail")
    return (
      <AuthShell subtitle="Kontrolli oma e-posti">
        <p className="text-center text-body text-muted-foreground">
          Saatsime lingi aadressile <b className="text-foreground">{email}</b>. Ava see ja tule siia tagasi.
        </p>
        <button type="button" className={link} onClick={() => back("signin")}>
          Olen lingil klõpsanud, logi sisse
        </button>
      </AuthShell>
    );

  const signup = view === "signup";
  return (
    <AuthShell subtitle={signup ? "Loo konto ja oma grupp" : "Logi sisse"}>
      <form onSubmit={submitAccount} className="space-y-3">
        <input
          autoFocus
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-label="E-post"
          placeholder="E-post"
          className={fieldClass}
        />
        <input
          type="password"
          autoComplete={signup ? "new-password" : "current-password"}
          required
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-label="Parool"
          placeholder={signup ? "Parool (vähemalt 6 märki)" : "Parool"}
          className={fieldClass}
        />
        {error}
        <Button size="lg" className="w-full" disabled={busy}>
          {busy ? "Hetk…" : signup ? "Jätka" : "Logi sisse"}
        </Button>
        <button type="button" className={link} onClick={() => back(signup ? "signin" : "signup")}>
          {signup ? "Mul on juba konto" : "Loo uus grupp"}
        </button>
        <button type="button" className={link} onClick={() => back()}>
          Tagasi
        </button>
        <LegalLinks signup={signup} />
      </form>
    </AuthShell>
  );
};

export default Welcome;
