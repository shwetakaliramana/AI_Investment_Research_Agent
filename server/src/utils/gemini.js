import { ChatGoogleGenerativeAI } from '@langchain/google-genai';

/**
 * Creates an instance of ChatGoogleGenerativeAI with custom retry options.
 */
export function createChatModel(options = {}) {
  return new ChatGoogleGenerativeAI({
    model: process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite',
    apiKey: process.env.GEMINI_API_KEY,
    maxRetries: 0, // Disable internal SDK retries to let our custom backoff wrapper handle it
    ...options,
  });
}

/**
 * Invokes a LangChain model or structured output chain with custom exponential backoff.
 * This is a failsafe to handle any 429 rate limit errors that escape LangChain's internal retry mechanism.
 */
export async function invokeWithRetry(runnable, input, options = {}, maxAttempts = 6, initialDelayMs = 2000) {
  let attempt = 1;
  let delay = initialDelayMs;

  while (true) {
    try {
      return await runnable.invoke(input, options);
    } catch (error) {
      const errorMsg = error.message || '';
      const isRateLimit = 
        errorMsg.includes('429') || 
        errorMsg.includes('Quota exceeded') || 
        errorMsg.includes('Too Many Requests') ||
        errorMsg.includes('RESOURCE_EXHAUSTED');

      if (isRateLimit && attempt < maxAttempts) {
        let delayMs = delay;

        // Parse retry delay from Google API error message if present
        const match = errorMsg.match(/Please retry in (\d+(\.\d+)?)s/);
        if (match) {
          const seconds = parseFloat(match[1]);
          delayMs = (seconds * 1000) + 1500; // Delay in ms + 1.5s safety buffer
        }

        // Add a randomized jitter between 500ms and 2500ms so parallel nodes don't collide
        const jitter = Math.random() * 2000 + 500;
        delayMs += jitter;

        console.warn(`⚠️ [Gemini API] Rate limited (429). Retrying attempt ${attempt}/${maxAttempts} in ${(delayMs / 1000).toFixed(1)}s (parsed delay + jitter)...`);
        await new Promise(resolve => setTimeout(resolve, delayMs));
        attempt++;
        delay *= 2; // Exponential backoff fallback
      } else {
        throw error;
      }
    }
  }
}
