/** The wordmark: "hi" in a speech bubble, then "re". You say hi, it hires. */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <a className={`logo ${className}`} href="#top" aria-label="hire, home">
      <span className="logo__hi">hi</span>
      <span className="logo__re">re</span>
    </a>
  );
}
