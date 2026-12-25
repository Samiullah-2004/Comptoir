const { askAssistant, cleanQuestion } = require('../../services/assistant');
const { assistantLimiter } = require('../../utils/rateLimit');

const Mutation = {
  askAssistant: async (_parent, { question, conversationId }, context) => {
    const cleaned = cleanQuestion(question);
    assistantLimiter.take(context.ip);
    return askAssistant(cleaned, conversationId);
  },
};

module.exports = { Query: {}, Mutation, types: {} };
