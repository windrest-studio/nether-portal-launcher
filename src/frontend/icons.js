const definitions = {
  home: ['Home', 'M3 10.5 12 3l9 7.5V21a1 1 0 0 1-1 1h-5v-6H8v6H4a1 1 0 0 1-1-1z'],
  download: ['Download', 'M12 3v12m0 0 5-5m-5 5-5-5M4 20h16'],
  community: ['Community', 'M7 11a4 4 0 1 1 8 0 4 4 0 0 1-8 0Zm-4 9a7 7 0 0 1 14 0M17 7a3 3 0 0 1 0 6m2 7a5 5 0 0 0-3-4'],
  manage: ['Manage', 'M4 5h16M6 5v14h12V5M9 9h6m-6 4h6m-6 4h3'],
  settings: ['Settings', 'M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8Zm8.5 4a8.8 8.8 0 0 0-.1-1l2-1.5-2-3.5-2.4 1a9 9 0 0 0-1.8-1L16 3h-4l-.3 3a8 8 0 0 0-1.8 1l-2.4-1-2 3.5 2 1.5a8.8 8.8 0 0 0 0 2l-2 1.5 2 3.5 2.4-1a8 8 0 0 0 1.8 1l.3 3h4l.3-3a9 9 0 0 0 1.8-1l2.4 1 2-3.5-2-1.5c.1-.3.1-.7.1-1Z'],
  search: ['Search', 'm21 21-4.4-4.4M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15Z'],
  plus: ['Add', 'M12 5v14M5 12h14'],
  check: ['Check', 'M4 12.5 9.2 18 20 6'],
  close: ['Close', 'M6 6l12 12M18 6 6 18'],
  chevronDown: ['Open', 'm6 9 6 6 6-6'],
  triangle: ['Menu', 'm8 6 8 6-8 6Z'],
  filter: ['Filter', 'M4 5h16l-6 7v5l-4 2v-7Z'],
  heart: ['Like', 'M20.5 8.8c0 5.5-8.5 10.7-8.5 10.7S3.5 14.3 3.5 8.8A4.7 4.7 0 0 1 12 6a4.7 4.7 0 0 1 8.5 2.8Z'],
  comment: ['Comment', 'M4 5h16v11H8l-4 4Z'],
  at: ['Mention', 'M16 8v5a4 4 0 1 0 4 0v-1a8 8 0 1 0-3 6M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z'],
  hashtag: ['Topic', 'M9 4 7 20M17 4l-2 16M4 9h16M3 15h16'],
  image: ['Image', 'M4 5h16v14H4Zm3 10 3-3 3 3 2-2 3 3M8 9h.01'],
  link: ['Link', 'M10 13a5 5 0 0 0 7 0l2-2a5 5 0 0 0-7-7l-1.2 1.2M14 11a5 5 0 0 0-7 0l-2 2a5 5 0 0 0 7 7l1.2-1.2'],
  play: ['Launch', 'M8 5v14l11-7Z'],
  pause: ['Pause', 'M8 5v14M16 5v14'],
  stop: ['Stop', 'M7 7h10v10H7Z'],
  refresh: ['Refresh', 'M20 6v5h-5M4 18v-5h5M19 11a7 7 0 0 0-12-4M5 13a7 7 0 0 0 12 4'],
  account: ['Account', 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0'],
  skin: ['Skin', 'M7 4h10l2 5-3 2v9H8v-9L5 9Z'],
  java: ['Java', 'M8 18h8M9 14h6M10 10c4-2 4-4 1-6M14 10c4-2 4-4 1-6M7 20h10'],
  memory: ['Memory', 'M7 7h10v10H7ZM4 9h3M4 15h3M17 9h3M17 15h3M9 4v3M15 4v3M9 17v3M15 17v3'],
  window: ['Window', 'M4 5h16v14H4Zm0 4h16'],
  language: ['Language', 'M4 5h9M8.5 5v3M6 8c1 3 4 6 8 7M13 8c-1 4-4 7-9 8M14 19l4-9 4 9m-6-3h4'],
  network: ['Network', 'M4 12a14 14 0 0 1 16 0M7 15a9 9 0 0 1 10 0M10 18a4 4 0 0 1 4 0M12 21h.01'],
  backup: ['Backup', 'M5 12a7 7 0 0 1 13.6-2M19 5v5h-5M19 12a7 7 0 0 1-13.6 2M5 19v-5h5'],
  terminal: ['Terminal', 'M4 5h16v14H4Zm3 4 3 3-3 3m6 0h4'],
  shield: ['Security', 'M12 3 20 6v6c0 5-3.4 8-8 9-4.6-1-8-4-8-9V6Z'],
  server: ['Server', 'M5 5h14v6H5Zm0 8h14v6H5Zm3-5h.01M8 16h.01'],
  package: ['Package', 'm12 3 8 4.5v9L12 21l-8-4.5v-9Zm0 0v9m8-4.5-8 4.5-8-4.5'],
  world: ['World', 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18'],
  shader: ['Shader', 'M4 18c4-6 12-6 16 0M6 14c3-4 9-4 12 0M9 10h6M12 4v3'],
  mod: ['Mod', 'M9 3h6v4h4v6h-4v4H9v-4H5V7h4Z'],
  folder: ['Folder', 'M3 6h7l2 2h9v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z'],
  clock: ['Clock', 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-13v5l3 2'],
  upload: ['Upload', 'M12 19V7m0 0-5 5m5-5 5 5M4 21h16'],
  keyboard: ['Keyboard', 'M4 7h16v10H4Zm3 3h.01M10 10h.01M13 10h.01M16 10h.01M7 14h10'],
  spark: ['Spark', 'M12 3l2 6 6 3-6 2-2 7-2-7-6-2 6-3Zm7 1 1 3 3 1-3 1-1 3-1-3-3-1 3-1Z'],
  trash: ['Delete', 'M5 7h14M10 11v6M14 11v6M8 7l1-3h6l1 3m-9 0 1 14h8l1-14'],
  logo: ['Logo', 'M12 3 20 8v8l-8 5-8-5V8Zm0 4-4 2.5v4.8l4 2.5 4-2.5V9.5Zm0 3.2 2 1.2v2.4l-2 1.2-2-1.2v-2.4Z']
};

export function icon(name, options = {}) {
  const [title, ...paths] = definitions[name] || definitions.plus;
  const label = options.label || title;
  return `<svg class="icon" viewBox="0 0 24 24" role="img" aria-label="${label}">${paths.map(path => `<path d="${path}"/>`).join('')}</svg>`;
}

export function iconNames() {
  return Object.freeze(Object.keys(definitions));
}
