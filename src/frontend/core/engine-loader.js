import { api } from '../api.js';

export const ENGINE_MODES = Object.freeze({
  LOCAL_JAVA: 'local-java',
  BROWSER_WASM: 'browser-wasm'
});

export function createEngineLoader(transport) {
  if (!transport || typeof transport.launch !== 'function') throw new Error('Engine loader requires a launch transport');

  function capabilities() {
    return Object.freeze({
      mode: ENGINE_MODES.LOCAL_JAVA,
      detachedProcess: true,
      wasmRuntime: false,
      reason: '当前发行版通过本地 Java 运行时启动，浏览器 WASM 引擎由 engine/ 独立演进。'
    });
  }

  function plan(options) {
    return transport.launchPlan(options);
  }

  function launch(options) {
    return transport.launch(options);
  }

  return Object.freeze({ capabilities, plan, launch, mode: ENGINE_MODES.LOCAL_JAVA });
}

export const engineLoader = createEngineLoader(api);
