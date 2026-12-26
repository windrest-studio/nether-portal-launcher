import { spawn } from 'node:child_process';
import { delimiter, join } from 'node:path';
import { classpathForVersion } from './downloadPlanner.js';
import { currentRuleContext } from './ruleEvaluator.js';
import { resolveArgumentList, replaceArgumentVariables } from './argumentBuilder.js';
import { detectJava } from './javaRuntime.js';

function accountVariables(account) {
  if (!account) throw new Error('No account selected');
  return {
    auth_player_name: account.name,
    auth_uuid: String(account.uuid || '').replaceAll('-', ''),
    auth_access_token: account.accessToken || '0',
    user_type: account.type === 'microsoft' ? 'msa' : 'legacy',
    user_properties: '{}',
    clientid: '',
    auth_xuid: ''
  };
}

export class LauncherService {
  constructor(config, versionService, accountStore) {
    this.config = config;
    this.versionService = versionService;
    this.accountStore = accountStore;
    this.processes = new Map();
  }

  async buildLaunchPlan({ versionId, javaPath = '', memoryMinMb, memoryMaxMb, gameDirectory = '' }) {
    if (typeof this.accountStore.ensureFreshSelectedAccount === 'function') await this.accountStore.ensureFreshSelectedAccount();
    const account = this.accountStore.getSelectedAccount();
    const versionJson = await this.versionService.getVersionJson(versionId);
    const context = currentRuleContext();
    const directories = this.versionService.directories;
    const java = await detectJava(javaPath);
    const gameDir = gameDirectory || this.versionService.base;
    const nativeDir = join(directories.natives, versionId);
    const assetsRoot = directories.assets;
    const classpath = classpathForVersion(versionJson, directories, context);
    const variables = {
      ...accountVariables(account),
      version_name: versionJson.id,
      game_directory: gameDir,
      assets_root: assetsRoot,
      assets_index_name: versionJson.assets,
      natives_directory: nativeDir,
      launcher_name: this.config.app.name,
      launcher_version: this.config.app.version,
      classpath: classpath.join(delimiter),
      resolution_width: String(this.config.minecraft.defaultWindowWidth),
      resolution_height: String(this.config.minecraft.defaultWindowHeight)
    };
    const jvmArgs = replaceArgumentVariables(resolveArgumentList(versionJson.arguments?.jvm, versionJson.minecraftArguments ? '' : '', context), variables);
    const gameArgs = replaceArgumentVariables(resolveArgumentList(versionJson.arguments?.game, versionJson.minecraftArguments, context), variables);
    const min = Number(memoryMinMb || this.config.minecraft.defaultMemoryMinMb);
    const max = Number(memoryMaxMb || this.config.minecraft.defaultMemoryMaxMb);
    const command = [
      java.executable,
      `-Xms${min}M`,
      `-Xmx${max}M`,
      `-Djava.library.path=${nativeDir}`,
      ...jvmArgs.filter(Boolean),
      versionJson.mainClass,
      ...gameArgs.filter(Boolean)
    ];
    return { versionId, account: account ? { id: account.id, name: account.name, type: account.type, loginMethodLabel: account.loginMethodLabel } : null, java, gameDirectory: gameDir, command, classpath, mainClass: versionJson.mainClass, memory: { min, max } };
  }

  async launch(options) {
    const plan = await this.buildLaunchPlan(options);
    const [executable, ...args] = plan.command;
    const child = spawn(executable, args, { cwd: plan.gameDirectory, stdio: 'ignore', detached: true });
    const launchId = `${Date.now()}-${child.pid}`;
    this.processes.set(launchId, { child, plan, startedAt: new Date().toISOString() });
    child.unref();
    child.on('exit', () => this.processes.delete(launchId));
    return { launchId, pid: child.pid, plan: { ...plan, command: plan.command.map((part, index) => index === 0 ? part : part.includes(plan.account?.name || '\u0000') ? part : part) } };
  }
}
