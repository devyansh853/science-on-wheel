import React,{createContext,useContext,useEffect,useMemo,useState} from 'react';
import {api} from './api';
import { InvalidationProvider, useInvalidation } from './invalidation';
export type User={
  id:string;
  username:string;
  email:string;
  name:string;
  role:'USER'|'ADMIN';
  accountType?:'SCHOOL'|'STUDENT';
  schoolName?:string|null;
  district?:string|null;
  state?:string|null;
  phone?:string|null;
  udiseCode?:string|null;
  schoolType?:string|null;
  board?:string|null;
  medium?:string|null;
  cityVillage?:string|null;
  pinCode?:string|null;
  establishedYear?:string|null;
  address?:string|null;
  principalName?:string|null;
  principalPhone?:string|null;
  principalEmail?:string|null;
  isActive?:boolean;
  createdAt?:string;
  registrations?:any[];
  deletion?:{allowed:boolean;reason:string|null};
};
type AuthCtx={user:User|null;login:(username:string,password:string)=>Promise<User>;logout:()=>void;refresh:()=>Promise<void>};
const C=createContext<AuthCtx|null>(null);
function clearSession() {
  localStorage.removeItem('sow_token');
  localStorage.removeItem('sow_user');
}
function cachedUser(): User | null {
  if (!localStorage.getItem('sow_token')) return null;
  try {
    const user = JSON.parse(localStorage.getItem('sow_user') || 'null');
    return user?.id && (user.role === 'USER' || user.role === 'ADMIN') ? user : null;
  } catch { return null; }
}
function AuthProviderInner({children}:{children:React.ReactNode}) {
  const [user, setUser] = useState<User | null>(cachedUser);
  const refreshRef = React.useRef<(() => Promise<void>) | undefined>(undefined);
  useEffect(() => {
    const token = localStorage.getItem('sow_token');
    if (!token) { clearSession(); setUser(null); return; }
    let active = true;
    api.get('/auth/me').then(r => {
      if (!active || localStorage.getItem('sow_token') !== token) return;
       if (!r.data.isActive) { clearSession(); setUser(null); return; }
       setUser(r.data);
       localStorage.setItem('sow_user', JSON.stringify(r.data));
    }).catch(error => {
      const currentToken = localStorage.getItem('sow_token');
      if (!active || (currentToken && currentToken !== token)) return;
      if (error.response?.status === 401 || error.response?.status === 403) {
        clearSession(); setUser(null);
      }
    });
    return () => { active = false; };
  }, []);
  refreshRef.current = async () => {
    try {
      const r = await api.get('/auth/me');
      if (!r.data.isActive) { clearSession(); setUser(null); location.href = '/'; return; }
      setUser(r.data); localStorage.setItem('sow_user', JSON.stringify(r.data));
    } catch (error: any) {
      if (error.response?.status === 401 || error.response?.status === 403 || error.response?.status === 404) { clearSession(); setUser(null); location.href = '/'; }
    }
  };
  useInvalidation('users', event => { if ((!event.id || event.id === user?.id) && refreshRef.current) void refreshRef.current(); });
  const value = useMemo(() => ({
    user,
    login: async (username:string, password:string) => {
      const r = await api.post('/auth/login', {username,password});
      localStorage.setItem('sow_token', r.data.token);
      localStorage.setItem('sow_user', JSON.stringify(r.data.user));
      setUser(r.data.user);
      window.dispatchEvent(new Event('sow-auth-changed'));
      return r.data.user;
    },
     logout: () => { clearSession(); setUser(null); window.dispatchEvent(new Event('sow-auth-changed')); location.href = '/'; },
    refresh: async () => {
      try {
        const r = await api.get('/auth/me');
         if (!r.data.isActive) { clearSession(); setUser(null); location.href = '/'; return; }
         setUser(r.data);
         localStorage.setItem('sow_user', JSON.stringify(r.data));
      } catch (error: any) {
        if (error.response?.status === 401 || error.response?.status === 403) { clearSession(); setUser(null); }
        throw error;
      }
    }
  }), [user]);
  return <C.Provider value={value}>{children}</C.Provider>;
}
export function AuthProvider({children}:{children:React.ReactNode}) { return <InvalidationProvider><AuthProviderInner>{children}</AuthProviderInner></InvalidationProvider>; }
export function useAuth(){const c=useContext(C);if(!c)throw new Error('useAuth must be used inside AuthProvider');return c}
