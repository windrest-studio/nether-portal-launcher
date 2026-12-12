import { api } from '../../api.js';
import { appState, selectedAccount, setState } from '../../state.js';
import { icon } from '../../icons.js';
import { popover } from '../../components/overlay.js';
import { toast } from '../../components/toast.js';
import { escapeHtml, setFieldHint } from '../../ui/sanitize.js';

const TABS = [
  ['recommended', '推荐'],
  ['hot', '热门'],
  ['following', '关注'],
  ['topics', '话题']
];

const SORT_OPTIONS = [
  ['latest', '最新'],
  ['hot', '最热'],
  ['comments', '评论数']
];

const TYPE_OPTIONS = [
  ['all', '全部'],
  ['text', '纯文字'],
  ['image', '带图']
];

const filter = { sort: 'latest', type: 'all' };
let posts = [];

export function renderCommunity(page) {
  page.innerHTML = `
    <div class="community-page">
      <div class="community-toolbar">
        <div class="community-tabs" data-role="tabs">
          <span class="segment-thumb" data-role="thumb"></span>
          ${TABS.map(([key, label]) => `<button class="segment" type="button" data-tab="${key}">${label}</button>`).join('')}
        </div>
        <button class="filter-button" type="button" data-role="filter" aria-label="筛选">${icon('filter')}</button>
      </div>
      <div class="feed-shell" data-role="feed"></div>
      <button class="compose-fab" type="button" data-role="compose" aria-label="发布动态">${icon('plus')}</button>
    </div>`;

  const tabs = page.querySelector('[data-role="tabs"]');
  const thumb = page.querySelector('[data-role="thumb"]');
  const moveThumb = () => {
    const active = tabs.querySelector('.segment.is-active');
    if (!active) return;
    thumb.style.width = `${active.offsetWidth}px`;
    thumb.style.transform = `translateX(${active.offsetLeft}px)`;
  };
  const paintTabs = () => {
    for (const button of tabs.querySelectorAll('.segment')) {
      button.classList.toggle('is-active', button.dataset.tab === appState.communityTab);
    }
    requestAnimationFrame(moveThumb);
  };
  for (const button of tabs.querySelectorAll('.segment')) {
    button.addEventListener('click', () => {
      if (button.dataset.tab === appState.communityTab) return;
      setState({ communityTab: button.dataset.tab });
      paintTabs();
      loadFeed().catch(error => toast(error.message, 4000));
    });
  }

  page.querySelector('[data-role="filter"]').addEventListener('click', event => openFilter(event.currentTarget));
  page.querySelector('[data-role="compose"]').addEventListener('click', openComposer);
  paintTabs();
  loadFeed().catch(error => toast(error.message, 4000));
}

function openFilter(anchor) {
  popover(anchor, (box, close) => {
    box.classList.add('filter-panel');
    const rows = [
      ['排序方式', SORT_OPTIONS, filter.sort, value => { filter.sort = value; }],
      ['内容类型', TYPE_OPTIONS, filter.type, value => { filter.type = value; }]
    ];
    for (const [title, options, current, apply] of rows) {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'filter-row';
      const currentLabel = options.find(([value]) => value === current)?.[1] || options[0][1];
      row.innerHTML = `<span class="filter-title">${title}</span><span class="filter-value">${currentLabel}</span><span class="filter-caret">${icon('chevronDown')}</span>`;
      row.addEventListener('click', event => {
        event.stopPropagation();
        openSubMenu(row, options, current, value => {
          apply(value);
          close();
          loadFeed().catch(error => toast(error.message, 4000));
        });
      });
      box.appendChild(row);
    }
  }, { placement: 'bottom-end' });
}

function openSubMenu(anchor, options, current, onPick) {
  popover(anchor, (box, close) => {
    box.classList.add('sub-menu');
    for (const [value, label] of options) {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'menu-item';
      item.innerHTML = `${current === value ? `<span class="menu-check">${icon('check')}</span>` : '<span class="menu-check"></span>'}<span>${label}</span>`;
      item.addEventListener('click', () => {
        close();
        onPick(value);
      });
      box.appendChild(item);
    }
  }, { placement: 'right', stack: true });
}

