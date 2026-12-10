/**
 * Clinic Dashboard (لوحة العيادة). Structurally mirrored by `en/index.ts`
 * (`clinicDashboard`).
 */
const clinicDashboard = {
  title: 'لوحة العيادة',
  loading: 'جاري تحميل بيانات العيادة...',
  notAvailableTitle: 'لوحة العيادة غير متاحة',
  notAvailableBody: 'لا تملك صلاحية الوصول إلى لوحة هذه العيادة.',
  backToList: 'العودة إلى مؤسساتي',
  pendingTitle: 'العيادة قيد المراجعة',
  pendingBody:
    'طلب تسجيل العيادة بانتظار اعتماد الإدارة. لا يمكن لمالك العيادة أو موظفيها استخدام لوحة العيادة حتى تتم الموافقة.',
  openProfile: 'عرض ملف العيادة',
  inactiveTitle: 'العيادة غير نشطة',
  inactiveBody: 'لا يمكن استخدام لوحة العيادة لأن العيادة غير نشطة حالياً.',
  expiredTitle: 'انتهى اشتراك العيادة',
  expiredBody:
    'لا يمكن لمالك العيادة ولا لأطبائها وموظفيها استخدام لوحة العيادة أو إدارة الحيوانات والسجلات والمواعيد والمحادثات حتى يتم تجديد الاشتراك. طلب التجديد متاح لمالك العيادة فقط.',
  renewCta: 'طلب تجديد الاشتراك',
  contactAdminCta: 'التواصل مع الإدارة',
  /** Staff / vets (non-owners) of an expired or inactive clinic. */
  staffRestrictionHint:
    'لا يمكنك الوصول إلى بيانات هذه العيادة حالياً. تواصل مع مالك العيادة لتجديد الاشتراك، أو راسل الإدارة عبر «تواصل معنا». تعود الصلاحية تلقائياً بعد التجديد.',
  contactSupportCta: 'تواصل معنا',
  stats: {
    activeAnimals: 'الحيوانات',
    followers: 'المتابعون',
    rating: 'التقييم',
    breeders: 'المربون',
    fields: 'الحقول',
  },
  search: {
    placeholder: 'رقم المعرف أو اسم الحيوان أو اسم المالك أو هاتفه',
    scan: 'مسح الباركود',
    results: 'نتائج البحث',
    clear: 'مسح البحث',
    noResults: 'لم يتم العثور على نتائج مطابقة',
    title: 'البحث عن حيوان',
    hint: 'ابحث في حيوانات العيادة بالاسم أو السلالة أو رقم المعرف أو اسم المالك أو هاتفه. لفتح حيوان جديد أدخل رقم المعرف المختصر أو امسح رمز QR.',
    searching: 'جارٍ البحث…',
    resultsCount: '{{count}} نتيجة',
    resultsCount_other: '{{count}} نتيجة',
    noResultsHint: 'جرّب كلمة أخرى أو امسح رمز QR الخاص بالحيوان.',
    /** Unknown / inaccessible pet ID (client-specified wording). */
    notFound: 'دي',
  },
  today: {
    title: 'إحصائيات اليوم',
    medicalRecords: 'سجلات اليوم',
    vaccinationsDue: 'تطعيمات اليوم',
    appointments: 'مواعيد اليوم',
    visitors: 'المراجعون اليوم',
    reminders: 'تذكيرات اليوم',
    pendingRequests: 'طلبات بانتظار الرد',
  },
  recent: {
    title: 'الحيوانات الأخيرة',
    viewAll: 'عرض الكل',
    empty: 'لم تعمل العيادة على أي حيوان بعد',
    emptyHint: 'افتح ملف حيوان برقم المعرف أو رمز QR، وسيظهر هنا بعد أول إضافة من العيادة.',
  },
  groups: {
    medical: 'الإدارة الطبية',
    store: 'المتجر والطلبات',
    services: 'الخدمات والتواصل',
    management: 'إدارة العيادة',
  },
  quick: {
    title: 'الوصول السريع',
    breeders: 'المربون',
    fields: 'الحقول',
    animals: 'جميع الحيوانات',
    openPet: 'فتح حيوان برقم المعرف',
    appointments: 'المواعيد',
    conversations: 'المحادثات',
    broadcast: 'إرسال رسالة للمتابعين',
    followers: 'المتابعون',
    quickReview: 'مراجعة سريعة',
    fullExam: 'فحص كامل',
    vaccinations: 'التطعيمات',
    reminders: 'التذكيرات',
    broadcastVisitors: 'إرسال رسالة للمراجعين',
    quickReviewSettings: 'إعدادات المراجعة السريعة',
    clientLabs: 'التحاليل',
    medicalAlerts: 'التنبيهات الطبية',
    pendingBadge: '{{count}} طلب بانتظار الرد',
    unreadBadge: '{{count}} رسالة غير مقروءة',
  },
  settings: {
    title: 'الإعدادات السريعة',
    members: 'إدارة المستخدمين والأطباء',
    veterinarians: 'الأطباء',
    supervisors: 'المشرفون',
    employees: 'الموظفون',
    followers: 'المتابعون',
    editProfile: 'إعدادات العيادة',
    profile: 'ملف العيادة',
    reviews: 'التقييمات والمراجعات',
  },
  noManageAccess: 'لا تملك صلاحيات إدارة إضافية في هذه العيادة.',
};

export default clinicDashboard;
