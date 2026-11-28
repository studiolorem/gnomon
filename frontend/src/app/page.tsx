import Gnomon from "@/components/Gnomon";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-12 sm:py-20">
      <header className="mb-12 text-center">
        <div className="mx-auto mb-5 h-14 w-14" aria-hidden>
          <svg viewBox="0 0 64 64" className="h-full w-full">
            <circle cx="32" cy="32" r="29" fill="none" stroke="currentColor" className="text-line" strokeWidth="1.5" />
            <path d="M32 32 L10 44" stroke="currentColor" className="text-brass/40" strokeWidth="6" strokeLinecap="round" />
            <path d="M32 8 L32 32" stroke="currentColor" className="text-brass" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="32" cy="32" r="2.5" className="fill-brass" />
          </svg>
        </div>
        <h1 className="font-display text-5xl tracking-wide text-parchment sm:text-6xl">Gnomon</h1>
        <p className="mt-3 text-mist">The sky casts a shadow on your life. Ask what it’s pointing to.</p>
      </header>
      <Gnomon />
      <footer className="mt-20 border-t border-line/60 pt-6 text-center text-xs text-mist/70">
        Gnomon is open source under the{" "}
        <a href="https://github.com/studiolorem/gnomon/blob/main/LICENSE" className="text-brass hover:underline">
          AGPL-3.0
        </a>
        .{" "}
        <a href="https://github.com/studiolorem/gnomon" className="text-brass hover:underline">
          Source code
        </a>
      </footer>
    </main>
  );
}
