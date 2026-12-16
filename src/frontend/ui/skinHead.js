const headCache = new Map();
const DEFAULT_SKIN = '/assets/skins/steve.png';

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('skin texture unavailable'));
    image.src = url;
  });
}

function cropHead(image) {
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  if (!width || !height) throw new Error('empty skin texture');
  if (height / width > 1.1) throw new Error('not a skin texture');
  const scale = width / 64;
  if (height < 32 * scale) throw new Error('skin texture too small');

  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('canvas unavailable');
  context.imageSmoothingEnabled = false;
  context.clearRect(0, 0, 64, 64);
  context.drawImage(image, 8 * scale, 8 * scale, 8 * scale, 8 * scale, 0, 0, 64, 64);
  if (height >= 64 * scale) {
    context.drawImage(image, 40 * scale, 8 * scale, 8 * scale, 8 * scale, 0, 0, 64, 64);
  }
  return canvas.toDataURL('image/png');
}

function textureHead(url) {
  if (!headCache.has(url)) {
    const pending = loadImage(url)
      .then(cropHead)
      .catch(error => {
        headCache.delete(url);
        throw error;
      });
    headCache.set(url, pending);
  }
  return headCache.get(url);
}

function defaultHead() {
  return textureHead(DEFAULT_SKIN);
}

function headNode(node) {
  let image = node.querySelector('img');
  if (!image) {
    image = document.createElement('img');
    image.alt = '';
    image.decoding = 'async';
    image.setAttribute('aria-hidden', 'true');
    node.replaceChildren(image);
  }
  return image;
}

function setHead(node, src) {
  const image = headNode(node);
  image.onerror = null;
  image.src = src;
  node.classList.remove('is-loading');
}

export function skinTextureUrl(account) {
  if (account?.skin) return account.skin;
  if (account?.type === 'microsoft' && account.uuid) return `https://crafatar.com/skins/${account.uuid}`;
  return DEFAULT_SKIN;
}

export function headSource(account) {
  if (account?.skin) return { kind: 'texture', url: account.skin };
  if (account?.type === 'microsoft' && account.uuid) {
    return { kind: 'image', url: `https://crafatar.com/avatars/${account.uuid}?size=64&overlay` };
  }
  return { kind: 'texture', url: DEFAULT_SKIN };
}

export function paintSkinHead(node, account) {
  if (!node) return;
  const source = headSource(account);
  const token = `${source.kind}:${source.url}`;
  node.dataset.headToken = token;
  node.classList.add('is-loading');

  if (source.kind === 'image') {
    const image = headNode(node);
    image.onerror = () => {
      if (node.dataset.headToken !== token) return;
      defaultHead().then(src => {
        if (node.dataset.headToken === token) setHead(node, src);
      }).catch(() => node.classList.remove('is-loading'));
    };
    image.src = source.url;
    node.classList.remove('is-loading');
    return;
  }

  textureHead(source.url)
    .then(src => {
      if (node.dataset.headToken === token) setHead(node, src);
    })
    .catch(() => defaultHead().then(src => {
      if (node.dataset.headToken === token) setHead(node, src);
    }).catch(() => node.classList.remove('is-loading')));
}
