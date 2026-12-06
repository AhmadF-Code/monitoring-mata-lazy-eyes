// Penyimpanan 100% lokal di perangkat (IndexedDB bawaan Safari iOS / Chrome).
// Tidak ada koneksi ke server atau database luar.

const DB_NAME = 'MonitoringMataHanaDB';
const DB_VERSION = 1;

const EyeDB = (() => {
  let dbPromise = null;

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains('records')) {
          const store = db.createObjectStore('records', { keyPath: 'key' });
          store.createIndex('byDate', 'monitoringDate', { unique: false });
        }
        if (!db.objectStoreNames.contains('photos')) {
          const store = db.createObjectStore('photos', { keyPath: 'key' });
          store.createIndex('byRecord', 'recordKey', { unique: false });
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }

  function txDone(tx) {
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  function reqToPromise(req) {
    return new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function upsertRecord(record) {
    const db = await open();
    const key = `${record.monitoringDate}_${record.session}`;
    const data = { ...record, key };
    const tx = db.transaction('records', 'readwrite');
    tx.objectStore('records').put(data);
    await txDone(tx);
    return data;
  }

  async function deleteRecord(recordKey) {
    const db = await open();
    const tx = db.transaction(['records', 'photos'], 'readwrite');
    tx.objectStore('records').delete(recordKey);
    const photoStore = tx.objectStore('photos');
    const idx = photoStore.index('byRecord');
    const photoKeys = await reqToPromise(idx.getAllKeys(recordKey));
    for (const pk of photoKeys) {
      photoStore.delete(pk);
    }
    await txDone(tx);
  }

  async function getRecordsByDate(dateKey) {
    const db = await open();
    const tx = db.transaction(['records', 'photos'], 'readonly');
    const records = await reqToPromise(
      tx.objectStore('records').index('byDate').getAll(dateKey)
    );
    const result = {};
    for (const r of records) {
      const photos = await reqToPromise(
        tx.objectStore('photos').index('byRecord').getAll(r.key)
      );
      const photoMap = {};
      for (const p of photos) photoMap[p.direction] = p.dataUrl;
      result[r.session] = { ...r, photos: photoMap };
    }
    return result;
  }

  async function getRecordsInRange(startKey, endKey) {
    const db = await open();
    const tx = db.transaction(['records', 'photos'], 'readonly');
    const range = IDBKeyRange.bound(startKey, endKey);
    const records = await reqToPromise(
      tx.objectStore('records').index('byDate').getAll(range)
    );
    const photoStore = tx.objectStore('photos').index('byRecord');
    const enriched = [];
    for (const r of records) {
      const photos = await reqToPromise(photoStore.getAll(r.key));
      const photoMap = {};
      for (const p of photos) photoMap[p.direction] = p.dataUrl;
      enriched.push({ ...r, photos: photoMap });
    }
    enriched.sort((a, b) => b.monitoringDate.localeCompare(a.monitoringDate));
    return enriched;
  }

  async function savePhoto(recordKey, direction, dataUrl) {
    const db = await open();
    const tx = db.transaction('photos', 'readwrite');
    tx.objectStore('photos').put({
      key: `${recordKey}_${direction}`,
      recordKey,
      direction,
      dataUrl,
      createdAt: new Date().toISOString()
    });
    await txDone(tx);
  }

  async function deletePhoto(recordKey, direction) {
    const db = await open();
    const tx = db.transaction('photos', 'readwrite');
    tx.objectStore('photos').delete(`${recordKey}_${direction}`);
    await txDone(tx);
  }

  async function getSetting(key, fallback) {
    const db = await open();
    const tx = db.transaction('settings', 'readonly');
    const row = await reqToPromise(tx.objectStore('settings').get(key));
    return row ? row.value : fallback;
  }

  async function setSetting(key, value) {
    const db = await open();
    const tx = db.transaction('settings', 'readwrite');
    tx.objectStore('settings').put({ key, value });
    await txDone(tx);
  }

  // Kompres foto dari kamera/galeri ke JPEG max 1024px agar ringan & tajam
  function compressImageFile(file, maxDim = 1024, quality = 0.78) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width >= height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.onerror = () => reject(new Error('Gagal membaca gambar'));
        img.src = reader.result;
      };
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
  }

  return {
    upsertRecord,
    deleteRecord,
    getRecordsByDate,
    getRecordsInRange,
    savePhoto,
    deletePhoto,
    getSetting,
    setSetting,
    compressImageFile
  };
})();

