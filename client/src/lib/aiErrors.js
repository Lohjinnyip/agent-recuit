// Map API error codes from the AI routes to short, actionable toasts.
const TITLES = {
  NO_CREDITS: 'OpenAI account has no credits',
  NO_OPENAI: 'OpenAI is not connected',
  BAD_KEY: 'OpenAI rejected the API key',
  RATE_LIMIT: 'OpenAI is rate limiting',
  NO_DESCRIPTION: 'Job description needed',
};

export function aiErrorToast(toast, err) {
  toast({ title: TITLES[err.code] || 'AI request failed', description: err.message, tone: 'error' });
}
