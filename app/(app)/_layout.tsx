import { Stack } from 'expo-router';

import { DashboardStack } from '@/components/layout';

/**
 * Wide-screen columns (see `DashboardStack`): every route renders in the
 * centred dashboard column, except the admin Management Centre (its own
 * full-width sidebar shell) and the reviews page (reading width). Route groups
 * narrow their own forms further in their `_layout`.
 */
const FULL_WIDTH_ROUTES = ['admin'] as const;
const FORM_ROUTES = ['organization-reviews/[organizationId]'] as const;

/**
 * Authenticated area. Sub-groups:
 *  - `(tabs)`        → the shared five-tab shell (owner / vet experiences live
 *                      here and read `useAppMode()` to decide what to show)
 *  - `pets`          → Pet Owner stack (My Pets → Details → Edit, + Add) — Phase 3
 *  - `veterinarian`  → Veterinarian Home + apply flow — Phase 4
 *  - `organizations` → Organization management (list → detail → members /
 *                      supervisors / edit, + create) — Phase 4
 *  - `publications`  → Animal community browse (adoption / mating / lost) — Phase 8
 *  - `content`       → Content & Knowledge (articles / magazines / books) — Phase 11
 *  - `support`       → Consultations & Inquiries (thread + messages) — Phase 13
 *  - `notifications` → In-app notification inbox — Phase 15
 *  - `chat`          → Pet Owner ↔ Clinic / Farm Owner ↔ member conversations
 *  - `admin`         → the internal Management Centre for admins / supervisors
 *  - `showcase`      → dev-only design system screen
 *
 * The auth gate itself is `AuthRedirector` in the root layout.
 */
export default function AppLayout() {
  return (
    <DashboardStack fullWidthRoutes={FULL_WIDTH_ROUTES} formRoutes={FORM_ROUTES}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="pets" />
      <Stack.Screen name="poultry" />
      <Stack.Screen name="news" />
      <Stack.Screen name="veterinarian" />
      <Stack.Screen name="organizations" />
      <Stack.Screen name="publications" />
      <Stack.Screen name="content" />
      <Stack.Screen name="support" />
      <Stack.Screen name="notifications" />
      <Stack.Screen name="chat" />
      <Stack.Screen name="admin" />
      <Stack.Screen name="showcase" options={{ presentation: 'card' }} />
    </DashboardStack>
  );
}
