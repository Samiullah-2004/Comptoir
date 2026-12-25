const { userError } = require('../utils/errors');
const { cleanText } = require('../utils/orderInput');

const DEFAULT_URL = 'https://chatspark-ai-9hwh.vercel.app';
const DEFAULT_BOT_ID = 'cmtsm29b50001li04udyjmhrd';
const TIMEOUT_MS = 12 * 1000;
const MAX_QUESTION = 500;
const MAX_ANSWER = 4000;
const CONVERSATION_ID = /^[\w-]{1,100}$/;

const offline = () =>
  userError('I cannot reach the kitchen for that one right now. Please call us instead.', 'ASSISTANT_OFFLINE');

const isConversationId = (value) => typeof value === 'string' && CONVERSATION_ID.test(value);

function cleanQuestion(value) {
  const question = cleanText(value, MAX_QUESTION, 'Question');
  if (!question) throw userError('Please type a question');
  return question;
}

// The chatbot service allows no other website to call it, so the question goes through
// here. Whatever goes wrong there is logged, and the customer gets one plain message.
async function askAssistant(question, conversationId) {
  const url = process.env.CHATSPARK_URL ?? DEFAULT_URL;
  const chatbotId = process.env.CHATSPARK_BOT_ID ?? DEFAULT_BOT_ID;
  // Set to nothing: this restaurant does without the service.
  if (!url || !chatbotId) throw offline();

  try {
    const response = await fetch(new URL('/api/chat', url), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        chatbotId,
        question,
        conversationId: isConversationId(conversationId) ? conversationId : null,
      }),
      redirect: 'error',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`answered with status ${response.status}`);

    const reply = await response.json();
    const answer = typeof reply?.answer === 'string' ? reply.answer.trim() : '';
    if (!answer) throw new Error('sent a reply without an answer');
    return {
      answer: answer.slice(0, MAX_ANSWER),
      conversationId: isConversationId(reply.conversationId) ? reply.conversationId : null,
    };
  } catch (err) {
    console.error('[assistant]', err.message);
    throw offline();
  }
}

module.exports = { askAssistant, cleanQuestion, MAX_ANSWER, TIMEOUT_MS };
