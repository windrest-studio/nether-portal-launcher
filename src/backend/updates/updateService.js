export class UpdateService {
  constructor(config) {
    this.config = config;
  }

  async check() {
    const url = this.config.app.updateManifestUrl;
    if (!url) return { currentVersion: this.config.app.version, latestVersion: this.config.app.version, hasUpdate: false, channel: this.config.app.stableUpdateChannel, notes: '' };
    const response = await fetch(url, { headers: { 'user-agent': this.config.network.userAgent } });
    if (!response.ok) throw new Error(`Update manifest HTTP ${response.status}`);
    const manifest = await response.json();
    return { currentVersion: this.config.app.version, latestVersion: manifest.version, hasUpdate: manifest.version !== this.config.app.version, channel: manifest.channel || this.config.app.stableUpdateChannel, notes: manifest.notes || '', url: manifest.url || '' };
  }
}
