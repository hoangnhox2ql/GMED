import { env } from '@/config/env.config';

export const API_ENDPOINTS = {
  TEST_CATALOGUES: `${env.apiBaseUrl}/test-catalogues`,
  TEST_INDICATORS: `${env.apiBaseUrl}/test-indices`,
  SAMPLE_TYPES: `${env.apiBaseUrl}/sample-types`,
};