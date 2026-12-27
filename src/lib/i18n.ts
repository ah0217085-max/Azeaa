import type { Category, Season, DesignStatus, PaymentMethod } from '@/services/modexApi';

export type Lang = 'ar' | 'en';

export const CATEGORIES: Category[] = [
  'modest-abayas',
  'outerwear',
  'streetwear',
  'eveningwear',
  'activewear',
  'bags-leather',
];

export const SEASONS: Season[] = ['SS26', 'FW26', 'RAMADAN_EID'];

export const STATUS_ORDER: DesignStatus[] = ['available', 'pending', 'sold'];

export const PAYMENT_METHODS: PaymentMethod[] = ['wire_transfer', 'whatsapp_reservation', 'sham_cash'];

const dict = {
  brandSubtitle: { ar: 'بي إتبي للتصميم وحِزَ الإنتاج', en: 'B2B DESIGN & TECH PACK' },
  workspaceShowroom: { ar: 'معرض الشركات', en: 'Brand Showroom' },
  workspaceStudio: { ar: 'استوديو التصميم', en: 'AI Design Studio' },
  langToggle: { ar: 'EN', en: 'العربية' },
  signIn: { ar: 'تسجيل الدخول', en: 'Sign In' },
  signOut: { ar: 'تسجيل الخروج', en: 'Sign Out' },
  email: { ar: 'البريد الإلكتروني', en: 'Email' },
  password: { ar: 'كلمة المرور', en: 'Password' },
  adminSignIn: { ar: 'دخول الإدارة', en: 'Admin Sign In' },
  adminPrompt: {
    ar: 'استوديو التصميم محمي. سجّل الدخول بحساب إدارة مفوض للمتابعة.',
    en: 'The AI Design Studio is gated. Sign in with an authorized admin account to continue.',
  },
  backendTitle: { ar: 'لم يتم ربط قاعدة البيانات', en: 'Backend Not Connected' },
  backendBody: {
    ar: 'هذا التطبيق يتطلب مفاتيح الاتصال بقاعدة البيانات. أضف المتغيرين التاليين إلى إعدادات البيئة:',
    en: 'This app requires database connection keys. Add the following environment variables:',
  },
  loading: { ar: 'جارٍ التحميل…', en: 'Loading…' },
  retry: { ar: 'إعادة المحاولة', en: 'Retry' },
  emptyCatalogTitle: { ar: 'الكتالوج فارغ حاليًا', en: 'The Catalog Is Empty' },
  emptyCatalogBody: {
    ar: 'لم يتم نشر أي تصاميم بعد. يمكن للإدارة نشر التصاميم من استوديو التصميم.',
    en: 'No designs have been published yet. An admin can publish designs from the AI Design Studio.',
  },
  heroTitle: { ar: 'نقل ملكية حصرية 100٪ لتصاميم الأزياء والحقائب الفاخرة', en: '100% Exclusive Rights Transfer for Fashion & Luxury Bag Designs' },
  heroBody: {
    ar: 'منصة بيت فيسبوك للأزياء المتواضعة والحقائب الفاخرة — كل تصميم يُباع مع حزمة إنتاج كاملة ونقل حقوق حصري نهائي لشركة واحدة فقط.',
    en: 'A curated B2B marketplace for modestwear and luxury bags — every design ships with a full production tech pack and a final, exclusive rights transfer to a single company.',
  },
  all: { ar: 'الكل', en: 'All' },
  season: { ar: 'الموسم', en: 'Season' },
  availability: { ar: 'التوفر', en: 'Availability' },
  searchPlaceholder: { ar: 'ابحث برمز التصميم أو نوع القماش…', en: 'Search by SKU or fabric…' },
  available: { ar: 'متاح', en: 'Available' },
  pending: { ar: 'قيد التحقق', en: 'Pending Verification' },
  pending_long: { ar: 'قيد التحقق', en: 'PENDING VERIFICATION' },
  sold: { ar: 'مباع', en: 'Sold' },
  sold_long: { ar: 'مباع — حقوق حصرية', en: 'SOLD — EXCLUSIVE RIGHTS' },
  inspectTechPack: { ar: 'فحص حزمة الإنتاج', en: 'Inspect Tech Pack' },
  exclusivePrice: { ar: 'سعر الاستحواذ الحصري', en: 'Exclusive Buyout Price' },
  studioModel: { ar: 'صورة الاستوديو', en: 'Studio Model' },
  flatSketch: { ar: 'رسم فني CAD', en: 'Technical CAD Sketch' },
  bom: { ar: 'قائمة المواد', en: 'Bill of Materials' },
  sizeChart: { ar: 'جدول المقاسات', en: 'Graded Size Chart' },
  sewingNotes: { ar: 'ملاحظات الخياطة', en: 'Construction & Sewing Notes' },
  bagSpec: { ar: 'مواصفات الجلود', en: 'Bags & Leather Spec' },
  acquire: { ar: 'اقتناء الحقوق الحصرية 100٪', en: 'Acquire 100% Exclusive Rights' },
  printPdf: { ar: 'طباعة حزمة الإنتاج والشهادة', en: 'Print Tech Pack & Certificate (PDF)' },
  checkoutTitle: { ar: 'حجز الاستحواذ الحصري', en: 'Exclusive Rights Reservation' },
  companyName: { ar: 'اسم الشركة', en: 'Company Name' },
  countryCity: { ar: 'الدولة / المدينة', en: 'Country / City' },
  commercialReg: { ar: 'السجل التجاري / الرقم الضريبي (اختياري)', en: 'Commercial Registration / Tax ID (optional)' },
  whatsapp: { ar: 'رقم واتساب الأعمال', en: 'WhatsApp Business Number' },
  paymentMethod: { ar: 'طريقة الدفع', en: 'Payment Method' },
  payWire: { ar: 'تحويل بنكي / صرافة معتمدة', en: 'Gulf & International Wire / Exchange Transfer' },
  payWhatsapp: { ar: 'حجز مباشر عبر واتساب الأعمال', en: 'Direct WhatsApp B2B Order Reservation' },
  paySham: { ar: 'دفع محلي / شام كاش', en: 'Local Payment / Sham Cash' },
  submitReservation: { ar: 'إرسال طلب الحجز', en: 'Submit Reservation' },
  orderConfirmed: { ar: 'تم استلام طلبك', en: 'Order Received' },
  orderRef: { ar: 'مرجع الطلب', en: 'Order Reference' },
  orderPendingBody: {
    ar: 'طلبك قيد التحقق من قبل فريق MODEX. سنتواصل عبر واتساب الأعمال خلال 24 ساعة عمل.',
    en: 'Your reservation is pending verification by the MODEX team. We will reach out on your WhatsApp business number within 24 business hours.',
  },
  close: { ar: 'إغلاق', en: 'Close' },
  cancel: { ar: 'إلغاء', en: 'Cancel' },
  generate: { ar: 'إنشاء مسودة حزمة الإنتاج', en: 'Generate Tech Pack Draft' },
  publish: { ar: 'النشر إلى معرض الشركات', en: 'Publish to B2B Showroom' },
  exportJson: { ar: 'تصدير الكتالوج JSON', en: 'Export Catalog JSON' },
  importJson: { ar: 'استيراد الكتالوج JSON', en: 'Import Catalog JSON' },
  gTitle: { ar: 'عنوان التصميم', en: 'Design Title' },
  gCategory: { ar: 'الفئة', en: 'Category' },
  gSeason: { ar: 'الموسم', en: 'Season' },
  gPrice: { ar: 'السعر المستهدف (USD)', en: 'Target Exclusive Price (USD)' },
  gPrompt: { ar: 'الوصف والمواد', en: 'Material & Silhouette Prompt' },
  gColors: { ar: 'لوحة الألوان', en: 'Color Palette' },
  gReference: { ar: 'صورة مرجعية (اختياري)', en: 'Reference Image (optional)' },
  dropHere: { ar: 'اسحب وأفلت الصورة هنا', en: 'Drag & drop an image here' },
  generating: { ar: 'جارٍ توليد المسودة…', en: 'Generating draft…' },
  stepAnalyze: { ar: 'تحليل الوصف', en: 'Analyzing prompt' },
  stepBom: { ar: 'بناء قائمة المواد', en: 'Building bill of materials' },
  stepSizes: { ar: 'توليد جدول المقاسات', en: 'Grading size chart' },
  stepSew: { ar: 'صياغة ملاحظات الخياطة', en: 'Drafting sewing notes' },
  stepDone: { ar: 'جاهز للمراجعة', en: 'Ready for review' },
  livePreview: { ar: 'معاينة قابلة للتعديل', en: 'Live Editable Preview' },
  addRow: { ar: 'إضافة صف', en: 'Add Row' },
  publishSuccess: { ar: 'تم النشر إلى المعرض', en: 'Published to the Showroom' },
  cm: { ar: 'سم', en: 'CM' },
  inch: { ar: 'بوصة', en: 'IN' },
  requiredField: { ar: 'حقل مطلوب', en: 'Required field' },
  publishedBy: { ar: 'منشور بواسطة', en: 'Published by' },
  verifyTitle: { ar: 'التحقق من الشهادة', en: 'Certificate Verification' },
  verifying: { ar: 'جارٍ التحقق…', en: 'Verifying…' },
  verified: { ar: 'موثّق', en: 'Verified' },
  notVerified: { ar: 'غير موثّق', en: 'Not Verified' },
  certHolder: { ar: 'الشركة الحاصلة على الحقوق', en: 'Rights Holder' },
  certCode: { ar: 'رمز الشهادة', en: 'Certificate Code' },
  issuedAt: { ar: 'تاريخ الإصدار', en: 'Issued At' },
  notFound: { ar: 'لم يتم العثور على تصميم بهذا الرمز', en: 'No design found with this SKU' },
  backToCatalog: { ar: 'العودة إلى المعرض', en: 'Back to Catalog' },
  aiDraftNotice: {
    ar: 'المسودات المولدة آليًا تتطلب مراجعة نموذجي قبل أي قطع إنتاج.',
    en: 'AI-generated drafts require pattern maker review before mass cutting.',
  },
  ordersQueue: { ar: 'طلبات قيد التحقق', en: 'Reservation Queue' },
  verify: { ar: 'توثيق', en: 'Verify' },
  reject: { ar: 'رفض', en: 'Reject' },
  noOrders: { ar: 'لا توجد طلبات بعد', en: 'No reservations yet' },
  component: { ar: 'المكوّن', en: 'Component' },
  composition: { ar: 'التركيب المادي', en: 'Material Composition' },
  weight: { ar: 'الوزن/GSM', en: 'Weight/GSM' },
  supplier: { ar: 'مواصفات المورّد', en: 'Supplier Spec' },
  pantone: { ar: 'رمز بانتون', en: 'Pantone Code' },
  material: { ar: 'القماش/الخامة', en: 'Fabric/Material' },
  leatherThickness: { ar: 'سماكة الجلد (مم)', en: 'Leather Thickness (mm)' },
  tanning: { ar: 'نوع الدباغة', en: 'Tanning Type' },
  reinforcement: { ar: 'التعزيز', en: 'Reinforcement' },
  hardware: { ar: 'مواصفات الإكسسوار', en: 'Hardware Spec' },
  stressPoints: { ar: 'نقاط الإجهاد', en: 'Stress Points' },
} as const;

