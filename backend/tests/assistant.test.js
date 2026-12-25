import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import { createContext, load } from './helpers/context.js';

const { createApp } = load('app.js');
const { Mutation } = load('graphql/resolvers');
const { MAX_ANSWER, TIMEOUT_MS } = load('services/assistant.js');

const reply = (body, status = 200) => new Response(JSON.stringify(body), { status });

let context;
let fetchStub;
beforeEach(() => {
  context = createContext();
  fetchStub = vi.fn(async () => reply({ answer: ' We do. ', conversationId: 'chat-1' }));
  vi.stubGlobal('fetch', fetchStub);
  vi.stubEnv('CHATSPARK_URL', 'https://bot.test');
  vi.stubEnv('CHATSPARK_BOT_ID', 'bot-1');
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const ask = (question, conversationId, as = context) => Mutation.askAssistant(null, { question, conversationId }, as);
const sent = () => JSON.parse(fetchStub.mock.calls.at(-1)[1].body);
const code = (expected) => expect.objectContaining({ extensions: { code: expected } });

describe('askAssistant', () => {
  it('passes the question on, and nothing about the customer', async () => {
    await expect(ask('  Do you cater?  ', 'chat-1')).resolves.toEqual({ answer: 'We do.', conversationId: 'chat-1' });
    const [url, options] = fetchStub.mock.calls[0];
    expect(String(url)).toBe('https://bot.test/api/chat');
    expect(options).toMatchObject({ method: 'POST', headers: { 'content-type': 'application/json' } });
    expect(sent()).toEqual({ chatbotId: 'bot-1', question: 'Do you cater?', conversationId: 'chat-1' });
  });

  it('starts a new conversation when there is none, or the id is not one', async () => {
    for (const id of [undefined, null, '', 'a b', 'x'.repeat(101)]) {
      await ask('Hello', id);
      expect(sent().conversationId).toBeNull();
    }
  });

  it('takes 1 to 500 characters', async () => {
    await expect(ask('   ')).rejects.toThrow('Please type a question');
    await expect(ask('x'.repeat(501))).rejects.toThrow('Question is too long');
    expect(fetchStub).not.toHaveBeenCalled();
    await expect(ask('x'.repeat(500))).resolves.toBeDefined();
  });

  it.each([
    ['an error status', async () => reply({ message: 'Secret detail' }, 500)],
    ['no connection', async () => { throw new TypeError('fetch failed'); }],
    ['something that is not JSON', async () => new Response('<html>')],
    ['an empty reply', async () => reply(null)],
    ['an empty answer', async () => reply({ answer: '  ', conversationId: 'chat-1' })],
    ['an answer of the wrong type', async () => reply({ answer: { text: 'Hi' } })],
  ])('gives one clean error for %s', async (_case, response) => {
    fetchStub.mockImplementation(response);
    await expect(ask('Hello')).rejects.toEqual(code('ASSISTANT_OFFLINE'));
    await expect(ask('Hello')).rejects.not.toThrow(/Secret|fetch|JSON/);
  });

  it('gives up when the service does not answer in time', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(AbortSignal.abort(new Error('timeout')));
    fetchStub.mockImplementation(async (_url, { signal }) => signal.throwIfAborted());
    await expect(ask('Hello')).rejects.toEqual(code('ASSISTANT_OFFLINE'));
    expect(timeout).toHaveBeenCalledWith(TIMEOUT_MS);
  });

  it('checks the rest of the reply', async () => {
    fetchStub.mockResolvedValue(reply({ answer: 'x'.repeat(MAX_ANSWER + 1), conversationId: 42 }));
    const { answer, conversationId } = await ask('Hello');
    expect(answer).toHaveLength(MAX_ANSWER);
    expect(conversationId).toBeNull();
  });

  it('can be switched off', async () => {
    vi.stubEnv('CHATSPARK_URL', '');
    await expect(ask('Hello')).rejects.toEqual(code('ASSISTANT_OFFLINE'));
    expect(fetchStub).not.toHaveBeenCalled();
  });

  it('limits the questions of one connection', async () => {
    fetchStub.mockImplementation(async () => reply({ answer: 'Yes', conversationId: null }));
    for (let i = 0; i < 30; i++) await ask('Hello');
    await expect(ask('Hello')).rejects.toThrow('a lot of questions');
    await expect(ask('Hello', null, { ...context, ip: '203.0.113.8' })).resolves.toBeDefined();
  });

  it('answers over HTTP', async () => {
    const { app } = await createApp({ prismaClient: context.prisma });
    const send = () => request(app).post('/graphql').send({
      query: 'mutation ($q: String!) { askAssistant(question: $q) { answer conversationId } }',
      variables: { q: 'Do you cater?' },
    });
    expect((await send()).body.data.askAssistant).toEqual({ answer: 'We do.', conversationId: 'chat-1' });
    fetchStub.mockResolvedValue(reply({ message: 'Broken' }, 500));
    expect((await send()).body.errors[0].extensions.code).toBe('ASSISTANT_OFFLINE');
  });
});
