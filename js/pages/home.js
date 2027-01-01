import { db } from '../core/db.js';
import { postCard, loadStats, nextUp } from '../features/post.js';
import { el, isUpcoming, byStart, occurrences } from '../core/util.js';

const next = document.querySelector('#next-up');
const featured = document.querySelector('#featured');

const { data, error } = await db.from('posts').select('*').order('created_at', { ascending: false }).limit(100);
const posts = data || [];
await loadStats(posts.map(p => p.id));

const soon = posts.flatMap(occurrences).filter(isUpcoming).sort(byStart)[0];
next.replaceChildren(soon ? nextUp(soon) : el('p', error ? 'Events could not load.' : 'No upcoming events yet. Check back soon, in shaa Allah.', 'empty'));

const pinned = posts.filter(p => p.pinned && !p.starts_at);
featured.replaceChildren(...pinned.map(p => postCard(p)));
document.querySelector('#featured-section').hidden = !pinned.length;