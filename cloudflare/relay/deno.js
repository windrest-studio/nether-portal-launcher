import { handleRelay } from './relay-core.mjs';

export default {
  fetch(request) {
    return handleRelay(request, { RELAY_KEY: Deno.env.get('RELAY_KEY') || '' });
  }
};
