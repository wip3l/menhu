export const multimodalConfig = {
  apiUrl: '/api/multimodal',
  model: import.meta.env.VITE_MULTIMODAL_MODEL || 'gpt-6-sol'
} as const
