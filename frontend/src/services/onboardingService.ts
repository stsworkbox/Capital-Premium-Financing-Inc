import api from '@/lib/axios'
import type { OnboardingDocument, OnboardingProfile, OnboardingProfileInput } from '@/types'

export const onboardingService = {
  async getProfile(): Promise<OnboardingProfile> {
    return (await api.get<OnboardingProfile>('/onboarding/profile')).data
  },
  async updateProfile(data: Partial<OnboardingProfileInput>): Promise<OnboardingProfile> {
    return (await api.put<OnboardingProfile>('/onboarding/profile', data)).data
  },
  async uploadSampleDocument(file: File, documentType: 'sample_identity' | 'sample_address'): Promise<OnboardingDocument> {
    const body = new FormData()
    body.append('document_type', documentType)
    body.append('file', file)
    return (await api.post<OnboardingDocument>('/onboarding/sample-documents', body)).data
  },
}
