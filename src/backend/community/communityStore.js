import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { readJsonFile, writeJsonFile } from '../storage/projectPaths.js';
import { COMMUNITY_FILE } from '../../shared/constants.js';
import { requireString, nowIso } from '../../shared/validation.js';

export class CommunityStore {
  constructor() {
    this.path = join(process.cwd(), '.runtime', COMMUNITY_FILE);
    this.posts = [];
  }

  async load() {
    const state = await readJsonFile(this.path, { posts: [] });
    this.posts = Array.isArray(state.posts) ? state.posts : [];
  }

  async save() {
    await writeJsonFile(this.path, { posts: this.posts });
  }

  list({ filter = 'recommended', sort = 'latest' } = {}) {
    const items = [...this.posts];
    items.sort((a, b) => sort === 'hot' ? (b.likes + b.comments.length) - (a.likes + a.comments.length) : b.createdAt.localeCompare(a.createdAt));
    return items.filter(post => filter === 'recommended' || post.channel === filter || filter === 'hot' || filter === 'following');
  }

  async create({ authorName, authorAvatar = '', text, images = [], channel = 'recommended' }) {
    const post = { id: randomUUID(), authorName: requireString(authorName, 'author name'), authorAvatar, text: requireString(text, 'post text'), images, channel, likes: 0, comments: [], createdAt: nowIso(), updatedAt: nowIso() };
    this.posts.unshift(post);
    await this.save();
    return post;
  }

  async like(id) {
    const post = this.posts.find(item => item.id === id);
    if (!post) throw new Error('Post not found');
    post.likes += 1;
    post.updatedAt = nowIso();
    await this.save();
    return post;
  }

  async comment(id, { authorName, text }) {
    const post = this.posts.find(item => item.id === id);
    if (!post) throw new Error('Post not found');
    post.comments.push({ id: randomUUID(), authorName: requireString(authorName, 'author name'), text: requireString(text, 'comment text'), createdAt: nowIso() });
    post.updatedAt = nowIso();
    await this.save();
    return post;
  }
}
