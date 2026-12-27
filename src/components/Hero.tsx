import { MonogramEmblem } from '@/components/MonogramEmblem';

export function Hero() {
  return (
    <section className="relative bg-obsidian overflow-hidden">
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 55% 55% at 50% 42%, rgba(212,175,55,0.13) 0%, rgba(212,175,55,0.04) 45%, transparent 72%)',
        }}
        aria-hidden
      />
      <div className="relative max-w-7xl mx-auto px-4 md:px-8 py-20 md:py-28 flex flex-col items-center">
        <MonogramEmblem size={190} className="drop-shadow-[0_0_30px_rgba(212,175,55,0.15)]" />
        <h1
          className="mt-10 font-serif text-4xl md:text-6xl font-semibold text-[#F7F5F0] select-none"
          style={{ letterSpacing: '0.42em', textIndent: '0.42em', direction: 'ltr' }}
        >
          MODEX
        </h1>
        <div className="mt-8 h-px w-72 md:w-[480px] gold-gradient-hairline" aria-hidden />
      </div>
    </section>
  );
}
