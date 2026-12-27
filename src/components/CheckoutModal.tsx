import { useState } from 'react';
import { Building2, Globe2, FileText, MessageCircle, Landmark, Smartphone, CheckCircle2, X, User } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { PAYMENT_METHODS, formatUsd, paymentLabel } from '@/lib/i18n';
import { modexApi, type DesignWithPack, type PaymentMethod, type ReservationResult } from '@/services/modexApi';

interface Props {
  design: DesignWithPack;
  onClose: () => void;
}

const METHOD_ICONS: Record<PaymentMethod, typeof Landmark> = {
  wire_transfer: Landmark,
  whatsapp_reservation: MessageCircle,
  sham_cash: Smartphone,
};

function formatReservationError(err: unknown, lang: 'ar' | 'en'): string {
  const raw = err instanceof Error ? err.message : 'Unexpected error';
  const lower = raw.toLowerCase();
  if (
    lower.includes('no longer available') ||
    lower.includes('already reserved') ||
    lower.includes('uq_reservations_active_design') ||
    lower.includes('duplicate key')
  ) {
    return lang === 'ar'
      ? 'تم حجز هذا التصميم الحصري مسبقًا أو أنه قيد التحقق حاليًا. حدّث المعرض لاختيار قطعة أخرى.'
      : 'This exclusive design was just reserved or is currently pending verification. Refresh the showroom to pick another piece.';
  }
  if (lower.includes('not published') || lower.includes('not found')) {
    return lang === 'ar'
      ? 'هذا التصميم لم يعد منشورًا أو متاحًا للحجز.'
      : 'This design is no longer published or available for reservation.';
  }
  return raw;
}

