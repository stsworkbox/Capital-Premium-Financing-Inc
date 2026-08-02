import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminService, type PatchPayload } from '@/services/adminService'

export function useAdminStats() {
  return useQuery({
    queryKey: ['admin-stats'],
    queryFn: adminService.getStats,
    staleTime: 30_000,
    retry: 1,
  })
}

export function useAdminApplications(params?: { skip?: number; limit?: number; status?: string }) {
  return useQuery({
    queryKey: ['admin-applications', params],
    queryFn: () => adminService.listApplications(params),
    staleTime: 30_000,
    retry: 1,
  })
}

export function useAdminApplication(id: string) {
  return useQuery({
    queryKey: ['admin-application', id],
    queryFn: () => adminService.getApplication(id),
    enabled: !!id,
    staleTime: 15_000,
  })
}

export function usePatchApplication(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: PatchPayload) => adminService.patchApplication(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-application', id] })
      qc.invalidateQueries({ queryKey: ['admin-applications'] })
      qc.invalidateQueries({ queryKey: ['admin-stats'] })
    },
  })
}

export function useAdminUsers(params?: { skip?: number; limit?: number }) {
  return useQuery({
    queryKey: ['admin-users', params],
    queryFn: () => adminService.listUsers(params),
    staleTime: 60_000,
    retry: 1,
  })
}
