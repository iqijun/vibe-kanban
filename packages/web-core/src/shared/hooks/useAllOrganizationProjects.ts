import { useState, useMemo } from 'react';
import { type Project } from 'shared/remote-types';
import { useUserOrganizations } from '@/shared/hooks/useUserOrganizations';

/**
 * Hook that fetches remote projects across ALL user organizations.
 * Remote sync is disabled for local deployment.
 */
export function useAllOrganizationProjects() {
  const { data: orgsData } = useUserOrganizations();

  // Stable org IDs list — always empty since useUserOrganizations is disabled
  const _orgIds = useMemo(
    () => (orgsData?.organizations ?? []).map((o) => o.id),
    [orgsData?.organizations]
  );

  const [projects] = useState<Project[]>([]);

  return { data: projects, isLoading: false };
}
