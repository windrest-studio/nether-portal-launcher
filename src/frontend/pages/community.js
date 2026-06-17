import { appState, setState, selectedAccount } from '../state.js';
import { icon } from '../icons.js';
import { api } from '../api.js';
import { bottomSheet, popover } from '../components/overlay.js';
import { toast } from '../components/toast.js';

const filters = [['recommended','推荐'],['hot','热门'],['following','关注'],['topic','话题']];

export function renderCommunity(page) {
  page.innerHTML = `
    <div class="community-toolbar">
      <div class="segment-bar">${filters.map(([key,label]) => `<button class="${appState.communityFilter === key ? 'active' : ''}" data-filter="${key}">${label}</button>`).join('')}</div>
      <button class="pill-button" data-filter-menu>${icon('filter')}</button>
    </div>
    <section class="masonry">${appState.community.map(postCard).join('')}</section>
    <button class="fab publish-button" type="button">${icon('plus')}</button>`;
  page.querySelectorAll('[data-filter]').forEach(button => button.addEventListener('click', async () => { setState({ communityFilter: button.dataset.filter }); await loadCommunity(); }));
  page.querySelector('[data-filter-menu]').addEventListener('click', event => popover(event.currentTarget, box => {
    for (const label of ['按时间排序：最新','按热度排序：最热','内容类型：全部','内容类型：图片']) { const row = document.createElement('button'); row.textContent = label; box.appendChild(row); }
  }));
  page.querySelector('.publish-button').addEventListener('click', showPublisher);
  page.querySelectorAll('[data-like]').forEach(button => button.addEventListener('click', async () => { await api.communityAction({ action: 'like', id: button.dataset.like }); await loadCommunity(); }));
  page.querySelectorAll('[data-comment]').forEach(button => button.addEventListener('click', () => expandComment(page, button.dataset.comment)));
}

export async function loadCommunity() {
  const community = await api.community({ filter: appState.communityFilter, sort: appState.communityFilter === 'hot' ? 'hot' : 'latest' });
  setState({ community });
}

function postCard(post) {
  return `<article class="post-card glass-card" data-post="${post.id}">
    <div class="post-text">${escapeHtml(post.text)}</div>
    ${post.images?.length ? `<div class="secondary-text">+${Math.max(0, post.images.length - 1)}</div>` : ''}
    <div class="post-user"><div class="avatar"></div><div><div class="primary-text">${post.authorName}</div><div class="secondary-text">${new Date(post.createdAt).toLocaleString()}</div></div></div>
    <div class="post-actions"><button data-like="${post.id}">${icon('heart')} ${post.likes}</button><button data-comment="${post.id}">${icon('comment')} ${post.comments?.length || 0}</button></div>
  </article>`;
}

function expandComment(page, id) {
  const post = page.querySelector(`[data-post="${id}"]`);
  if (post.querySelector('.comment-box')) return;
  const box = document.createElement('div');
  box.className = 'comment-box';
  box.innerHTML = '<input aria-label="写下评论"><button>发送</button>';
  box.querySelector('button').addEventListener('click', async () => {
    const account = selectedAccount();
    await api.communityAction({ action: 'comment', id, authorName: account?.name || 'Player', text: box.querySelector('input').value });
    await loadCommunity();
  });
  post.appendChild(box);
}

function showPublisher() {
  bottomSheet((sheet, close) => {
    sheet.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center"><button data-cancel>取消</button><strong>发布动态</strong><button data-publish style="color:#0284c7">发布</button></div><textarea style="width:100%;height:180px;margin-top:16px;border:0;border-radius:18px;padding:14px;background:#f3f4f6" aria-label="分享你的游戏动态"></textarea><div style="display:flex;gap:18px;margin-top:14px"><span>@</span><span>#</span><span>图片</span><span>链接</span></div>';
    sheet.querySelector('[data-cancel]').addEventListener('click', close);
    sheet.querySelector('[data-publish]').addEventListener('click', async () => {
      const account = selectedAccount();
      const text = sheet.querySelector('textarea').value;
      if (!text.trim()) { toast('请输入内容'); return; }
      await api.communityAction({ action: 'create', authorName: account?.name || 'Player', text, channel: appState.communityFilter });
      close(); await loadCommunity();
    });
  });
}

function escapeHtml(value) { return String(value).replace(/[&<>"]/g, ch => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;' }[ch])); }
