import { useShape } from '@/shared/integrations/electric/hooks';
import { PROJECTS_SHAPE } from 'shared/remote-types';

export function useOrganizationProjects(organizationId: string | null) {
  const { data, isLoading, error } = useShape(
    PROJECTS_SHAPE,
    { organization_id: organizationId || '' },
    { enabled: false }
  );

  return {
    data,
    isLoading,
    isError: !!error,
    error,
  };
}
