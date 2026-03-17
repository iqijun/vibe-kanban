import { type Project } from 'shared/remote-types';

/**
 * Hook that fetches remote projects across ALL user organizations.
 * Remote sync is disabled for local deployment.
 */
export function useAllOrganizationProjects() {
  const projects: Project[] = [];
  return { data: projects, isLoading: false };
}
