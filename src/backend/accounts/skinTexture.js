const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const MAX_SKIN_BYTES = 512 * 1024;
const SKIN_TIMEOUT_MS = 4000;

function isHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

/** 把皮肤 PNG 下载成 data URL，浏览器裁头时不受跨域限制。失败按没有皮肤处理。 */
export async function fetchSkinDataUrl(url, timeoutMs = SKIN_TIMEOUT_MS) {
  if (!url || !isHttpUrl(url)) return '';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { accept: 'image/png,image/*;q=0.8' }
    });
    if (!response.ok) return '';
    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length === 0 || buffer.length > MAX_SKIN_BYTES) return '';
    if (!buffer.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)) return '';
    return `data:image/png;base64,${buffer.toString('base64')}`;
  } catch {
    return '';
  } finally {
    clearTimeout(timer);
  }
}

/** 解析 Yggdrasil profile 里的 textures 属性，得到皮肤地址与模型。 */
export function parseTexturesProperty(properties) {
  if (!Array.isArray(properties)) return { skinUrl: '', model: 'steve' };
  const entry = properties.find(item => item && item.name === 'textures' && typeof item.value === 'string');
  if (!entry) return { skinUrl: '', model: 'steve' };
  try {
    const payload = JSON.parse(Buffer.from(entry.value, 'base64').toString('utf8'));
    const skin = payload?.textures?.SKIN;
    return {
      skinUrl: typeof skin?.url === 'string' ? skin.url : '',
      model: skin?.metadata?.model === 'slim' ? 'alex' : 'steve'
    };
  } catch {
    return { skinUrl: '', model: 'steve' };
  }
}

export async function fetchYggdrasilSkin(root, uuid) {
  if (!uuid) return { skin: '', model: 'steve' };
  try {
    const response = await fetch(`${root}/sessionserver/session/minecraft/profile/${encodeURIComponent(uuid)}`, {
      headers: { accept: 'application/json' }
    });
    if (!response.ok) return { skin: '', model: 'steve' };
    const payload = await response.json();
    const parsed = parseTexturesProperty(payload?.properties);
    const skin = await fetchSkinDataUrl(parsed.skinUrl);
    return { skin, model: parsed.model };
  } catch {
    return { skin: '', model: 'steve' };
  }
}

export async function resolveMicrosoftSkin(profile) {
  const skins = Array.isArray(profile?.skins) ? profile.skins : [];
  const active = skins.find(item => item?.state === 'ACTIVE') || skins[0];
  const skin = await fetchSkinDataUrl(active?.url || '');
  return { skin, model: active?.variant === 'SLIM' ? 'alex' : 'steve' };
}