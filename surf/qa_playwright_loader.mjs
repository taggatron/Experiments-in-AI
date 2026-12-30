import {pathToFileURL} from 'node:url';
import {homedir} from 'node:os';
export function resolve(specifier,context,nextResolve){
 if(specifier==='playwright')return {url:pathToFileURL(homedir()+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs').href,shortCircuit:true};
 return nextResolve(specifier,context);
}
