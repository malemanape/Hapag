/** Client-side role navigation and real account name, backed by GET /api/me. */
import { api } from '../api/client';
import { supabase } from '../api/supabase';
import type { BackendUser } from '../api/partner-data';
import type { Role } from '../data/types';

let accountPromise: Promise<BackendUser> | undefined;
let accountUserId: string | undefined;
let displayedUserId: string | undefined;
let sessionRevision = 0;
let leaving = false;
function clearCache() {
  accountPromise = undefined; accountUserId = undefined; sessionRevision++;
  try { sessionStorage.removeItem('hapag-verified-account'); sessionStorage.removeItem('hapag-idle'); } catch { /* storage unavailable */ }
}
export async function currentAccount(): Promise<BackendUser> {
  const { data } = await supabase.auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw { status:401, message:'Please sign in first.' };
  if (accountUserId !== id) { accountPromise=undefined; accountUserId=id; }
  const revision = sessionRevision;
  accountPromise ??= api.account.me().catch((error: unknown) => {
    if (accountUserId === id) accountPromise = undefined;
    throw error;
  });
  const user = await accountPromise;
  if (user.id !== id || revision !== sessionRevision || leaving) throw { status:401, message:'Your session changed. Sign in again.' };
  return user;
}
export async function signOut(): Promise<void> {
  leaving = true; clearCache();
  document.querySelector<HTMLElement>('[data-required-role]')?.setAttribute('hidden','');
  try { await supabase.auth.signOut({scope:'local'}); } finally { window.location.assign('/login'); }
}

const homeFor: Record<Role, string> = {
  buyer: '/buyer/shop', seller: '/seller', partner: '/partner', admin: '/admin',
};

export async function requireRole(role: Role): Promise<BackendUser> {
  const user = await currentAccount();
  if (user.status === "banned") throw {status:403,message:"This account has been suspended."};
  if (user.status !== 'active') {
    throw { status: 403, message: 'Your account needs administrator approval before you can use this page.' };
  }
  if (user.role !== role) {
    leaving = true; clearCache();
    document.querySelector<HTMLElement>('[data-required-role]')?.setAttribute('hidden','');
    window.location.replace(homeFor[user.role] ?? '/login');
    throw { status: 403, message: 'Redirecting to your account dashboard.' };
  }
  return user;
}

export function setAccountName(name: string): void {
  document.querySelectorAll<HTMLElement>('.sidebar .account-name, .profile .username')
    .forEach((element) => { element.textContent = name; });
  document.querySelectorAll<HTMLElement>('.sidebar .account .avatar, .profile .avatar')
    .forEach((element) => { element.textContent = name.charAt(0).toUpperCase(); });
  const usernameField = document.querySelector<HTMLInputElement>('#username-field');
  if (usernameField) usernameField.value = name;
}

export async function initAccountUi(): Promise<void> {
  const app = document.querySelector<HTMLElement>('[data-required-role]');
  if (!app) return;
  window.addEventListener('pageshow', event => { if (event.persisted) window.location.reload(); });
  const required = app.dataset.requiredRole as Role;
  const loading = document.querySelector<HTMLElement>('[data-auth-loading]');
  const logout = document.querySelectorAll<HTMLAnchorElement>('.sidebar a.logout');
  logout.forEach((link) => link.addEventListener('click', (event) => {
    event.preventDefault();
    void signOut();
  }));

  try {
    const { data } = await supabase.auth.getSession();
    const session = data.session;
    if (!session) throw { status: 401, message: 'Please sign in first.' };
    displayedUserId = session.user.id;
    // Supabase shares sessions across same-origin tabs. Never leave the old role
    // visible after a sign-out or a different user signs in elsewhere.
    supabase.auth.onAuthStateChange((_event, next) => {
      if (leaving || next?.user.id === displayedUserId) return;
      leaving = true; clearCache(); app.hidden = true;
      if (loading) { loading.hidden = false; loading.textContent='Your session changed. Redirecting…'; }
      window.setTimeout(() => window.location.replace('/login'), 0);
    });
    // A short-lived, same-user UI cache avoids a full-screen flash. All API
    // calls and the background account check still enforce server permissions.
    try {
      const cached = JSON.parse(sessionStorage.getItem('hapag-verified-account') ?? 'null');
      if (cached?.id === session.user.id && cached.role === required &&
          Date.now() - cached.at < 5 * 60_000) {
        setAccountName(cached.username);
        app.hidden = false;
        if (loading) loading.hidden = true;
      }
    } catch { /* storage unavailable */ }
    const account = await requireRole(required);
    if (leaving || account.id !== displayedUserId) return;
    try { sessionStorage.setItem('hapag-verified-account', JSON.stringify({
      id: account.id, role: account.role, username: account.username, at: Date.now(),
    })); } catch { /* storage unavailable */ }
    startIdleWarning(account.id);
    void updateNotificationBadge();
    setAccountName(account.username);
    app.hidden = false;
    if (loading) loading.hidden = true;
  } catch (error) {
    if(leaving) return;
    app.hidden = true;
    try { sessionStorage.removeItem('hapag-verified-account'); } catch { /* storage unavailable */ }
    if (loading) loading.hidden = false;
    const code = (error as { status?: number })?.status;
    if (code === 401) {
      window.location.replace('/login');
      return;
    }
    if (loading) {
      const message = (error as { message?: string })?.message || "Cannot load your account. Please refresh or sign in again.";
      const suspended = /suspend|banned/i.test(message);
      const card = document.createElement("section"); card.className="panel auth-access-card";
      const icon = document.createElement("span"); icon.className="auth-access-icon"; icon.textContent="!"; icon.setAttribute("aria-hidden","true");
      const heading=document.createElement("h1"); heading.textContent=suspended ? "Account suspended" : "Account access unavailable";
      const text=document.createElement("p"); text.textContent=suspended ? "Your account has been suspended by an administrator. Contact the Hapag team if you believe this is a mistake." : message;
      const login=document.createElement("a"); login.href="/login"; login.className="btn btn-primary"; login.textContent="← Back to login";
      login.addEventListener("click",e=>{e.preventDefault();void signOut();});
      card.append(icon,heading,text,login);
      if (!suspended && code !== 403) {const retry=document.createElement("button"); retry.type="button"; retry.className="btn"; retry.textContent="Try again"; retry.onclick=()=>location.reload(); card.append(retry);}
      loading.replaceChildren(card); loading.setAttribute("role","alert");
    }
  }
}


