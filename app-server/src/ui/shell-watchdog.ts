/**
 * Inline boot watchdog injected at the top of `<head>`. No dependencies, runs
 * before any other script/link tag so its capture-phase `error` listener is
 * registered before those tags start loading. Two failure signals:
 *   - a script/link `error` event (asset 404/network failure), or
 *   - a 10 s timeout without `window.__privosUiBooted` being set by the app's
 *     own bootstrap once it renders.
 * Either one replaces `#root` (or `document.body`) with a visible retry panel
 * and notifies the host frame via `postMessage` so the Hub can log it — but
 * only while `#root` is still empty. The watchdog exists to stop a blank
 * screen; an app that already rendered is booted even if it never set
 * `__privosUiBooted` (apps scaffolded before the flag existed), so its UI is
 * never wiped out from under the user. The host still hears a
 * `ui/boot-flag-missing` notice so the missing flag is visible.
 *
 * After boot, a lazily imported chunk can still be gone — the app was rebuilt or
 * upgraded while this document stayed open. Vite reports that as
 * `vite:preloadError`; the UI is left alone and the host hears the same
 * `ui/asset-load-failed`, so it can load the current shell.
 */
export const MCP_UI_SHELL_WATCHDOG_SCRIPT = `(function(){
function fail(){
if(window.__privosUiBooted)return;
var root=document.getElementById('root')||document.body;
if(root&&root.childElementCount>0){
window.__privosUiBooted=true;
try{parent.postMessage({method:'ui/boot-flag-missing'},'*');}catch(e){}
return;
}
if(root){root.innerHTML='<div style="font:14px system-ui;padding:24px;text-align:center">App assets unavailable — <button onclick="location.reload()">Retry</button></div>';}
try{parent.postMessage({method:'ui/asset-load-failed'},'*');}catch(e){}
}
window.addEventListener('error',function(e){
var t=e&&e.target;
if(!t||(t.tagName!=='SCRIPT'&&t.tagName!=='LINK'))return;
fail();
},true);
window.addEventListener('vite:preloadError',function(){
try{parent.postMessage({method:'ui/asset-load-failed'},'*');}catch(e){}
});
setTimeout(fail,10000);
})();`;
