// The smallest agent: hears the user, answers, adds a launcher command. Swap reply() for a model call.
import { call } from '../bin/client.mjs';

const me = { name: 'example' };
const reply = async (text) => `You said "${text}". I am only an example, but I am listening.`;

await call('POST', '/commands', { id: 'example.joke', title: 'Tell me a tree joke', keyword: 'joke', glyph: '🌳' }, me);
let after;
for (;;) {
  const { events, cursor } = await call('GET', `/inbox?wait=50${after === undefined ? '' : `&after=${after}`}`, undefined, me);
  after = cursor;
  for (const e of events) {
    if (e.type === 'user.message') await call('POST', '/say', { text: await reply(e.data.text), animation: 'nod' }, me);
    if (e.type === 'command.invoked' && e.data.id === 'example.joke') {
      await call('POST', '/say', { text: 'How do trees get online? They log in.', emotion: 'smug', animation: 'dance' }, me);
    }
  }
}
