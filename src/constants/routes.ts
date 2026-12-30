/**
 * Centralised route hrefs for Expo Router. Import these instead of writing path
 * string literals in components, so a route move is one edit. Kept deep-link
 * compatible (§30) — every value is a resolvable absolute path.
 */
export const Routes = {
  authWelcome: '/(auth)/welcome',
  authSignIn: '/(auth)/sign-in',
  /** Forgot password → emailed code → new password. `?email=` pre-fills step 1. */
  authForgotPassword: '/(auth)/forgot-password',
  authAccountType: '/(auth)/account-type',
  authRegister: '/(auth)/register',
  authRegisterVeterinarian: '/(auth)/register-veterinarian',
  /** Mandatory email-verification step, between registration and `authRegisterSuccess`. `AuthRedirector` also routes here on its own whenever `status === 'pending-verification'`. */
  authVerifyEmail: '/(auth)/verify-email',
  authRegisterSuccess: '/(auth)/register-success',
  /** The only screen a veterinarian-registered account sees until an admin approves it. `AuthRedirector` pins `status === 'pending-approval'` here. */
  authVeterinarianPending: '/(auth)/veterinarian-pending',
  /** "تواصل معنا" for a signed-out user (welcome / sign-in) — same screen as `contact`. */
  authContact: '/(auth)/contact',

  home: '/(app)/(tabs)',
  account: '/(app)/(tabs)/account',
  animals: '/(app)/(tabs)/animals',
  services: '/(app)/(tabs)/services',
  more: '/(app)/(tabs)/more',

  // Pets (Mobile Phase 3)
  pets: '/(app)/pets',
  /** Pet Owner discovery landing — banner + own-pet profiles + community entry cards. */
  petsLanding: '/(app)/pets/landing',
  petsCreate: '/(app)/pets/create',
  petDetail: (petId: string) => `/(app)/pets/${petId}` as const,
  petEdit: (petId: string) => `/(app)/pets/${petId}/edit` as const,

  // Animal ownership (Mobile Phase 12)
  petOwnership: (petId: string) => `/(app)/pets/${petId}/ownership` as const,
  /**
   * "My" transfer requests (sent/received) — the request/acceptance workflow
   * is the only way to transfer ownership. Navigate with a `petId` param
   * (`router.push({ pathname: Routes.petTransferRequests, params: { petId } })`)
   * to open straight into "propose a transfer" for that pet, preselected.
   */
  petTransferRequests: '/(app)/pets/transfer-requests',

  // Pet Owner view of clinic additions — read-only, owner-visible kinds only
  // (vaccinations + reminders). Clinic medical records are private: no owner route.
  petVaccinations: (petId: string) => `/(app)/pets/${petId}/vaccinations` as const,
  petVaccination: (petId: string, vaccinationId: string) =>
    `/(app)/pets/${petId}/vaccinations/${vaccinationId}` as const,
  /** Owner view of the pet's clinic reminders (read-only). */
  petReminders: (petId: string) => `/(app)/pets/${petId}/reminders` as const,
  /** Owner "العيادات" — clinics that added vaccinations / reminders for the pet. */
  petClinics: (petId: string) => `/(app)/pets/${petId}/clinics` as const,

  // Animal community — Adoption / Mating / Lost (Mobile Phase 8)
  publications: (kind: 'adoption' | 'mating' | 'lost') => `/(app)/publications/${kind}` as const,
  publicationsCreate: (kind: 'adoption' | 'mating' | 'lost') =>
    `/(app)/publications/${kind}/create` as const,
  publicationDetail: (kind: 'adoption' | 'mating' | 'lost', publicationId: string) =>
    `/(app)/publications/${kind}/${publicationId}` as const,
  petPublish: (petId: string, kind: 'adoption' | 'mating' | 'lost') =>
    `/(app)/pets/${petId}/publish/${kind}` as const,
  petPublication: (petId: string, publicationId: string) =>
    `/(app)/pets/${petId}/publications/${publicationId}` as const,

  // Content & Knowledge (Mobile Phase 11)
  contentHome: '/(app)/content',
  contentType: (type: 'articles' | 'books' | 'magazines') => `/(app)/content/${type}` as const,
  contentItem: (contentId: string) => `/(app)/content/item/${contentId}` as const,
  contentFile: (contentId: string, fileId: string) =>
    `/(app)/content/item/${contentId}/files/${fileId}` as const,

  // Veterinary Magazine — Veterinarian Home → "المجلة البيطرية" (type=MAGAZINE)
  veterinaryMagazineHome: '/(app)/veterinary-magazine',
  veterinaryMagazineArticle: (articleId: string) =>
    `/(app)/veterinary-magazine/${articleId}` as const,
  veterinaryMagazineCategory: (categoryId: string) =>
    `/(app)/veterinary-magazine/category/${categoryId}` as const,
  veterinaryMagazineSection: (mode: 'latest' | 'mostRead' | 'saved') =>
    `/(app)/veterinary-magazine/section/${mode}` as const,

  // Veterinary Books — Veterinarian Home → "الكتب البيطرية" (type=BOOK)
  veterinaryBooksHome: '/(app)/veterinary-books',
  veterinaryBooksDetail: (bookId: string) => `/(app)/veterinary-books/${bookId}` as const,
  veterinaryBooksCategory: (categoryId: string) =>
    `/(app)/veterinary-books/category/${categoryId}` as const,
  veterinaryBooksSection: (mode: 'all' | 'mostRead' | 'favorites') =>
    `/(app)/veterinary-books/section/${mode}` as const,

  // Veterinary content admin (Veterinarian interface — approved-vet CONTENT
  // supervisor or ADMIN, mirrors `/admin/content*`)
  adminVeterinaryContent: (type: 'MAGAZINE' | 'BOOK') =>
    `/(app)/admin/veterinary-content/${type}` as const,
  adminVeterinaryContentCreate: (type: 'MAGAZINE' | 'BOOK') =>
    `/(app)/admin/veterinary-content/${type}/create` as const,
  adminVeterinaryContentDetail: (type: 'MAGAZINE' | 'BOOK', contentId: string) =>
    `/(app)/admin/veterinary-content/${type}/${contentId}` as const,
  adminVeterinaryContentEdit: (type: 'MAGAZINE' | 'BOOK', contentId: string) =>
    `/(app)/admin/veterinary-content/${type}/${contentId}/edit` as const,
  adminVeterinaryContentCategories: '/(app)/admin/veterinary-content/categories',

  // Tips — أفضل النصائح (structured care advice from the content module)
  tips: '/(app)/tips',
  tip: (tipId: string) => `/(app)/tips/${tipId}` as const,

  // News — آخر الأخبار (general news items from the content module)
  news: '/(app)/news',
  newsDetail: (newsId: string) => `/(app)/news/${newsId}` as const,
  /** Home header global search. */
  search: '/(app)/search',

  // Poultry Farms (Home → "الدواجن والطيور")
  poultryFarms: '/(app)/poultry',
  poultryFarmCreate: '/(app)/poultry/create',
  /**
   * "See all" of the caller's farms of one species group — paginated list.
   * Push with `{ pathname: Routes.myFarms, params: { species: 'POULTRY' | 'SHEEP_CATTLE' } }`.
   */
  myFarms: '/(app)/farms',
  /** Market hub — gates to trader registration, or the 5 market/bourse/statistics entries. */
  marketHub: '/(app)/poultry/market-hub',
  poultryMarket: '/(app)/poultry/market',
  poultryMarketCreate: '/(app)/poultry/market/create',
  poultryMarketOffer: (offerId: string) => `/(app)/poultry/market/${offerId}` as const,
  eggMarket: '/(app)/poultry/egg-market',
  eggMarketCreate: '/(app)/poultry/egg-market/create',
  eggMarketOffer: (offerId: string) => `/(app)/poultry/egg-market/${offerId}` as const,
  hatcheryMarket: '/(app)/poultry/hatchery-market',
  hatcheryMarketCreate: '/(app)/poultry/hatchery-market/create',
  hatcheryMarketOffer: (offerId: string) => `/(app)/poultry/hatchery-market/${offerId}` as const,
  traderRegister: '/(app)/poultry/trader-register',
  poultryExchangeRates: '/(app)/poultry/exchange-rates',
  poultryExchangeRatesEntry: '/(app)/poultry/exchange-rates/entry',
  eggExchangeRates: '/(app)/poultry/egg-exchange-rates',
  eggExchangeRatesEntry: '/(app)/poultry/egg-exchange-rates/entry',
  marketStatistics: '/(app)/poultry/statistics',
  poultryFarmDetail: (organizationId: string) => `/(app)/poultry/${organizationId}` as const,
  /**
   * The species-correct farm dashboard: SHEEP → sheep, CATTLE → cattle,
   * anything else (POULTRY / MIXED / unknown) → the poultry dashboard.
   */
  farmDashboard: (organizationId: string, farmSpecies?: string | null) =>
    farmSpecies === 'SHEEP'
      ? (`/(app)/livestock/sheep/${organizationId}` as const)
      : farmSpecies === 'CATTLE'
        ? (`/(app)/livestock/cattle/${organizationId}` as const)
        : (`/(app)/poultry/${organizationId}` as const),
  /** Farm Settings — Info / Staff / Vets tabs (owner/admin only). */
  farmSettings: (organizationId: string) => `/(app)/poultry/${organizationId}/settings` as const,
  /** Farm Details management sub-pages (screens delivered with their own screenshots). */
  poultryFarmSection: (
    organizationId: string,
    section: 'treatments' | 'cases' | 'appointments' | 'expenses' | 'daily' | 'weekly',
  ) => `/(app)/poultry/${organizationId}/sections/${section}` as const,
  /** One item's read-only detail view within a farm management section. */
  poultryFarmSectionItem: (
    organizationId: string,
    section: 'treatments' | 'cases' | 'appointments' | 'expenses',
    itemId: string,
  ) => `/(app)/poultry/${organizationId}/sections/${section}/${itemId}` as const,
  /** Farm owner requests a subscription renewal once EXPIRED. */
  farmSubscriptionRenewal: (organizationId: string) =>
    `/(app)/poultry/${organizationId}/subscription-renewal` as const,

  // Sheep Farms & Cattle Farms (Home → "الأغنام والأبقار")
  sheepCattleFarms: '/(app)/livestock',
  sheepFarmCreate: '/(app)/livestock/sheep/create',
  cattleFarmCreate: '/(app)/livestock/cattle/create',
  sheepFarmDetail: (organizationId: string) => `/(app)/livestock/sheep/${organizationId}` as const,
  cattleFarmDetail: (organizationId: string) =>
    `/(app)/livestock/cattle/${organizationId}` as const,
  sheepBatches: (organizationId: string) =>
    `/(app)/livestock/sheep/${organizationId}/batches` as const,
  sheepBatchCreate: (organizationId: string) =>
    `/(app)/livestock/sheep/${organizationId}/batches/create` as const,
  sheepBatchDetail: (organizationId: string, batchId: string) =>
    `/(app)/livestock/sheep/${organizationId}/batches/${batchId}` as const,
  sheepBatchEdit: (organizationId: string, batchId: string) =>
    `/(app)/livestock/sheep/${organizationId}/batches/${batchId}/edit` as const,
  /** A previous (closed) batch's read-only history — weeks + daily records. */
  sheepBatchHistory: (organizationId: string, batchId: string) =>
    `/(app)/livestock/sheep/${organizationId}/batches/${batchId}/history` as const,
  cattleBatches: (organizationId: string) =>
    `/(app)/livestock/cattle/${organizationId}/batches` as const,
  cattleBatchCreate: (organizationId: string) =>
    `/(app)/livestock/cattle/${organizationId}/batches/create` as const,
  cattleBatchDetail: (organizationId: string, batchId: string) =>
    `/(app)/livestock/cattle/${organizationId}/batches/${batchId}` as const,
  cattleBatchEdit: (organizationId: string, batchId: string) =>
    `/(app)/livestock/cattle/${organizationId}/batches/${batchId}/edit` as const,
  cattleBatchHistory: (organizationId: string, batchId: string) =>
    `/(app)/livestock/cattle/${organizationId}/batches/${batchId}/history` as const,
  sheepFarmSection: (
    organizationId: string,
    section: 'treatments' | 'cases' | 'appointments' | 'expenses' | 'daily' | 'weekly',
  ) => `/(app)/livestock/sheep/${organizationId}/sections/${section}` as const,
  cattleFarmSection: (
    organizationId: string,
    section: 'treatments' | 'cases' | 'appointments' | 'expenses' | 'daily' | 'weekly',
  ) => `/(app)/livestock/cattle/${organizationId}/sections/${section}` as const,
  /** One item's detail within a sheep / cattle farm management section. */
  sheepFarmSectionItem: (
    organizationId: string,
    section: 'treatments' | 'cases' | 'appointments' | 'expenses',
    itemId: string,
  ) => `/(app)/livestock/sheep/${organizationId}/sections/${section}/${itemId}` as const,
  cattleFarmSectionItem: (
    organizationId: string,
    section: 'treatments' | 'cases' | 'appointments' | 'expenses',
    itemId: string,
  ) => `/(app)/livestock/cattle/${organizationId}/sections/${section}/${itemId}` as const,

  // Pet Owners Store — consumer storefront (3rd bottom tab in Pet Owner mode)
  petOwnerStore: '/(app)/pet-owner-store',
  petOwnerStoreProducts: '/(app)/pet-owner-store/products',
  petOwnerStoreProduct: (productId: string) =>
    `/(app)/pet-owner-store/products/${productId}` as const,
  petOwnerStoreCart: '/(app)/pet-owner-store/cart',
  petOwnerStoreCheckout: '/(app)/pet-owner-store/checkout',
  petOwnerStoreOrders: '/(app)/pet-owner-store/orders',
  petOwnerStoreOrder: (orderId: string) => `/(app)/pet-owner-store/orders/${orderId}` as const,

  // Veterinarian Store — consumer storefront (3rd bottom tab in Veterinarian mode)
  veterinarianStore: '/(app)/veterinarian-store',
  veterinarianStoreProducts: '/(app)/veterinarian-store/products',
  veterinarianStoreProduct: (productId: string) =>
    `/(app)/veterinarian-store/products/${productId}` as const,
  veterinarianStoreCart: '/(app)/veterinarian-store/cart',
  veterinarianStoreCheckout: '/(app)/veterinarian-store/checkout',
  veterinarianStoreOrders: '/(app)/veterinarian-store/orders',
  veterinarianStoreOrder: (orderId: string) =>
    `/(app)/veterinarian-store/orders/${orderId}` as const,

  // Clinic Store + Veterinary Office Store — per-organization carts & orders.
  orgStoreCart: (organizationId: string) =>
    `/(app)/organization-store/${organizationId}/cart` as const,
  orgStoreCheckout: (organizationId: string) =>
    `/(app)/organization-store/${organizationId}/checkout` as const,
  /** The customer's clinic / office orders (all stores). */
  orgStoreOrders: '/(app)/organization-store/orders',
  orgStoreOrder: (orderId: string) => `/(app)/organization-store/orders/${orderId}` as const,
  /** Seller side — a clinic's / office's incoming orders. */
  orgStoreIncomingOrders: (organizationId: string) =>
    `/(app)/organization-store/${organizationId}/incoming-orders` as const,
  orgStoreIncomingOrder: (organizationId: string, orderId: string) =>
    `/(app)/organization-store/${organizationId}/incoming-orders/${orderId}` as const,
  /** Owner picks store supervisors among the staff. */
  orgStoreSupervisors: (organizationId: string) =>
    `/(app)/organization-store/${organizationId}/supervisors` as const,

  // Notifications inbox (Mobile Phase 15)
  notifications: '/(app)/notifications',
  /** One notification's details (sender, title, message, date, related link). */
  notificationDetail: (notificationId: string) => `/(app)/notifications/${notificationId}` as const,

  // Clinic appointments — Pet Owner ↔ Clinic booking ("حجز موعد")
  /** The authenticated Pet Owner's appointment list. */
  petOwnerAppointments: '/(app)/clinic-appointments',
  petOwnerAppointment: (appointmentId: string) =>
    `/(app)/clinic-appointments/${appointmentId}` as const,
  /** Booking screen, opened from a Clinic Details screen. */
  clinicBookAppointment: (organizationId: string) =>
    `/(app)/clinic-appointments/book/${organizationId}` as const,

  // Chat — Pet Owner ↔ Clinic / Farm Owner ↔ member (Final Completion phase)
  chat: '/(app)/chat',
  chatThread: (conversationId: string) => `/(app)/chat/${conversationId}` as const,

  // Consultations & Inquiries + Support Messages ("تواصل معنا") (Mobile Phase 13)
  support: (kind: 'consultations' | 'inquiries' | 'support-messages') =>
    `/(app)/support/${kind}` as const,
  supportCreate: (kind: 'consultations' | 'inquiries' | 'support-messages') =>
    `/(app)/support/${kind}/create` as const,
  supportManage: (kind: 'consultations' | 'inquiries' | 'support-messages') =>
    `/(app)/support/${kind}/manage` as const,
  supportThread: (kind: 'consultations' | 'inquiries' | 'support-messages', threadId: string) =>
    `/(app)/support/${kind}/${threadId}` as const,

  // Settings & Contact ("الإعدادات" / "تواصل معنا")
  settings: '/(app)/settings',
  settingsAbout: '/(app)/settings/about',
  /** Profile sub-pages (reached from the Account tab's "إدارة حسابي" grid). */
  profileEdit: '/(app)/profile/edit',
  profileDocuments: '/(app)/profile/documents',
  profileAds: '/(app)/profile/ads',
  /** "الخصوصية والأمان". */
  settingsPrivacy: '/(app)/settings/privacy',
  /** "تغيير كلمة المرور". */
  settingsChangePassword: '/(app)/settings/change-password',
  /** "حذف الحساب" (Play account-deletion requirement). */
  settingsDeleteAccount: '/(app)/settings/delete-account',
  /** "المستخدمون المحظورون". */
  settingsBlockedUsers: '/(app)/settings/blocked-users',
  contact: '/(app)/contact',

  // Veterinary Services marketplace ("الخدمات")
  vetServices: '/(app)/vet-services',
  vetServiceListings: '/(app)/vet-services/listings',
  vetServiceListing: (listingId: string) => `/(app)/vet-services/listings/${listingId}` as const,
  vetServiceListingNew: '/(app)/vet-services/listings/new',
  vetServiceListingRequest: (listingId: string) =>
    `/(app)/vet-services/listings/${listingId}/request` as const,
  vetServiceRequests: '/(app)/vet-services/requests',
  vetServiceRequest: (requestId: string) => `/(app)/vet-services/requests/${requestId}` as const,
  vetServiceRequestNew: '/(app)/vet-services/requests/new',
  vetServiceOfferNew: (requestId: string) =>
    `/(app)/vet-services/requests/${requestId}/offer` as const,
  vetServiceMy: '/(app)/vet-services/my',
  vetServiceMyRequests: '/(app)/vet-services/my-requests',
  vetServiceDeal: (conversationId: string) =>
    `/(app)/vet-services/deals/${conversationId}` as const,
  vetServiceEngagement: (kind: 'offer' | 'listing-request', engagementId: string) =>
    `/(app)/vet-services/engagements/${kind}/${engagementId}` as const,

  // Veterinarian Jobs / Careers ("الوظائف البيطرية")
  vetJobs: '/(app)/vet-jobs',
  vetJobOffers: '/(app)/vet-jobs/offers',
  vetJobOffer: (offerId: string) => `/(app)/vet-jobs/offers/${offerId}` as const,
  vetJobOfferNew: '/(app)/vet-jobs/offers/new',
  vetJobOfferEdit: (offerId: string) => `/(app)/vet-jobs/offers/${offerId}/edit` as const,
  vetJobOfferApply: (offerId: string) => `/(app)/vet-jobs/offers/${offerId}/apply` as const,
  vetJobOfferApplicants: (offerId: string) =>
    `/(app)/vet-jobs/offers/${offerId}/applicants` as const,
  vetJobSeekers: '/(app)/vet-jobs/seekers',
  vetJobSeeker: (seekerId: string) => `/(app)/vet-jobs/seekers/${seekerId}` as const,
  vetJobSeekerProfileNew: '/(app)/vet-jobs/seekers/new',
  vetJobSeekerProfileEdit: '/(app)/vet-jobs/seekers/mine/edit',
  vetJobMy: '/(app)/vet-jobs/my',

  // Veterinarian Courses & Seminars ("الدورات والندوات")
  vetCourses: '/(app)/vet-courses',
  vetCourse: (courseId: string) => `/(app)/vet-courses/${courseId}` as const,
  vetCourseNew: '/(app)/vet-courses/new',
  vetCourseEdit: (courseId: string) => `/(app)/vet-courses/${courseId}/edit` as const,
  vetCourseRegister: (courseId: string) => `/(app)/vet-courses/${courseId}/register` as const,
  vetCourseMy: '/(app)/vet-courses/my',

  // Veterinary Syndicates / Unions ("نقابة الأطباء البيطريين")
  syndicates: '/(app)/syndicates',
  syndicateMain: (organizationId: string) => `/(app)/syndicates/${organizationId}` as const,
  syndicateBranches: (organizationId: string) =>
    `/(app)/syndicates/${organizationId}/branches` as const,
  syndicateAnnouncements: (organizationId: string) =>
    `/(app)/syndicates/${organizationId}/announcements` as const,
  syndicateAnnouncementNew: (organizationId: string) =>
    `/(app)/syndicates/${organizationId}/announcements/new` as const,
  syndicateAnnouncementDetails: (id: string) => `/(app)/syndicates/announcements/${id}` as const,
  syndicateAnnouncementEdit: (organizationId: string, id: string) =>
    `/(app)/syndicates/${organizationId}/announcements/${id}/edit` as const,
  syndicateInquiry: (organizationId: string) =>
    `/(app)/syndicates/${organizationId}/inquiry` as const,
  syndicateSubmissions: (organizationId: string) =>
    `/(app)/syndicates/${organizationId}/submissions` as const,
  syndicateMembers: (organizationId: string) =>
    `/(app)/syndicates/${organizationId}/members` as const,
  syndicateMembersBroadcast: (organizationId: string) =>
    `/(app)/syndicates/${organizationId}/members/broadcast` as const,
  syndicateEdit: (organizationId: string) => `/(app)/syndicates/${organizationId}/edit` as const,
  syndicateServicesEdit: (organizationId: string) =>
    `/(app)/syndicates/${organizationId}/services` as const,
  /** "تعديل محتوى الصفحة" of one content-page service (sections + items). */
  syndicateServiceContentEdit: (organizationId: string, serviceKey: string) =>
    `/(app)/syndicates/${organizationId}/service-content?serviceKey=${serviceKey}` as const,
  syndicateAdminNew: (organizationId: string) =>
    `/(app)/syndicates/${organizationId}/admins/new` as const,
  syndicateMy: '/(app)/syndicates/my',
  syndicateIdRequirements: '/(app)/syndicates/id-requirements',
  syndicateOfficeLicenses: '/(app)/syndicates/office-licenses',
  syndicateLegalSupport: '/(app)/syndicates/legal-support',

  // Global Chat — public discussion rooms ("الدردشة العامة"). A room is a
  // CHAT_ROOM organization; its thread reuses the existing `/chat` message
  // screens' components, not its routes (a room needs its own thread route so
  // it can show a room header + pinned message + member roster, not a 1:1
  // conversation header).
  globalChat: '/(app)/global-chat',
  globalChatRoom: (organizationId: string) => `/(app)/global-chat/${organizationId}` as const,
  globalChatRoomThread: (organizationId: string) =>
    `/(app)/global-chat/${organizationId}/thread` as const,
  globalChatRoomEditRules: (organizationId: string) =>
    `/(app)/global-chat/${organizationId}/rules-edit` as const,
  /** Push with `{ pathname: Routes.globalChatReport, params: { targetType, targetId } }`. */
  globalChatReport: '/(app)/global-chat/report',

  // Veterinarian & Organizations (Mobile Phase 4)
  veterinarian: '/(app)/veterinarian',
  veterinarianApply: '/(app)/veterinarian/apply',
  veterinarianJoinFarm: '/(app)/veterinarian/join-farm',
  organizations: '/(app)/organizations',
  organizationsCreate: '/(app)/organizations/create',
  organizationRegisterClinic: '/(app)/organizations/register-clinic',
  organizationRegisterOffice: '/(app)/organizations/register-office',
  organizationsDiscover: '/(app)/organizations/discover',
  organizationDiscoverDetail: (organizationId: string) =>
    `/(app)/organizations/discover/${organizationId}` as const,
  // Veterinary Offices — public browse (Veterinarian Home → "المكاتب البيطرية").
  veterinaryOffices: '/(app)/veterinary-offices',
  veterinaryOfficeDetail: (officeId: string) => `/(app)/veterinary-offices/${officeId}` as const,
  /** Product search across every veterinary office. */
  veterinaryOfficeProductSearch: '/(app)/veterinary-offices/products-search',
  /** Ratings & reviews of a clinic / veterinary office (any reviewable organization). */
  organizationReviews: (organizationId: string) =>
    `/(app)/organization-reviews/${organizationId}` as const,
  veterinaryOfficeProducts: (officeId: string) =>
    `/(app)/veterinary-offices/${officeId}/products` as const,
  veterinaryOfficeProductDetail: (officeId: string, productId: string) =>
    `/(app)/veterinary-offices/${officeId}/products/${productId}` as const,
  organizationDetail: (organizationId: string) => `/(app)/organizations/${organizationId}` as const,
  organizationEdit: (organizationId: string) =>
    `/(app)/organizations/${organizationId}/edit` as const,
  organizationMembers: (organizationId: string) =>
    `/(app)/organizations/${organizationId}/members` as const,
  organizationMembersAdd: (organizationId: string) =>
    `/(app)/organizations/${organizationId}/members/add` as const,
  organizationSupervisors: (organizationId: string) =>
    `/(app)/organizations/${organizationId}/supervisors` as const,
  organizationSupervisorsAssign: (organizationId: string) =>
    `/(app)/organizations/${organizationId}/supervisors/assign` as const,
  /** Unified Employees page (clinic + veterinary office dashboards). */
  organizationEmployees: (organizationId: string) =>
    `/(app)/organizations/${organizationId}/employees` as const,
  organizationEmployeesAdd: (organizationId: string) =>
    `/(app)/organizations/${organizationId}/employees/add` as const,
  /** Dashboard "Followers" page (clinic + veterinary office). */
  organizationFollowers: (organizationId: string) =>
    `/(app)/organizations/${organizationId}/followers` as const,

  // Organization Animals (Mobile Phase 5)
  organizationAnimals: (organizationId: string) =>
    `/(app)/organizations/${organizationId}/animals` as const,
  /** Open a pet by its short public ID / QR (no link is created). */
  organizationAnimalsOpen: (organizationId: string) =>
    `/(app)/organizations/${organizationId}/animals/open` as const,
  organizationAnimalDetail: (organizationId: string, animalId: string) =>
    `/(app)/organizations/${organizationId}/animals/${animalId}` as const,

  // Organization operations — Farm poultry (Mobile Phase 7)
  organizationPoultry: (organizationId: string) =>
    `/(app)/organizations/${organizationId}/poultry` as const,
  organizationPoultryCreate: (organizationId: string) =>
    `/(app)/organizations/${organizationId}/poultry/create` as const,
  organizationPoultryFlock: (organizationId: string, flockId: string) =>
    `/(app)/organizations/${organizationId}/poultry/${flockId}` as const,
  organizationPoultryFlockEdit: (organizationId: string, flockId: string) =>
    `/(app)/organizations/${organizationId}/poultry/${flockId}/edit` as const,
  /** A previous (closed) batch's read-only history — weeks + daily records. */
  organizationPoultryFlockHistory: (organizationId: string, flockId: string) =>
    `/(app)/organizations/${organizationId}/poultry/${flockId}/history` as const,

  // Organization operations — Veterinary Store products (Mobile Phase 10)
  organizationStoreProducts: (organizationId: string) =>
    `/(app)/organizations/${organizationId}/store-products` as const,
  organizationStoreProductCreate: (organizationId: string) =>
    `/(app)/organizations/${organizationId}/store-products/create` as const,
  organizationStoreProduct: (organizationId: string, productId: string) =>
    `/(app)/organizations/${organizationId}/store-products/${productId}` as const,
  organizationStoreProductEdit: (organizationId: string, productId: string) =>
    `/(app)/organizations/${organizationId}/store-products/${productId}/edit` as const,

  // Organization operations — Veterinary Office products (own catalog, own table)
  organizationOfficeProducts: (organizationId: string) =>
    `/(app)/organizations/${organizationId}/office-products` as const,
  organizationOfficeProductCreate: (organizationId: string) =>
    `/(app)/organizations/${organizationId}/office-products/create` as const,
  organizationOfficeProduct: (organizationId: string, productId: string) =>
    `/(app)/organizations/${organizationId}/office-products/${productId}` as const,
  organizationOfficeProductEdit: (organizationId: string, productId: string) =>
    `/(app)/organizations/${organizationId}/office-products/${productId}/edit` as const,

  // Generalized subscription renewal (VETERINARY_OFFICE / CLINIC) — Farm keeps its
  // own separate `farmSubscriptionRenewal` route/screen, untouched.
  organizationSubscriptionRenewal: (organizationId: string) =>
    `/(app)/organizations/${organizationId}/subscription-renewal` as const,

  // Veterinary Office Dashboard — its own 5-tab shell, entered via "دخول لوحة التحكم".
  // --- Clinic Dashboard (لوحة العيادة) — the CLINIC card's destination ---
  clinicDashboard: (organizationId: string) => `/(app)/clinic-dashboard/${organizationId}` as const,
  clinicDashboardAppointments: (organizationId: string) =>
    `/(app)/clinic-dashboard/${organizationId}/appointments` as const,
  /** Clinic-created appointment (legacy createAppointment); optional `?animalId=`. */
  clinicDashboardAppointmentNew: (organizationId: string) =>
    `/(app)/clinic-dashboard/${organizationId}/appointments-new` as const,
  clinicDashboardConversations: (organizationId: string) =>
    `/(app)/clinic-dashboard/${organizationId}/conversations` as const,
  clinicDashboardBroadcast: (organizationId: string) =>
    `/(app)/clinic-dashboard/${organizationId}/broadcast` as const,
  /** V36 "إدارة المنشورات" (owner / `organization.post.manage`). */
  clinicDashboardPosts: (organizationId: string) =>
    `/(app)/clinic-dashboard/${organizationId}/posts` as const,
  /** A clinic's public post feed ("عرض الكل" on the clinic profile). */
  clinicPosts: (organizationId: string) => `/(app)/clinic-posts/${organizationId}` as const,
  clinicPost: (organizationId: string, postId: string) =>
    `/(app)/clinic-posts/${organizationId}/${postId}` as const,
  vetOfficeDashboard: (organizationId: string) =>
    `/(app)/vet-office-dashboard/${organizationId}` as const,
  vetOfficeDashboardProducts: (organizationId: string) =>
    `/(app)/vet-office-dashboard/${organizationId}/products` as const,
  vetOfficeDashboardHiddenProducts: (organizationId: string) =>
    `/(app)/vet-office-dashboard/${organizationId}/hidden-products` as const,
  vetOfficeDashboardBroadcast: (organizationId: string) =>
    `/(app)/vet-office-dashboard/${organizationId}/broadcast` as const,
  vetOfficeDashboardConversations: (organizationId: string) =>
    `/(app)/vet-office-dashboard/${organizationId}/conversations` as const,
  vetOfficeDashboardOrders: (organizationId: string) =>
    `/(app)/vet-office-dashboard/${organizationId}/orders` as const,
  vetOfficeDashboardReports: (organizationId: string) =>
    `/(app)/vet-office-dashboard/${organizationId}/reports` as const,

  // Clinic veterinary care — Medical Records & Vaccinations (Mobile Phase 6)
  orgAnimalMedicalRecords: (organizationId: string, animalId: string) =>
    `/(app)/organizations/${organizationId}/animals/${animalId}/medical-records` as const,
  orgAnimalMedicalRecordCreate: (organizationId: string, animalId: string) =>
    `/(app)/organizations/${organizationId}/animals/${animalId}/medical-records/create` as const,
  orgAnimalMedicalRecord: (organizationId: string, animalId: string, recordId: string) =>
    `/(app)/organizations/${organizationId}/animals/${animalId}/medical-records/${recordId}` as const,
  orgAnimalMedicalRecordEdit: (organizationId: string, animalId: string, recordId: string) =>
    `/(app)/organizations/${organizationId}/animals/${animalId}/medical-records/${recordId}/edit` as const,
  orgAnimalVaccinations: (organizationId: string, animalId: string) =>
    `/(app)/organizations/${organizationId}/animals/${animalId}/vaccinations` as const,
  orgAnimalVaccinationCreate: (organizationId: string, animalId: string) =>
    `/(app)/organizations/${organizationId}/animals/${animalId}/vaccinations/create` as const,
  orgAnimalVaccination: (organizationId: string, animalId: string, vaccinationId: string) =>
    `/(app)/organizations/${organizationId}/animals/${animalId}/vaccinations/${vaccinationId}` as const,
  orgAnimalVaccinationEdit: (organizationId: string, animalId: string, vaccinationId: string) =>
    `/(app)/organizations/${organizationId}/animals/${animalId}/vaccinations/${vaccinationId}/edit` as const,
  orgAnimalReminders: (organizationId: string, animalId: string) =>
    `/(app)/organizations/${organizationId}/animals/${animalId}/reminders` as const,
  orgAnimalReminderCreate: (organizationId: string, animalId: string) =>
    `/(app)/organizations/${organizationId}/animals/${animalId}/reminders/create` as const,
  orgAnimalReminderEdit: (organizationId: string, animalId: string, reminderId: string) =>
    `/(app)/organizations/${organizationId}/animals/${animalId}/reminders/${reminderId}/edit` as const,
  /** Legacy "مراجعة سريعة" — `animalId` optional (pick the animal first). */
  clinicQuickReview: (organizationId: string) =>
    `/(app)/clinic-dashboard/${organizationId}/quick-review` as const,
  clinicQuickReviewSettings: (organizationId: string) =>
    `/(app)/clinic-dashboard/${organizationId}/quick-review-settings` as const,
  /** Legacy "فحص كامل" entry without a pre-selected animal. */
  clinicFullExam: (organizationId: string) =>
    `/(app)/clinic-dashboard/${organizationId}/full-exam` as const,
  clinicVaccinations: (organizationId: string) =>
    `/(app)/clinic-dashboard/${organizationId}/vaccinations` as const,
  /** V36 breeders / fields list (`kind` = BREEDER | FIELD). */
  clinicClients: (organizationId: string, kind: 'BREEDER' | 'FIELD') =>
    `/(app)/clinic-dashboard/${organizationId}/clients?kind=${kind}` as const,
  clinicClientDetail: (organizationId: string, clientId: string) =>
    `/(app)/clinic-dashboard/${organizationId}/clients/${clientId}` as const,
  clinicClientSettings: (organizationId: string, kind: 'BREEDER' | 'FIELD', clientId?: string) =>
    `/(app)/clinic-dashboard/${organizationId}/clients/settings?kind=${kind}${clientId ? `&clientId=${clientId}` : ''}` as const,
  /** Client side: "عياداتي" (breeder) / "عيادات الحقل" (farm owner). */
  myClinics: (kind: 'BREEDER' | 'FIELD', farmId?: string) =>
    `/(app)/my-clinics?kind=${kind}${farmId ? `&farmId=${farmId}` : ''}` as const,
  myClinicRelation: (relationId: string) => `/(app)/my-clinics/${relationId}` as const,
  /** Part 2 — one record section of a breeder / field (clinic side). */
  clinicClientRecords: (organizationId: string, clientId: string, section: string) =>
    `/(app)/clinic-dashboard/${organizationId}/clients/records?clientId=${clientId}&section=${section}` as const,
  /** Part 2 — the clinic-wide "التحاليل" (breeders + fields). */
  clinicClientLabs: (organizationId: string) =>
    `/(app)/clinic-dashboard/${organizationId}/labs` as const,
  /** Part 2 — "التنبيهات الطبية" (breeder / field appointments + reminders, 7 days). */
  clinicMedicalAlerts: (organizationId: string) =>
    `/(app)/clinic-dashboard/${organizationId}/medical-alerts` as const,
  /** Part 2 — the client's read-only view of one shared record section. */
  myClinicRecords: (relationId: string, section: string) =>
    `/(app)/my-clinics/records?relationId=${relationId}&section=${section}` as const,
  /** Client accounts — "الديون" page of a clinic / office (debtors + total). */
  orgDebts: (organizationId: string) => `/(app)/org-accounts/${organizationId}` as const,
  /** "تسديد دين" — the debts page with the payment form open. */
  orgDebtsPay: (organizationId: string) => `/(app)/org-accounts/${organizationId}?pay=1` as const,
  orgClientAccount: (organizationId: string, clientId: string, action?: 'pay' | 'charge') =>
    `/(app)/org-accounts/${organizationId}/${clientId}${action ? `?action=${action}` : ''}` as const,
  orgClientLedger: (organizationId: string, clientId: string) =>
    `/(app)/org-accounts/${organizationId}/ledger?clientId=${clientId}` as const,
  orgClientStatement: (organizationId: string, clientId: string) =>
    `/(app)/org-accounts/${organizationId}/statement?clientId=${clientId}` as const,
  /** Inventory & sales (slice A) — "المواد والمخزون", "بيع جديد", "الوصولات", "المرتجعات". */
  orgItems: (organizationId: string, status?: 'alerts' | 'archived') =>
    `/(app)/org-sales/${organizationId}/items${status ? `?status=${status}` : ''}` as const,
  orgItemNew: (organizationId: string) => `/(app)/org-sales/${organizationId}/items/new` as const,
  orgItem: (organizationId: string, itemId: string) =>
    `/(app)/org-sales/${organizationId}/items/${itemId}` as const,
  orgItemEdit: (organizationId: string, itemId: string) =>
    `/(app)/org-sales/${organizationId}/items/edit?itemId=${itemId}` as const,
  /** `editReceiptId` = "تعديل الوصل": the form opens prefilled and saves a corrected receipt. */
  orgNewSale: (
    organizationId: string,
    opts: { clientId?: string; itemId?: string; editReceiptId?: string } = {},
  ) => {
    const q = [
      opts.clientId ? `clientId=${opts.clientId}` : '',
      opts.itemId ? `itemId=${opts.itemId}` : '',
      opts.editReceiptId ? `editReceiptId=${opts.editReceiptId}` : '',
    ]
      .filter(Boolean)
      .join('&');
    return `/(app)/org-sales/${organizationId}/new${q ? `?${q}` : ''}` as const;
  },
  orgReceipts: (organizationId: string, clientId?: string) =>
    `/(app)/org-sales/${organizationId}${clientId ? `?clientId=${clientId}` : ''}` as const,
  orgReceipt: (organizationId: string, receiptId: string, action?: 'return') =>
    `/(app)/org-sales/${organizationId}/receipt?receiptId=${receiptId}${action ? `&action=${action}` : ''}` as const,
  orgReturns: (organizationId: string) => `/(app)/org-sales/${organizationId}/returns` as const,
  /** Finance (slice B) — purchases, suppliers, expenses, reports, alerts. */
  orgPurchases: (organizationId: string, supplierId?: string) =>
    `/(app)/org-finance/${organizationId}/purchases${supplierId ? `?supplierId=${supplierId}` : ''}` as const,
  orgNewPurchase: (organizationId: string, supplierId?: string) =>
    `/(app)/org-finance/${organizationId}/purchase-new${supplierId ? `?supplierId=${supplierId}` : ''}` as const,
  orgPurchase: (organizationId: string, purchaseId: string) =>
    `/(app)/org-finance/${organizationId}/purchase?purchaseId=${purchaseId}` as const,
  orgSuppliers: (organizationId: string) =>
    `/(app)/org-finance/${organizationId}/suppliers` as const,
  orgSupplier: (organizationId: string, supplierId: string) =>
    `/(app)/org-finance/${organizationId}/supplier?supplierId=${supplierId}` as const,
  orgExpenses: (organizationId: string) => `/(app)/org-finance/${organizationId}/expenses` as const,
  orgReports: (organizationId: string) => `/(app)/org-finance/${organizationId}/reports` as const,
  orgAlerts: (organizationId: string) => `/(app)/org-finance/${organizationId}/alerts` as const,
  orgClientItems: (organizationId: string, clientId: string) =>
    `/(app)/org-sales/${organizationId}/client-items?clientId=${clientId}` as const,
  /** The client's own receipts with one clinic / office. */
  myReceipts: (relationId: string) => `/(app)/my-accounts/${relationId}/receipts` as const,
  /** "المواد" — the client's materials with one clinic / office. */
  myItems: (relationId: string) => `/(app)/my-accounts/${relationId}/items` as const,
  /** "الإشعارات" — the client's alerts from one clinic / office. */
  myRelationAlerts: (relationId: string) =>
    `/(app)/my-clinics/alerts?relationId=${relationId}` as const,
  /** "ملف العيادة / المكتب" — the seller's info as the client sees it. */
  myRelationInfo: (relationId: string) =>
    `/(app)/my-clinics/info?relationId=${relationId}` as const,
  /** Previous clinics / offices of one kind ("العيادات السابقة" / "المكاتب السابقة"). */
  myHerd: '/(app)/my-clinics/herd',
  myPreviousOrgs: (kind: 'BREEDER' | 'FIELD' | 'CUSTOMER', farmId?: string) =>
    `/(app)/my-clinics?kind=${kind}&previous=1${farmId ? `&farmId=${farmId}` : ''}` as const,
  /** The client's own account with one clinic / office. */
  myAccount: (relationId: string) => `/(app)/my-accounts/${relationId}` as const,
  myAccountPayments: (relationId: string) => `/(app)/my-accounts/${relationId}/payments` as const,
  myAccountStatement: (relationId: string) => `/(app)/my-accounts/${relationId}/statement` as const,
  /** V47 office customers ("الزبائن"). */
  officeCustomers: (organizationId: string, archived?: boolean) =>
    `/(app)/office-customers/${organizationId}${archived ? '?archived=1' : ''}` as const,
  officeCustomerDetail: (organizationId: string, clientId: string) =>
    `/(app)/office-customers/${organizationId}/${clientId}` as const,
  /** "تخصيص الأيقونات" for the office's customers (default, or one customer). */
  officeCustomerSettings: (organizationId: string, clientId?: string) =>
    `/(app)/office-customers/${organizationId}/settings${clientId ? `?clientId=${clientId}` : ''}` as const,
  /** Slice C tools (clinic + office). */
  orgDoseCalculator: (organizationId: string) => `/(app)/org-tools/${organizationId}/dose` as const,
  orgActivity: (organizationId: string) => `/(app)/org-tools/${organizationId}/activity` as const,
  orgReceiptSettings: (organizationId: string) =>
    `/(app)/org-tools/${organizationId}/receipt-settings` as const,
  orgJournal: (organizationId: string) => `/(app)/org-tools/${organizationId}/journal` as const,
  orgUpcomingDates: (organizationId: string) => `/(app)/org-tools/${organizationId}/dates` as const,
  orgCustomerEntries: (organizationId: string, clientId: string, kind: 'DATE' | 'NOTE') =>
    `/(app)/org-tools/${organizationId}/customer-entries?clientId=${clientId}&kind=${kind}` as const,
  /** V17 "مكاتبي البيطرية" — the customer's offices. */
  myOffices: () => `/(app)/my-clinics?kind=CUSTOMER` as const,
  clinicReminders: (organizationId: string) =>
    `/(app)/clinic-dashboard/${organizationId}/reminders` as const,
  orgAnimalMedicalHistory: (organizationId: string, animalId: string) =>
    `/(app)/organizations/${organizationId}/animals/${animalId}/medical-history` as const,

  managementHome: '/(app)/admin',
  /** @deprecated use {@link managementHome}. */
  adminHome: '/(app)/admin',

  // Management Centre — admin areas (Mobile Audit Phase P1)
  adminUsers: '/(app)/admin/users',
  adminUser: (userId: string) => `/(app)/admin/users/${userId}` as const,
  adminUserEdit: (userId: string) => `/(app)/admin/users/${userId}/edit` as const,
  adminVetApplications: '/(app)/admin/veterinarians',
  adminOrganizations: '/(app)/admin/organizations',
  adminOrganization: (organizationId: string) =>
    `/(app)/admin/organizations/${organizationId}` as const,
  /** Poultry Farms management (approval, subscription, renewal requests). */
  adminFarms: '/(app)/admin/farms',
  adminFarm: (organizationId: string) => `/(app)/admin/farms/${organizationId}` as const,
  adminSupervisors: '/(app)/admin/supervisors',
  adminAuditLogs: '/(app)/admin/audit-logs',
  adminAuditLog: (id: string) => `/(app)/admin/audit-logs/${id}` as const,
  /** Lost / Adoption / Mating moderation queue (approve / reject requests). */
  adminAnimalPublications: '/(app)/admin/animal-publications',
  /** Oversight of user pets — list all, soft-delete. */
  adminAnimals: '/(app)/admin/animals',
  /** Tips / News authoring (`kind` = 'tips' | 'news'). */
  adminEditorial: (kind: 'tips' | 'news') => `/(app)/admin/editorial/${kind}` as const,
  adminEditorialCreate: (kind: 'tips' | 'news') => `/(app)/admin/editorial/${kind}/create` as const,
  adminEditorialEdit: (kind: 'tips' | 'news', itemId: string) =>
    `/(app)/admin/editorial/${kind}/${itemId}` as const,
  /** Clinic / office / store review moderation. */
  adminOrganizationReviews: '/(app)/admin/organization-reviews',
  /** "البلاغات" — content-report moderation queue. */
  adminReports: '/(app)/admin/reports',
  /** Veterinary Services listing moderation queue (approve / reject). */
  adminVetServiceListings: '/(app)/admin/vet-service-listings',
  /** Veterinary Services pet-owner request moderation queue (approve / reject). */
  adminVetServiceRequests: '/(app)/admin/vet-service-requests',
  /** Veterinarian Jobs — job offer moderation queue (approve / reject). */
  adminVetJobOffers: '/(app)/admin/vet-job-offers',
  /** Veterinarian Jobs — job-seeker profile moderation queue (approve / reject). */
  adminVetJobSeekers: '/(app)/admin/vet-job-seekers',
  /** Veterinarian Courses & Seminars — moderation queue (approve / reject / cancel). */
  adminVetCourses: '/(app)/admin/vet-courses',
  /** Veterinary Syndicates — create a main or subordinate syndicate (syndicate.admin.create). */
  adminCreateSyndicate: '/(app)/admin/syndicates/new',
  /** Global Chat — create a public discussion room (chat_room.admin.create). */
  adminCreateChatRoom: '/(app)/admin/chat-rooms/new',
  /** Admin dashboard "الخدمات" card — hub linking to the listings + requests queues. */
  adminServicesHub: '/(app)/admin/services-hub',
  adminPoultryMarketHub: '/(app)/admin/poultry-market-hub',
  /** Admin dashboard "الوظائف المتاحة" card — hub linking to offers + seekers. */
  adminJobsHub: '/(app)/admin/jobs-hub',
  /** Admin dashboard "الكتب والمجلات" card — hub linking to magazine + books + categories. */
  adminContentHub: '/(app)/admin/content-hub',
  /** Admin dashboard "متجر أصحاب الحيوانات" card — hub linking to products + categories + orders. */
  adminPetOwnerStoreHub: '/(app)/admin/pet-owner-store-hub',
  /** Admin dashboard "متجر الأطباء البيطريين" card — hub linking to products + categories + orders. */
  adminVeterinarianStoreHub: '/(app)/admin/veterinarian-store-hub',
  /** Admin dashboard "الدردشات" card — read-only oversight list of all conversations. */
  adminChats: '/(app)/admin/chats',
  /** Read-only admin viewer of one conversation. */
  adminChatConversation: (conversationId: string) =>
    `/(app)/admin/chat-conversation/${conversationId}` as const,
  /** Admin dashboard "إرسال رسالة" card — platform-wide broadcast to users. */
  adminBroadcast: '/(app)/admin/broadcast',
  /** Video links attached to acceptance notifications (registration / approvals). */
  adminNotificationVideos: '/(app)/admin/notification-videos',
  adminHomeSections: '/(app)/admin/home-sections',
  adminFeaturedOrganizations: '/(app)/admin/featured-organizations',
  /** Trader registration applications (approve / reject / suspend) — one list screen, inline actions. */
  adminTraderApplications: '/(app)/admin/traders',
  /** Market offer moderation — one screen parametrized by kind (poultry | egg). */
  adminMarketOffers: (kind: 'poultry' | 'egg' | 'hatchery') =>
    `/(app)/admin/market-offers/${kind}` as const,
  adminPoultrySupervisors: '/(app)/admin/poultry-supervisors',

  // Advertisements — Admin/Supervisor management (Management Centre → Ads)
  /** Placement picker — choose which app section's ads to manage. */
  adminAds: '/(app)/admin/ads',
  /** Campaign list for one placement. */
  adminAdPlacement: (placement: string) => `/(app)/admin/ads/${placement}` as const,
  /** Create a campaign for one placement. */
  adminAdCreate: (placement: string) => `/(app)/admin/ads/${placement}/create` as const,
  /** Campaign detail/edit + slide management. */
  adminAdCampaign: (placement: string, campaignId: string) =>
    `/(app)/admin/ads/${placement}/${campaignId}` as const,

  // Pet Owners Store — Admin management (Management Centre → Pet Store)
  adminPetStoreProducts: '/(app)/admin/pet-owner-store/products',
  adminPetStoreProductCreate: '/(app)/admin/pet-owner-store/products/create',
  adminPetStoreProduct: (productId: string) =>
    `/(app)/admin/pet-owner-store/products/${productId}` as const,
  adminPetStoreProductEdit: (productId: string) =>
    `/(app)/admin/pet-owner-store/products/${productId}/edit` as const,
  adminPetStoreCategories: '/(app)/admin/pet-owner-store/categories',
  adminPetStoreOrders: '/(app)/admin/pet-owner-store/orders',
  adminPetStoreOrder: (orderId: string) =>
    `/(app)/admin/pet-owner-store/orders/${orderId}` as const,

  // Veterinarian Store — Admin management (Management Centre → Veterinarian Store)
  adminVetStoreProducts: '/(app)/admin/veterinarian-store/products',
  adminVetStoreProductCreate: '/(app)/admin/veterinarian-store/products/create',
  adminVetStoreProduct: (productId: string) =>
    `/(app)/admin/veterinarian-store/products/${productId}` as const,
  adminVetStoreProductEdit: (productId: string) =>
    `/(app)/admin/veterinarian-store/products/${productId}/edit` as const,
  adminVetStoreCategories: '/(app)/admin/veterinarian-store/categories',
  adminVetStoreOrders: '/(app)/admin/veterinarian-store/orders',
  adminVetStoreOrder: (orderId: string) =>
    `/(app)/admin/veterinarian-store/orders/${orderId}` as const,

  showcase: '/(app)/showcase',
} as const;

export type RouteKey = keyof typeof Routes;
