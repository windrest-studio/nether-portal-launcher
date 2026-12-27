import { handleRelay } from '../../relay-core.mjs';

export const config = {
  path: '/api/minecraft-services'
};

export default async function minecraftServices(request) {
  return handleRelay(request, { RELAY_KEY: process.env.RELAY_KEY || '' });
}
