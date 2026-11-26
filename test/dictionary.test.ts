import test from 'node:test';
import assert from 'node:assert/strict';
import { parseEntry } from '../src/main/launcher/dictionary.ts';

// As the macOS dictionary gives them.
const HELLO = 'hello hel·lo | həˈlō, heˈlō | (also hallo or hullo mainly British English) exclamation used as a greeting or to begin a phone conversation: hello there, Katie!. • British English used to express surprise: hello, what\'s all this then?. noun (plural hellos) an utterance of “hello”; a greeting: she was getting polite nods. verb (helloes, helloing, helloed) [no object] say or shout “hello”; greet someone: I pressed the phone button and helloed. ORIGIN early 19th century: variant of earlier hollo.';
const SET = 'set 1 | set | verb (sets, setting | ˈsediNG |; past and past participle | set |) 1 [with object and usually with adverbial] put, lay, or stand (something) in a specified place or position: Dana set the mug of tea down. • (be set) be situated or fixed';
const PARIS = 'Paris 1 Par·is | ˈperəs | 1 the capital of France, on the Seine River; population 2,203,817 (2006). Paris was held by the Romans. 2 a commercial city in northeastern Texas. ORIGIN named after the Parisii';
const UNICOLOR = 'unicolor u·ni·col·or | ˈyo͞onəˌkələr | (also unicolored; -colour British English) adjective of one color. ';

test('dictionary entries: each part of speech with its first sense', () => {
  const e = parseEntry(HELLO, 'Hello')!;
  assert.equal(e.word, 'hello');
  assert.equal(e.sound, 'həˈlō, heˈlō');
  assert.deepEqual(e.senses, [
    { pos: 'exclamation', text: 'used as a greeting or to begin a phone conversation' },
    { pos: 'noun', text: 'an utterance of “hello”; a greeting' },
    { pos: 'verb', text: 'say or shout “hello”; greet someone' },
  ]);
  assert.doesNotMatch(e.full, /ORIGIN/);
});

test('dictionary entries: homographs, inflections with sounds, places', () => {
  const s = parseEntry(SET, 'set')!;
  assert.deepEqual(s.senses, [{ pos: 'verb', text: 'put, lay, or stand (something) in a specified place or position' }]);
  assert.doesNotMatch(s.full, /ˈsediNG/);
  assert.deepEqual(parseEntry(PARIS, 'paris')!.senses, [{ pos: '', text: 'the capital of France, on the Seine River; population 2,203,817 (2006)' }]);
});

test('dictionary entries for some other word are not answers', () => {
  assert.equal(parseEntry(UNICOLOR, 'colour'), null);
  assert.equal(parseEntry('no bars here', 'here'), null);
});
