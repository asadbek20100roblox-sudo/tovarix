// Disposable, user-scoped catalog only. Never delete the financial outbox at sign-out.
async function catalog(mode: IDBTransactionMode, operation:(store:IDBObjectStore)=>IDBRequest) {
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{
    const request=indexedDB.open('tovarix-catalog',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('branches');
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
  try {
    return await new Promise<unknown>((resolve,reject)=>{
      const tx=db.transaction('branches',mode);
      const request=operation(tx.objectStore('branches'));
      tx.oncomplete=()=>resolve(request.result);
      tx.onabort=()=>reject(tx.error);
    });
  } finally { db.close(); }
}

export function cacheCatalog(key:string, data:unknown) {
  return catalog('readwrite',store=>store.put(data,key));
}
export function readCatalog(key:string) {
  return catalog('readonly',store=>store.get(key));
}
export function forgetCatalog(user:string) {
  return catalog('readwrite',store=>store.delete(IDBKeyRange.bound(user+'.',user+'.\uffff')));
}
