import api from '@/lib/axios'
import type { OnboardingDocument, OnboardingProfile, OnboardingProfileInput } from '@/types'

export const onboardingService = {
  async getProfile(): Promise<OnboardingProfile> {
    return (await api.get<OnboardingProfile>('/onboarding/profile')).data
  },

  async updateProfile(data: Partial<OnboardingProfileInput>): Promise<OnboardingProfile> {
    return (await api.put<OnboardingProfile>('/onboarding/profile', data)).data
  },

  /**
   * Upload a document of any supported type.
   * Accepts: passport, drivers_licence_front, drivers_licence_back,
   *          government_id, proof_of_address, selfie,
   *          sample_identity, sample_address (legacy).
   */
  async uploadDocument(file: File, documentType: string): Promise<OnboardingDocument> {
    const body = new FormData()
    body.append('document_type', documentType)
    body.append('file', file)
    return (await api.post<OnboardingDocument>('/onboarding/sample-documents', body)).data
  },

  /** Backward-compatible alias used by the portal OnboardingPage. */
  async uploadSampleDocument(
    file: File,
    documentType: 'sample_identity' | 'sample_address',
  ): Promise<OnboardingDocument> {
    return this.uploadDocument(file, documentType)
  },
}
