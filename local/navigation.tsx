import React,{useEffect,useMemo,useState,useSyncExternalStore} from 'react'
const onChange=(cb:any)=>{window.addEventListener('popstate',cb);return ()=>window.removeEventListener('popstate',cb)}
const read=()=>location.search
export function useSearchParams(){const v=useSyncExternalStore(onChange,read);return useMemo(()=>new URLSearchParams(v),[v])}
export const usePathname=()=>location.pathname
const go=(href:string)=>{history.pushState(null,'',href);window.dispatchEvent(new Event('popstate'))}
export const useRouter=()=>({push:go,refresh:()=>location.reload()})
export default function Link({href,prefetch,...rest}:any){return <a href={href} {...rest} onClick={e=>{rest.onClick?.(e);if(!e.defaultPrevented&&!e.metaKey&&!e.ctrlKey&&location.pathname==='/admin/usine'&&href.startsWith('/admin/usine')){e.preventDefault();go(href)}}}/>}
