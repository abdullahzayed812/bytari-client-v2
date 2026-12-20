import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { ApiError } from '@/services/api';

import { homeSectionKeys, homeSectionsApi } from '../api';
import type { SectionVisibility } from '../types';

/** Sections-page switches as every signed-in user sees them. */
export function useSectionVisibility() {
  return useQuery<SectionVisibility, ApiError>({
    queryKey: homeSectionKeys.visibility(),
    queryFn: () => homeSectionsApi.visibility(),
  });
}

/**
 * `true` only once the server has CONFIRMED the section is switched off.
 * While loading, or when the read failed, the section stays visible — a
 * failed request is not a "disabled" answer. Each field is its own placement:
 * `veterinarySyndicateSectionEnabled` = Sections page only;
 * `veterinarySyndicateHomeEnabled` = the vet Home pinned block only. Both are
 * presentation only — syndicate workflows ignore them.
 */
export function useIsSectionHidden(field: keyof SectionVisibility): boolean {
  const q = useSectionVisibility();
  return q.data?.[field] === false;
}

/** Admin read (`home_section.manage`). */
export function useAdminSectionVisibility() {
  return useQuery<SectionVisibility, ApiError>({
    queryKey: homeSectionKeys.adminVisibility(),
    queryFn: () => homeSectionsApi.adminVisibility(),
  });
}

/** Save a switch; refreshes both reads. */
export function useUpdateSectionVisibility() {
  const qc = useQueryClient();
  return useMutation<SectionVisibility, ApiError, Partial<SectionVisibility>>({
    mutationKey: ['home-sections', 'update-visibility'],
    mutationFn: (input) => homeSectionsApi.updateVisibility(input),
    onSuccess: (data) => {
      qc.setQueryData(homeSectionKeys.adminVisibility(), data);
      qc.setQueryData(homeSectionKeys.visibility(), data);
    },
  });
}
