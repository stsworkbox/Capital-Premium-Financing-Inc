import { useQuery } from '@tanstack/react-query'
import { loanService } from '@/services/loanService'

export function useMyApplications() {
  return useQuery({
    queryKey: ['my-applications'],
    queryFn: () => loanService.getMyApplications(),
    staleTime: 60_000,
    retry: 1,
  })
}

export function useApplication(id: string) {
  return useQuery({
    queryKey: ['application', id],
    queryFn: () => loanService.getApplication(id),
    enabled: !!id,
    staleTime: 30_000,
  })
}