function startIdleWarning(userId: string): void {
  const key = `hapag-idle:${userId}`;
  let stored: string[] | undefined;
  try { stored = localStorage.getItem(key)?.split(':'); } catch { /* storage unavailable */ }
  let last = stored?.[0] === userId ? Number(stored[1]) : Date.now();
  if (!Number.isFinite(last)) last = Date.now();
  const remember = () => { try { localStorage.setItem(key, `${userId}:${last}`); } catch { /* storage unavailable */ } };
  remember();
  const dialog = document.createElement('dialog');
  dialog.className = 'panel';
  dialog.style.cssText = 'max-width: min(440px, 90vw); padding: 24px; margin: auto; color: var(--text); background: var(--s2); border: 1px solid var(--muted); border-radius: 16px;';
  const title = document.createElement('h2'); title.textContent = 'Still there?';
  const message = document.createElement('p'); message.textContent = 'You have been inactive for 25 minutes. You will be signed out after 30 minutes of inactivity.';
  const stay = document.createElement('button'); stay.type = 'button'; stay.className = 'btn btn-primary'; stay.textContent = 'Stay signed in';
  const leave = document.createElement('button'); leave.type = 'button'; leave.className = 'btn'; leave.textContent = 'Sign out';
  title.id = 'idle-dialog-title'; dialog.setAttribute('aria-labelledby', title.id);
  const buttons=document.createElement("div"); buttons.style.cssText="display:flex;flex-wrap:wrap;gap:12px;margin-top:16px"; buttons.append(stay,leave);message.style.marginTop="8px";dialog.append(title, message, buttons); document.body.append(dialog);
  const reset = () => { last = Date.now(); remember(); };
  stay.onclick = () => { reset(); dialog.close(); };
  leave.onclick = () => void signOut();
  dialog.addEventListener('cancel', e => e.preventDefault());
  let signingOut = false;
  const check = () => {
    if (signingOut || leaving) return;
    try { const shared=localStorage.getItem(key)?.split(':'); if(shared?.[0] === userId && Number.isFinite(Number(shared[1]))) last=Math.max(last,Number(shared[1])); } catch { /* storage unavailable */ }
    const idle = Date.now() - last;
    if (idle >= 30 * 60_000) { signingOut = true; void signOut(); return; }
    if (idle >= 25 * 60_000 && !dialog.open) dialog.showModal();
    else if (idle < 25 * 60_000 && dialog.open) dialog.close();
  };
  const activity = () => { check(); if (!dialog.open && Date.now() - last < 30 * 60_000) reset(); };
  document.addEventListener('pointerdown', activity);
  document.addEventListener('keydown', activity);
  document.addEventListener('visibilitychange', check);
  window.setInterval(check, 1000); check();
}

async function updateNotificationBadge() {
  try {
    const { request } = await import('../api/client');
    const notifications = await request<{readAt:string|null}[]>('GET','/notifications');
    if(leaving) return;
    const count = notifications.filter(x=>!x.readAt).length;
    document.querySelectorAll<HTMLElement>('[data-live-unread]').forEach(node=>{node.hidden=!count; node.textContent=String(count); node.setAttribute('aria-label',`${count} unread`);});
  } catch { /* no fabricated count when API is unavailable */ }
}
