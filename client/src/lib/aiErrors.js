// Map API error codes from the AI routes to short, actionable toasts.
const TITLES = {
  OVERLOADED: 'AI models are busy',
  NO_CREDITS: 'AI account has no quota left',
  NO_AI: 'AI is not connected',
  BAD_KEY: 'AI provider rejected the API key',
  BAD_MODEL: 'AI model not found',
  RATE_LIMIT: 'AI rate limit reached',
  NO_DESCRIPTION: 'Job description needed',
};

export function aiErrorToast(toast, err) {
  toast({ title: TITLES[err.code] || 'AI request failed', description: err.message, tone: 'error' });
}