export function CheckoutModal({ design, onClose }: Props) {
  const { lang, t } = useApp();
  const [companyName, setCompanyName] = useState('');
  const [contactName, setContactName] = useState('');
  const [countryCity, setCountryCity] = useState('');
  const [commercialRegistration, setCommercialRegistration] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('wire_transfer');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ReservationResult | null>(null);

  const valid =
    companyName.trim().length >= 2 &&
    countryCity.trim().length >= 2 &&
    /^\+?[0-9\s-]{7,20}$/.test(whatsapp.trim());

  async function submit() {
    if (!valid || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await modexApi.reserveOrder({
        designId: design.id,
        companyName,
        contactName: contactName.trim() || undefined,
        countryCity,
        commercialRegistration,
        whatsappNumber: whatsapp,
        paymentMethod: method,
      });
      setResult(res);
    } catch (e) {
      setError(formatReservationError(e, lang));
    } finally {
      setSubmitting(false);
    }
  }

  const inputCls =
    'w-full rounded-sm border border-hairline bg-stone/60 px-4 py-3 text-sm text-obsidian placeholder:text-slate/60 focus:outline-none focus:border-champagne transition-colors duration-300';

  return (
    <div className="fixed inset-0 z-50 flex items-start md:items-center justify-center p-0 md:p-6 overflow-y-auto">
      <div className="fixed inset-0 bg-obsidian/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-ivory w-full max-w-2xl rounded-none md:rounded-sm border border-hairline shadow-float animate-modal-in my-0 md:my-6">
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute top-4 end-4 z-10 w-9 h-9 rounded-full border border-hairline bg-ivory flex items-center justify-center text-slate hover:text-obsidian transition-colors duration-300"
        >
          <X className="w-4 h-4" strokeWidth={1.5} />
        </button>

        {result ? (
          <div className="p-8 md:p-12 text-center animate-fade-up">
            <CheckCircle2 className="w-12 h-12 text-forest mx-auto mb-6" strokeWidth={1.25} />
            <h2 className="font-heading text-2xl font-semibold text-obsidian mb-2">{t('orderConfirmed')}</h2>
            <p className="text-sm text-slate leading-relaxed mb-6">{t('orderPendingBody')}</p>
            <div className="inline-block bg-stone rounded-sm border border-hairline px-8 py-5 mb-8">
              <p className="text-[10px] uppercase tracking-[0.16em] text-slate mb-1">{t('orderRef')}</p>
              <p className="font-mono text-lg font-semibold text-obsidian tabular" dir="ltr">{result.order.reference}</p>
            </div>
            <div className="text-xs text-slate space-y-1 mb-8" dir="ltr">
              <p className="tabular">{result.design.sku} — {result.design.title}</p>
              <p className="font-serif text-lg text-obsidian tabular">{formatUsd(result.design.priceUsd)}</p>
            </div>
            <button
              onClick={onClose}
              className="px-8 py-3 bg-obsidian text-alabaster text-xs tracking-[0.15em] uppercase rounded-sm hover:bg-obsidian/90 transition-colors duration-300"
            >
              {t('close')}
            </button>
          </div>
        ) : (
          <div className="p-6 md:p-8">
            <h2 className="font-heading text-xl font-semibold text-obsidian tracking-tight">{t('checkoutTitle')}</h2>
            <p className="mt-1 text-xs text-slate tabular" dir="ltr">{design.sku} · {formatUsd(design.price_usd)}</p>

            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block">
                <span className="text-[11px] uppercase tracking-[0.12em] text-slate mb-1.5 block">{t('companyName')} *</span>
                <div className="relative">
                  <Building2 className="absolute top-1/2 -translate-y-1/2 start-3 w-4 h-4 text-slate/60 pointer-events-none" strokeWidth={1.5} />
                  <input value={companyName} onChange={(e) => setCompanyName(e.target.value)} className={`${inputCls} ps-10`} placeholder={lang === 'ar' ? 'اسم الشركة' : 'Company name'} />
                </div>
              </label>
              <label className="block">
                <span className="text-[11px] uppercase tracking-[0.12em] text-slate mb-1.5 block">
                  {lang === 'ar' ? 'اسم جهة الاتصال (اختياري)' : 'Contact Name (optional)'}
                </span>
                <div className="relative">
                  <User className="absolute top-1/2 -translate-y-1/2 start-3 w-4 h-4 text-slate/60 pointer-events-none" strokeWidth={1.5} />
                  <input value={contactName} onChange={(e) => setContactName(e.target.value)} className={`${inputCls} ps-10`} placeholder={lang === 'ar' ? 'اسم المسؤول' : 'Authorized contact'} />
                </div>
              </label>
              <label className="block">
                <span className="text-[11px] uppercase tracking-[0.12em] text-slate mb-1.5 block">{t('countryCity')} *</span>
                <div className="relative">
                  <Globe2 className="absolute top-1/2 -translate-y-1/2 start-3 w-4 h-4 text-slate/60 pointer-events-none" strokeWidth={1.5} />
                  <input value={countryCity} onChange={(e) => setCountryCity(e.target.value)} className={`${inputCls} ps-10`} placeholder={lang === 'ar' ? 'الدولة / المدينة' : 'Country / City'} />
                </div>
              </label>
              <label className="block">
                <span className="text-[11px] uppercase tracking-[0.12em] text-slate mb-1.5 block">{t('commercialReg')}</span>
                <div className="relative">
                  <FileText className="absolute top-1/2 -translate-y-1/2 start-3 w-4 h-4 text-slate/60 pointer-events-none" strokeWidth={1.5} />
                  <input value={commercialRegistration} onChange={(e) => setCommercialRegistration(e.target.value)} className={`${inputCls} ps-10`} dir="ltr" />
                </div>
              </label>
              <label className="block sm:col-span-2">
                <span className="text-[11px] uppercase tracking-[0.12em] text-slate mb-1.5 block">{t('whatsapp')} *</span>
                <div className="relative">
                  <MessageCircle className="absolute top-1/2 -translate-y-1/2 start-3 w-4 h-4 text-slate/60 pointer-events-none" strokeWidth={1.5} />
                  <input value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} className={`${inputCls} ps-10`} dir="ltr" placeholder="+971 50 000 0000" />
                </div>
              </label>
            </div>

            <p className="mt-6 mb-2 text-[11px] uppercase tracking-[0.12em] text-slate">{t('paymentMethod')}</p>
            <div className="grid grid-cols-1 gap-3">
              {PAYMENT_METHODS.map((m) => {
                const Icon = METHOD_ICONS[m];
                const active = method === m;
                return (
                  <button
                    key={m}
                    onClick={() => setMethod(m)}
                    className={`flex items-center gap-4 rounded-sm border p-4 text-start transition-colors duration-300 ${
                      active ? 'border-champagne bg-amber-soft/50' : 'border-hairline bg-stone/40 hover:border-slate'
                    }`}
                  >
                    <span className={`w-9 h-9 rounded-full border flex items-center justify-center shrink-0 ${active ? 'border-champagne text-champagne' : 'border-hairline text-slate'}`}>
                      <Icon className="w-4 h-4" strokeWidth={1.5} />
                    </span>
                    <span className="flex-1 text-sm">{paymentLabel(m, lang)}</span>
                    <span className={`w-4 h-4 rounded-full border-2 ${active ? 'border-champagne bg-champagne' : 'border-hairline'}`} />
                  </button>
                );
              })}
            </div>

            {error && (
              <p className="mt-4 text-xs text-amber bg-amber-soft rounded-sm px-4 py-3" role="alert">{error}</p>
            )}

            <div className="mt-6 flex gap-3">
              <button
                onClick={submit}
                disabled={!valid || submitting}
                className={`flex-1 px-6 py-3.5 text-xs tracking-[0.15em] uppercase rounded-sm transition-colors duration-300 ${
                  !valid || submitting
                    ? 'bg-stone text-slate border border-hairline cursor-not-allowed'
                    : 'bg-obsidian text-alabaster hover:bg-obsidian/90'
                }`}
              >
                {submitting ? '…' : t('submitReservation')}
              </button>
              <button
                onClick={onClose}
                className="px-6 py-3.5 text-xs tracking-[0.15em] uppercase rounded-sm border border-hairline text-slate hover:border-slate transition-colors duration-300"
              >
                {t('cancel')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