export type DictKey = keyof typeof dict;

export function t(key: DictKey, lang: Lang): string {
  return dict[key][lang];
}

export function categoryLabel(cat: Category, lang: Lang): string {
  const labels: Record<Category, { ar: string; en: string }> = {
    'modest-abayas': { ar: 'أزياء محتشمة وعبايات', en: 'Modest & Abayas' },
    outerwear: { ar: 'معاطف', en: 'Outerwear' },
    streetwear: { ar: 'ملابس شارع', en: 'Streetwear' },
    eveningwear: { ar: 'أزياء سواريه', en: 'Eveningwear' },
    activewear: { ar: 'ملابس رياضية', en: 'Activewear' },
    'bags-leather': { ar: 'حقائب وجلود', en: 'Bags & Leather Goods' },
  };
  return labels[cat][lang];
}

export function seasonLabel(s: Season): string {
  return s === 'RAMADAN_EID' ? 'Ramadan/Eid' : s;
}

export function statusLabel(s: DesignStatus, lang: Lang): string {
  if (s === 'available') return t('available', lang);
  if (s === 'pending') return t('pending', lang);
  return t('sold', lang);
}

export function paymentLabel(p: PaymentMethod, lang: Lang): string {
  if (p === 'wire_transfer') return t('payWire', lang);
  if (p === 'whatsapp_reservation') return t('payWhatsapp', lang);
  return t('paySham', lang);
}

export function formatUsd(amount: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(amount);
}
