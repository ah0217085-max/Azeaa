import { useEffect, useState } from 'react';
import { Eye, ImageIcon, FileImage, RefreshCw } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { StatusPill } from '@/components/StateViews';
import { categoryLabel, formatUsd, seasonLabel } from '@/lib/i18n';
import type { DesignWithPack } from '@/services/modexApi';

interface Props {
  design: DesignWithPack;
  onOpen: (d: DesignWithPack) => void;
}

function Watermark() {
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
      <div
        className="absolute inset-[-20%] flex items-center justify-center rotate-[-30deg]"
        aria-hidden
      >
        <span className="text-[11px] md:text-sm font-heading font-semibold tracking-[0.5em] uppercase text-white/25 whitespace-nowrap select-none">
          MODEX PREVIEW
        </span>
      </div>
    </div>
  );
}

function ImageStage({ src, alt, sold }: { src: string; alt: string; sold: boolean }) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setFailed(false);
    setLoaded(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div className="absolute inset-0 bg-stone flex flex-col items-center justify-center gap-2">
        {failed ? (
          <button
            onClick={(e) => {
              e.stopPropagation();
              setFailed(false);
              setLoaded(false);
            }}
            className="flex items-center gap-2 text-[11px] tracking-widest uppercase text-slate hover:text-obsidian transition-colors duration-300"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </button>
        ) : (
          <ImageIcon className="w-8 h-8 text-slate/40" strokeWidth={1} />
        )}
      </div>
    );
  }

  return (
    <>
      {!loaded && <div className="absolute inset-0 skeleton-shimmer" />}
      <img
        src={src}
        alt={alt}
        loading="lazy"
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        className={`absolute inset-0 w-full h-full object-cover transition-all duration-500 ease-out group-hover:scale-[1.03] ${loaded ? 'opacity-100' : 'opacity-0'}`}
      />
      {!sold && <Watermark />}
    </>
  );
}

export function DesignCard({ design, onOpen }: Props) {
  const { lang, t } = useApp();
  const sold = design.status === 'sold';

  return (
    <article
      onClick={() => onOpen(design)}
      className="group relative rounded-sm border border-hairline bg-ivory overflow-hidden cursor-pointer transition-shadow duration-300 hover:shadow-float"
    >
      <div className="relative aspect-[3/4] overflow-hidden bg-stone">
        <ImageStage
          src={sold ? (design.flat_sketch_url ?? '') : (design.model_render_url ?? '')}
          alt={lang === 'ar' ? design.title : design.title_en || design.title}
          sold={sold}
        />

        <div className="absolute top-3 end-3 z-10">
          <StatusPill status={design.status} long={sold} />
        </div>

        {sold && (
          <div className="absolute inset-0 bg-obsidian/45 backdrop-grayscale" aria-hidden />
        )}

        <div className="absolute inset-x-0 bottom-0 z-10 translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-out">
          <div className="bg-obsidian/90 backdrop-blur-md text-alabaster text-[11px] tracking-[0.18em] uppercase py-3 text-center flex items-center justify-center gap-2">
            <Eye className="w-3.5 h-3.5" strokeWidth={1.5} />
            {t('inspectTechPack')}
          </div>
        </div>
      </div>

      <div className="p-5">
        <div className="flex items-start justify-between gap-3 mb-2">
          <h3 className="font-heading text-[15px] font-semibold text-obsidian leading-snug">
            {lang === 'ar' ? design.title : design.title_en || design.title}
          </h3>
          <span className="font-mono text-[10px] text-slate tabular shrink-0 mt-1 tracking-wide" dir="ltr">
            {design.sku}
          </span>
        </div>
        <p className="text-xs text-slate mb-4 flex items-center gap-1.5">
          <FileImage className="w-3 h-3 shrink-0" strokeWidth={1.5} />
          <span className="truncate">{design.material_summary || categoryLabel(design.category, lang)}</span>
        </p>
        <div className="flex items-end justify-between border-t border-hairline pt-3">
          <div>
            <p className="text-[10px] uppercase tracking-[0.14em] text-slate mb-0.5">{t('exclusivePrice')}</p>
            <p className="font-serif text-xl font-semibold text-obsidian tabular" dir="ltr">
              {formatUsd(design.price_usd)}
            </p>
          </div>
          <span className="text-[10px] tracking-[0.12em] uppercase text-slate/80">
            {seasonLabel(design.season)}
          </span>
        </div>
      </div>
    </article>
  );
}
