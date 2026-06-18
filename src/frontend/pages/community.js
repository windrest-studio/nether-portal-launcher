import { appState, setState, selectedAccount } from '../state.js';
import { icon } from '../icons.js';
import { api } from '../api.js';
import { bottomSheet, popover, sideSheet } from '../components/overlay.js';
import { toast } from '../components/toast.js';
import { distributeMasonry, columnsForWidth } from '../ui/masonry.js';
import { escapeHtml } from '../ui/sanitize.js';

const filters = [['recommended','推荐'],['hot','热门'],['following','关注'],['topic','话题']];
const sortLabels = [['latest','最新'],['hot','最热'],['comments','评论数']];
const contentTypes = [['all','全部'],['text','纯文本'],['image','图文'],['link','链接']];

export function renderCommunity(page) {
  const columns = distributeMasonry(appState.community, columnsForWidth(appState.viewport.width || window.innerWidth), post => Math.min(560, 160 + String(post.text || '').length * 1.15 + (post.images?.length || 0) * 96));
  page.innerHTML = `
    <div class="community-toolbar">
      <div class="segment-bar community-tabs">${filters.map(([key,label]) => `<button class="${appState.communityFilter === key ? 'active' : ''}" data-filter="${key}">${label}</button>`).join('')}</div>
      <button class="pill-button filter-pill" data-filter-menu>${icon('filter')}</button>
    </div>
    <section class="masonry" style="--masonry-columns:${columns.length}">${columns.map(column => `<div class="masonry-column">${column.map(postCard).join('')}</div>`).join('')}</section>
    <button class="fab publish-button" type="button">${icon('plus')}</button>`;
  page.querySelectorAll('[data-filter]').forEach(button => button.addEventListener('click', async () => { setState({ communityFilter: button.dataset.filter, communitySort: button.dataset.filter === 'hot' ? 'hot' : 'latest' }); await loadCommunity(); }));
  page.querySelector('[data-filter-menu]').addEventListener('click', event => popover(event.currentTarget, box => {
    const sort = document.createElement('div');
    sort.className = 'filter-menu';
    sort.innerHTML = '<strong>排序方式</strong>';
    for (const [key,label] of sortLabels) {
      const row = document.createElement('button');
      row.innerHTML = `${appState.communitySort === key ? icon('check') : ''}<span>${label}</span>`;
      row.addEventListener('click', async () => { setState({ communitySort: key }); box.remove(); await loadCommunity(); });
      sort.appendChild(row);
    }
    const type = document.createElement('div');
    type.className = 'filter-menu';
    type.innerHTML = '<strong>内容类型</strong>';
    for (const [key,label] of contentTypes) {
      const row = document.createElement('button');
      row.innerHTML = `${(appState.communityType || 'all') === key ? icon('check') : ''}<span>${label}</span>`;
      row.addEventListener('click', () => { setState({ communityType: key }); box.remove(); });
      type.appendChild(row);
    }
    box.append(sort, type);
  }));
  page.querySelector('.publish-button').addEventListener('click', showPublisher);
  page.querySelectorAll('[data-like]').forEach(button => button.addEventListener('click', async () => { await api.communityAction({ action: 'like', id: button.dataset.like }); await loadCommunity(); }));
  page.querySelectorAll('[data-comment]').forEach(button => button.addEventListener('click', () => expandComment(page, button.dataset.comment)));
  page.querySelectorAll('[data-post-open]').forEach(button => button.addEventListener('click', () => showPostDetail(button.dataset.postOpen)));
}

export async function loadCommunity() {
  const sort = appState.communitySort === 'comments' ? 'hot' : appState.communitySort;
  const community = await api.community({ filter: appState.communityFilter, sort });
  setState({ community });
}

function postCard(post) {
  const images = Array.isArray(post.images) ? post.images : [];
  const media = images.length ? `<div class="post-media">${images[0] ? `<img src="${escapeHtml(images[0])}" alt="">` : ''}${images.length > 1 ? `<span class="media-count">+${images.length - 1}</span>` : ''}</div>` : '';
  return `<article class="post-card glass-card" data-post="${post.id}">
    <button class="post-text" data-post-open="${post.id}">${escapeHtml(post.text)}</button>
    ${media}
    <div class="post-user"><div class="avatar"></div><div><div class="primary-text">${escapeHtml(post.authorName)}</div><div class="secondary-text">${new Date(post.createdAt).toLocaleString()}</div></div></div>
    <div class="post-actions"><button data-like="${post.id}">${icon('heart')} <span>${post.likes}</span></button><button data-comment="${post.id}">${icon('comment')} <span>${post.comments?.length || 0}</span></button></div>
  </article>`;
}

function expandComment(page, id) {
  const post = page.querySelector(`[data-post="${id}"]`);
  if (!post || post.querySelector('.comment-box')) return;
  const box = document.createElement('div');
  box.className = 'comment-box';
  box.innerHTML = '<input aria-label="写下评论"><button>发送</button>';
  box.querySelector('button').addEventListener('click', async () => {
    const account = selectedAccount();
    const text = box.querySelector('input').value;
    if (!text.trim()) { toast('请输入评论'); return; }
    await api.communityAction({ action: 'comment', id, authorName: account?.name || 'Player', text });
    await loadCommunity();
  });
  post.appendChild(box);
}

function showPostDetail(id) {
  const post = appState.community.find(item => item.id === id);
  if (!post) return;
  sideSheet(sheet => {
    sheet.innerHTML = `<header class="dialog-header"><strong>${escapeHtml(post.authorName)}</strong></header><article class="post-detail"><p>${escapeHtml(post.text)}</p><div class="post-actions"><button>${icon('heart')} ${post.likes}</button><button>${icon('comment')} ${post.comments?.length || 0}</button></div><h3>评论</h3>${(post.comments || []).map(comment => `<div class="comment-row"><strong>${escapeHtml(comment.authorName)}</strong><p>${escapeHtml(comment.text)}</p></div>`).join('') || '<p class="secondary-text">暂无评论</p>'}</article>`;
  });
}

function showPublisher() {
  bottomSheet((sheet, close) => {
    sheet.classList.add('publisher-sheet');
    sheet.innerHTML = `<div class="publisher-title"><button data-cancel>取消</button><strong>发布动态</strong><button data-publish>发布</button></div><textarea aria-label="分享你的游戏动态"></textarea><div class="publisher-tools"><button>${icon('at')}</button><button>${icon('hashtag')}</button><button>${icon('image')}</button><button>${icon('link')}</button></div>`;
    sheet.querySelector('[data-cancel]').addEventListener('click', close);
    sheet.querySelector('[data-publish]').addEventListener('click', async () => {
      const account = selectedAccount();
      const text = sheet.querySelector('textarea').value;
      if (!text.trim()) { toast('请输入内容'); return; }
      await api.communityAction({ action: 'create', authorName: account?.name || 'Player', text, channel: appState.communityFilter });
      close();
      await loadCommunity();
    });
  });
}