export async function loadFeed() {
  const feed = document.querySelector('.page[data-page="community"] [data-role="feed"]');
  if (!feed) return;
  feed.innerHTML = '<div class="empty-state">正在加载动态…</div>';
  try {
    const list = await api.community({ filter: appState.communityTab, sort: filter.sort === 'comments' ? 'hot' : filter.sort });
    posts = (Array.isArray(list) ? list : list.posts || []).filter(post => {
      if (appState.communityTab === 'following' && post.channel !== 'following') return false;
      if (appState.communityTab === 'topics' && post.channel !== 'topics') return false;
      if (filter.type === 'text' && post.images?.length) return false;
      if (filter.type === 'image' && !post.images?.length) return false;
      return true;
    });
    if (filter.sort === 'comments') posts.sort((a, b) => (b.comments?.length || 0) - (a.comments?.length || 0));
    paintFeed(feed);
  } catch (error) {
    feed.innerHTML = `<div class="empty-state">${escapeHtml(error.message)}</div>`;
  }
}

function paintFeed(feed) {
  if (!posts.length) {
    feed.innerHTML = `
      <div class="empty-state community-empty">
        <div class="empty-title">这里还很安静</div>
        <div class="empty-sub">发布第一条动态，和大家分享你的游戏日常。</div>
      </div>`;
    return;
  }
  const grid = document.createElement('div');
  grid.className = 'masonry';
  for (const post of posts) grid.appendChild(postCard(post));
  feed.innerHTML = '';
  feed.appendChild(grid);
}

function postCard(post) {
  const card = document.createElement('article');
  card.className = 'post-card';
  const created = new Date(post.createdAt);
  const images = Array.isArray(post.images) ? post.images : [];
  const avatar = post.authorAvatar || defaultAvatar(post.authorName);

  card.innerHTML = `
    <div class="post-content">${renderContent(post.text, images)}</div>
    <div class="post-foot">
      <div class="post-author">
        <img class="post-avatar" src="${escapeHtml(avatar)}" alt="">
        <div class="post-author-text">
          <span class="post-name">${escapeHtml(post.authorName || '匿名玩家')}</span>
          <span class="post-time">${timeLabel(created)}</span>
        </div>
      </div>
      <div class="post-actions">
        <button class="post-action" type="button" data-role="like">${icon('heart')}<span>${post.likes || 0}</span></button>
        <button class="post-action" type="button" data-role="comment">${icon('comment')}<span>${post.comments?.length || 0}</span></button>
      </div>
    </div>`;

  const likeButton = card.querySelector('[data-role="like"]');
  likeButton.addEventListener('click', async () => {
    if (likeButton.classList.contains('is-liked')) return;
    likeButton.classList.add('is-liked');
    try {
      const updated = await api.communityAction({ action: 'like', id: post.id });
      post.likes = updated.likes ?? post.likes + 1;
      likeButton.querySelector('span').textContent = post.likes;
    } catch (error) {
      likeButton.classList.remove('is-liked');
      toast(error.message, 3000);
    }
  });

  const commentButton = card.querySelector('[data-role="comment"]');
  commentButton.addEventListener('click', () => {
    let box = card.querySelector('.comment-box');
    if (box) {
      box.remove();
      return;
    }
    box = document.createElement('div');
    box.className = 'comment-box';
    box.innerHTML = `
      <textarea class="comment-input" rows="2" data-hint="写下你的评论…"></textarea>
      <div class="comment-foot">
        <span class="comment-hint">友善交流</span>
        <button class="comment-send" type="button">发送</button>
      </div>`;
    card.appendChild(box);
    const input = box.querySelector('.comment-input');
    setFieldHint(input, '写下你的评论…');
    input.focus();
    box.querySelector('.comment-send').addEventListener('click', async () => {
      const text = input.value.trim();
      if (!text) return;
      const account = selectedAccount();
      try {
        const updated = await api.communityAction({ action: 'comment', id: post.id, authorName: account?.name || '玩家', text });
        post.comments = updated.comments || [...(post.comments || []), { text }];
        commentButton.querySelector('span').textContent = post.comments.length;
        box.remove();
      } catch (error) {
        toast(error.message, 3000);
      }
    });
  });

  return card;
}

function renderContent(text, images) {
  let html = '';
  if (text) html += `<p class="post-text">${escapeHtml(text)}</p>`;
  if (images.length === 1) {
    html += `<img class="post-image" src="${escapeHtml(images[0])}" alt="" loading="lazy">`;
  } else if (images.length > 1) {
    const visible = images.slice(0, 4);
    html += `<div class="post-image-grid">${visible.map((src, index) => `
      <div class="post-image-cell">
        <img src="${escapeHtml(src)}" alt="" loading="lazy">
        ${index === visible.length - 1 && images.length > visible.length ? `<span class="post-image-more">+${images.length - visible.length}</span>` : ''}
      </div>`).join('')}</div>`;
  }
  return html;
}

