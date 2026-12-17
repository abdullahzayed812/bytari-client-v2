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
 * failed request is not a "disabled" answer, and the backend still refuses
 * the section's actions itself when it really is off.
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

/** Save a switch; refreshes both reads and the syndicate lists it gates. */
export function useUpdateSectionVisibility() {
  const qc = useQueryClient();
  return useMutation<SectionVisibility, ApiError, Partial<SectionVisibility>>({
    mutationKey: ['home-sections', 'update-visibility'],
    mutationFn: (input) => homeSectionsApi.updateVisibility(input),
    onSuccess: (data) => {
      qc.setQueryData(homeSectionKeys.adminVisibility(), data);
      qc.setQueryData(homeSectionKeys.visibility(), data);
      void qc.invalidateQueries({ queryKey: ['syndicates'] });
    },
  });
}
