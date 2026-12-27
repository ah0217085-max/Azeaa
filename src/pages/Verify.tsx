import { useEffect, useState } from 'react';
import { ShieldCheck, ShieldX, ArrowLeft } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useApp } from '@/context/AppContext';
import { modexApi, type CertificateLookup } from '@/services/modexApi';
import { ErrorState, LoadingState, StatusPill } from '@/components/StateViews';
import { formatUsd, seasonLabel } from '@/lib/i18n';

interface Props {
  sku: string;
  onBack: () => void;
}

export function VerifyView({ sku, onBack }: Props) {
  const { lang, t } = useApp();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CertificateLookup | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await modexApi.lookupCertificate(sku);
      setResult(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Verification failed');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sku]);

  if (loading) return <LoadingState label={t('verifying')} />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  if (!result) return null;

  if (!result.certificate) {
    return (
      <div className="max-w-lg mx-auto my-20 px-6">
        <div className="bg-ivory border border-hairline rounded-sm shadow-float p-10 text-center">
          <ShieldX className="w-12 h-12 text-amber mx-auto mb-6" strokeWidth={1.25} />
          <h2 className="font-heading text-2xl font-semibold text-obsidian mb-2">{t('notVerified')}</h2>
          <p className="text-sm text-slate mb-2" dir="ltr">
            {result.design.sku} — {lang === 'ar' ? result.design.title : result.design.titleEn || result.design.title}
          </p>
          <div className="flex justify-center my-4">
            <StatusPill status={result.design.status} long={result.design.status === 'sold'} />
          </div>
          <p className="text-xs text-slate leading-relaxed mb-8">
            {lang === 'ar'
              ? 'لم يتم إصدار شهادة حصرية لهذا التصميم بعد.'
              : 'No exclusive rights certificate has been issued for this design yet.'}
          </p>
          <button
            onClick={onBack}
            className="inline-flex items-center gap-2 px-6 py-3 text-xs tracking-[0.15em] uppercase rounded-sm border border-hairline text-slate hover:border-slate transition-colors duration-300"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={1.5} /> {t('backToCatalog')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto my-20 px-6">
      <div className="bg-ivory border border-hairline rounded-sm shadow-float p-10 text-center">
        <ShieldCheck className="w-12 h-12 text-forest mx-auto mb-6" strokeWidth={1.25} />
        <p className="text-[11px] uppercase tracking-[0.2em] text-champagne font-heading font-semibold mb-2">MODEX</p>
        <h2 className="font-heading text-2xl font-semibold text-obsidian mb-2">{t('verified')}</h2>

        <div className="my-8 space-y-4 text-start">
          <div className="flex items-center justify-between border-b border-hairline pb-3">
            <span className="text-[11px] uppercase tracking-[0.12em] text-slate">{t('certHolder')}</span>
            <span className="text-sm font-medium text-obsidian">{result.certificate.companyName}</span>
          </div>
          <div className="flex items-center justify-between border-b border-hairline pb-3">
            <span className="text-[11px] uppercase tracking-[0.12em] text-slate">SKU</span>
            <span className="text-sm text-obsidian" dir="ltr">{result.design.sku}</span>
          </div>
          <div className="flex items-center justify-between border-b border-hairline pb-3">
            <span className="text-[11px] uppercase tracking-[0.12em] text-slate">{t('certCode')}</span>
            <span className="font-mono text-sm text-obsidian tabular" dir="ltr">{result.certificate.code}</span>
          </div>
          <div className="flex items-center justify-between border-b border-hairline pb-3">
            <span className="text-[11px] uppercase tracking-[0.12em] text-slate">{t('issuedAt')}</span>
            <span className="text-sm text-obsidian tabular" dir="ltr">
              {new Date(result.certificate.issuedAt).toLocaleDateString(lang === 'ar' ? 'ar' : 'en-GB')}
            </span>
          </div>
        </div>

        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 px-6 py-3 text-xs tracking-[0.15em] uppercase rounded-sm bg-obsidian text-alabaster hover:bg-obsidian/90 transition-colors duration-300"
        >
          <ArrowLeft className="w-4 h-4" strokeWidth={1.5} /> {t('backToCatalog')}
        </button>
      </div>
    </div>
  );
}

function buildVerifyUrl(sku: string): string {
  const origin = window.location.origin;
  const safeOrigin = /^https?:\/\//i.test(origin) ? origin : 'https://modex.invalid';
  return `${safeOrigin}/#/verify/${encodeURIComponent(sku)}`;
}

export function PrintTechPackView({ design }: { design: import('@/services/modexApi').DesignWithPack }) {
  const { lang } = useApp();
  const verifyUrl = buildVerifyUrl(design.sku);

  return (
    <div className="print-area bg-ivory text-obsidian max-w-[210mm] mx-auto p-8">
      <header className="flex items-end justify-between border-b-2 border-obsidian pb-4 mb-8">
        <div>
          <p className="font-serif text-3xl font-bold tracking-[0.2em]">MODEX</p>
          <p className="text-[10px] tracking-[0.3em] uppercase text-slate mt-1">B2B Design &amp; Tech Pack</p>
        </div>
        <div className="text-end">
          <p className="font-mono text-sm tabular" dir="ltr">{design.sku}</p>
          <p className="text-xs text-slate">{seasonLabel(design.season)}</p>
        </div>
      </header>

      <h1 className="font-heading text-2xl font-semibold mb-1">
        {lang === 'ar' ? design.title : design.title_en || design.title}
      </h1>
      <p className="text-sm text-slate mb-6">{design.material_summary}</p>

      {design.model_render_url && (
        <img src={design.model_render_url} alt="" className="w-48 h-60 object-cover border border-hairline mb-8" />
      )}

      <section className="mb-8">
        <h2 className="font-heading text-sm font-semibold tracking-[0.15em] uppercase border-b border-obsidian pb-2 mb-3">
          Bill of Materials
        </h2>
        <table className="w-full text-[11px]">
          <thead>
            <tr className="bg-stone">
              <th className="p-2 text-start">Component</th>
              <th className="p-2 text-start">Composition</th>
              <th className="p-2 text-start">Weight</th>
              <th className="p-2 text-start">Pantone</th>
            </tr>
          </thead>
          <tbody>
            {design.bom_items.slice().sort((a, b) => a.position - b.position).map((b) => (
              <tr key={b.id} className="border-t border-hairline">
                <td className="p-2">{b.component}</td>
                <td className="p-2">{b.composition}</td>
                <td className="p-2 tabular" dir="ltr">{b.weight_gsm}</td>
                <td className="p-2 tabular" dir="ltr">{b.pantone}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="mb-8">
        <h2 className="font-heading text-sm font-semibold tracking-[0.15em] uppercase border-b border-obsidian pb-2 mb-3">
          Graded Size Chart (CM)
        </h2>
        <table className="w-full text-[11px]">
          <thead>
            <tr className="bg-stone">
              <th className="p-2 text-start"> </th>
              {['XS', 'S', 'M', 'L', 'XL'].map((l) => (
                <th key={l} className="p-2">{l}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[...new Set(design.size_measurements.map((s) => s.measurement_name))].map((name) => (
              <tr key={name} className="border-t border-hairline">
                <td className="p-2">{name}</td>
                {['XS', 'S', 'M', 'L', 'XL'].map((l) => {
                  const cell = design.size_measurements.find((s) => s.measurement_name === name && s.size_label === l);
                  return (
                    <td key={l} className="p-2 text-center tabular" dir="ltr">
                      {cell ? Number(cell.value_cm).toFixed(1) : '—'}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="mb-8">
        <h2 className="font-heading text-sm font-semibold tracking-[0.15em] uppercase border-b border-obsidian pb-2 mb-3">
          Construction Notes
        </h2>
        <ol className="text-[11px] space-y-1.5 list-decimal ms-5">
          {design.sewing_notes.slice().sort((a, b) => a.position - b.position).map((n) => (
            <li key={n.id}>{n.step}</li>
          ))}
        </ol>
      </section>

      {design.category === 'bags-leather' && design.bag_specs[0] && (
        <section className="mb-8">
          <h2 className="font-heading text-sm font-semibold tracking-[0.15em] uppercase border-b border-obsidian pb-2 mb-3">
            Leather Specification
          </h2>
          <dl className="grid grid-cols-2 gap-2 text-[11px]">
            <div>Thickness: <span className="tabular" dir="ltr">{design.bag_specs[0].leather_thickness_mm}</span></div>
            <div>Tanning: {design.bag_specs[0].tanning_type}</div>
            <div>Reinforcement: {design.bag_specs[0].reinforcement}</div>
            <div>Hardware: {design.bag_specs[0].hardware_spec}</div>
            <div className="col-span-2">Stress points: {design.bag_specs[0].stress_points}</div>
          </dl>
        </section>
      )}

      <footer className="border-t-2 border-obsidian pt-4 mt-10 flex items-center justify-between">
        <div className="text-[10px] leading-relaxed">
          <p className="font-semibold tracking-[0.2em] uppercase">Certificate of Exclusivity</p>
          <p className="text-slate mt-1">
            Verify at <span className="font-mono" dir="ltr">{verifyUrl}</span>
          </p>
          <p className="text-slate">{formatUsd(design.price_usd)} — 100% Exclusive Rights Transfer</p>
        </div>
        <div className="shrink-0 p-1 bg-white border border-hairline">
          <QRCodeSVG value={verifyUrl} size={96} level="M" />
        </div>
      </footer>
    </div>
  );
}
