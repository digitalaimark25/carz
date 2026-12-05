interface SplashScreenProps {
  exiting?: boolean;
}

export function SplashScreen({ exiting = false }: SplashScreenProps) {
  return (
    <div
      id="carz-splash-screen"
      aria-label="Loading Carz"
      className={`fixed inset-0 z-[200] flex flex-col items-center justify-center px-6 pt-safe-page pb-safe-page select-none transition-opacity duration-300 ease-out ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{
        background:
          'radial-gradient(circle at 50% 42%, #131D31 0%, #090D16 62%, #060910 100%)',
      }}
    >
      {/* Center Logo Assembly Stage (forced LTR for exact left/right clip-path symmetry) */}
      <div
        dir="ltr"
        className="relative flex items-center justify-center w-[240px] sm:w-[270px] h-[112px] sm:h-[124px]"
      >
        {/* Radiant Brand-Accent Radial Halo (ignites at 0.5s when halves lock) */}
        <div
          aria-hidden="true"
          className="splash-halo absolute inset-0 -m-6 rounded-full blur-2xl pointer-events-none"
          style={{
            background:
              'radial-gradient(circle, rgba(220,38,38,0.45) 0%, rgba(56,189,248,0.32) 48%, rgba(9,13,22,0) 75%)',
          }}
        />

        {/* Synchronized Left + Right Clipped Logo Layers */}
        <div className="splash-logo-stage relative flex items-center justify-center w-full h-full">
          {/* Invisible spacer preserves exact intrinsic logo aspect box */}
          <img
            src="/logo.png"
            alt=""
            aria-hidden="true"
            className="h-[88px] sm:h-[98px] w-auto object-contain opacity-0 pointer-events-none"
          />

          {/* Left Half: glides from -70px -> 0 over 0.5s */}
          <img
            src="/logo.png"
            alt="Carz"
            className="splash-logo-left absolute inset-0 m-auto h-[88px] sm:h-[98px] w-auto object-contain"
          />

          {/* Right Half: glides from +70px -> 0 over 0.5s */}
          <img
            src="/logo.png"
            alt=""
            aria-hidden="true"
            className="splash-logo-right absolute inset-0 m-auto h-[88px] sm:h-[98px] w-auto object-contain"
          />
        </div>
      </div>

      {/* Subtle Bilingual Tagline */}
      <div className="mt-4 flex flex-col items-center gap-0.5 text-center">
        <span className="text-[13px] font-black tracking-[0.22em] text-white/90 uppercase">
          CARZ • كارز
        </span>
        <span dir="ltr" className="text-[11px] font-medium text-[#94A3B8]/80">
          Heliopolis Car Wash &amp; Lounge
        </span>
      </div>

      {/* Sleek Bottom Horizontal Progress Track (0% -> 100% over ~1.3s) */}
      <div
        dir="ltr"
        className="mt-8 w-52 h-1.5 rounded-full bg-white/10 overflow-hidden border border-white/10"
      >
        <div className="splash-progress-fill h-full w-full rounded-full bg-gradient-to-r from-[#DC2626] via-[#F87171] to-[#38BDF8]" />
      </div>
    </div>
  );
}
