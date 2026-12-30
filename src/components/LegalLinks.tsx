/** Privacy policy and terms live on the landing site (lauakad.ee/privaatsus/), outside the app's /app/ scope. */
const LegalLinks = ({ className = "", signup = false }: { className?: string; signup?: boolean }) => {
  const a = "underline decoration-foreground/25 underline-offset-4";
  return (
    <p className={`text-center text-caption text-muted-foreground ${className}`}>
      {signup && "Konto luues nõustud "}
      <a className={a} href="/tingimused/" target="_blank" rel="noopener">
        {signup ? "kasutustingimustega" : "Kasutustingimused"}
      </a>
      {signup ? " ja " : " · "}
      <a className={a} href="/privaatsus/" target="_blank" rel="noopener">
        {signup ? "privaatsuspoliitikaga" : "Privaatsus"}
      </a>
    </p>
  );
};

export default LegalLinks;