function defaultAvatar(name = '') {
  const letter = (name || 'N').trim().charAt(0).toUpperCase() || 'N';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" rx="32" fill="#9aa7b8"/><text x="32" y="41" font-size="28" text-anchor="middle" fill="#fff" font-family="sans-serif">${letter.replace(/[<>&]/g, '')}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function timeLabel(date) {
  const diff = Date.now() - date.getTime();
  if (diff < 60000) return '刚刚';
  if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟前`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)} 小时前`;
  if (diff < 86400000 * 7) return `${Math.floor(diff / 86400000)} 天前`;
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
}

/* ------------------------------ 发布框 ------------------------------ */

function openComposer() {
  const account = selectedAccount();
  const sheet = document.createElement('div');
  sheet.className = 'publish-sheet is-open';
  sheet.innerHTML = `
    <header class="publish-head">
      <button class="publish-cancel" type="button" data-role="cancel">取消</button>
      <span class="publish-title">发布动态</span>
      <button class="publish-submit" type="button" data-role="submit">发布</button>
    </header>
    <div class="publish-editor">
      <textarea class="publish-text" data-hint="分享你的游戏瞬间…" data-role="text"></textarea>
      <div class="publish-images" data-role="images"></div>
    </div>
    <div class="publish-attach">
      <button class="attach-button" type="button" data-role="at" aria-label="提及">${icon('at')}</button>
      <button class="attach-button" type="button" data-role="topic" aria-label="话题">${icon('hashtag')}</button>
      <button class="attach-button" type="button" data-role="image" aria-label="图片">${icon('image')}</button>
      <button class="attach-button" type="button" data-role="link" aria-label="链接">${icon('link')}</button>
    </div>`;

  document.body.appendChild(sheet);
  const text = sheet.querySelector('[data-role="text"]');
  const imagesBox = sheet.querySelector('[data-role="images"]');
  setFieldHint(text, '分享你的游戏瞬间…');
  const imageUrls = [];
  text.focus();

  sheet.querySelector('[data-role="cancel"]').addEventListener('click', () => sheet.remove());

  sheet.querySelector('[data-role="at"]').addEventListener('click', () => insertAtCursor(text, '@'));
  sheet.querySelector('[data-role="topic"]').addEventListener('click', () => insertAtCursor(text, '#'));
  sheet.querySelector('[data-role="link"]').addEventListener('click', () => insertAtCursor(text, 'https://'));

  sheet.querySelector('[data-role="image"]').addEventListener('click', () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.multiple = true;
    input.addEventListener('change', async () => {
      for (const file of input.files || []) {
        if (file.size > 4 * 1024 * 1024) {
          toast('单张图片不能超过 4MB', 3000);
          continue;
        }
        const dataUrl = await readAsDataURL(file);
        imageUrls.push(dataUrl);
        const thumb = document.createElement('div');
        thumb.className = 'publish-thumb';
        thumb.innerHTML = `<img src="${dataUrl}" alt=""><button type="button" aria-label="移除">${icon('close')}</button>`;
        thumb.querySelector('button').addEventListener('click', () => {
          const index = imageUrls.indexOf(dataUrl);
          if (index >= 0) imageUrls.splice(index, 1);
          thumb.remove();
        });
        imagesBox.appendChild(thumb);
      }
    });
    input.click();
  });

  sheet.querySelector('[data-role="submit"]').addEventListener('click', async () => {
    const value = text.value.trim();
    if (!value) {
      toast('说点什么再发布吧');
      return;
    }
    try {
      await api.communityAction({
        action: 'create',
        authorName: account?.name || '玩家',
        authorAvatar: account?.avatarUrl || '',
        text: value,
        images: imageUrls,
        channel: appState.communityTab === 'topics' ? 'topics' : 'recommended'
      });
      sheet.remove();
      toast('动态已发布');
      loadFeed().catch(error => toast(error.message, 3000));
    } catch (error) {
      toast(error.message, 4000);
    }
  });
}

function insertAtCursor(input, text) {
  const start = input.selectionStart ?? input.value.length;
  const end = input.selectionEnd ?? input.value.length;
  input.value = `${input.value.slice(0, start)}${text}${input.value.slice(end)}`;
  input.focus();
  input.selectionStart = input.selectionEnd = start + text.length;
}

function readAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export const onEnter = loadFeed;
export const render = renderCommunity;
