import {ProjectRecord} from './types';

const DB_NAME = 'lopaka';
const STORE = 'projects';

let connection: Promise<IDBDatabase> | null = null;

function connect(): Promise<IDBDatabase> {
    connection ??= new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, 1);
        request.onupgradeneeded = () => request.result.createObjectStore(STORE, {keyPath: 'id'});
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => {
            connection = null;
            reject(request.error);
        };
    });
    return connection;
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const db = await connect();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE, mode);
        const request = action(transaction.objectStore(STORE));
        // Resolve on commit, so "Saved" is only shown once data is really stored
        transaction.oncomplete = () => resolve(request.result);
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);
    });
}

export const projectsDb = {
    list: () => run<ProjectRecord[]>('readonly', (store) => store.getAll()),
    get: (id: number) => run<ProjectRecord | undefined>('readonly', (store) => store.get(id)),
    // Strip Vue proxies, they can not be cloned into IndexedDB
    put: (project: ProjectRecord) => {
        const plain = JSON.parse(JSON.stringify(project));
        return run('readwrite', (store) => store.put(plain));
    },
    remove: (id: number) => run('readwrite', (store) => store.delete(id)),
};
