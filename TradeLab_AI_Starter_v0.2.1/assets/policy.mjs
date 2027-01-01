const packaged=false
export const hosted=packaged || typeof location!=='undefined' && !['localhost','127.0.0.1','[::1]'].includes(location.hostname)
export function requireAccess(){
  if(hosted)throw Error('Hosted demo only. Market connections are disabled pending data permissions. Select Synthetic demo.')
}
