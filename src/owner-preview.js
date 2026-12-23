// Hosted module only. The relay authenticates the owner for every download.
// A pilot name, previous menu check or URL is never proof of access.
{
  const open = new URL(location.href);
  const requested = open.searchParams.get('ownerpreview') === '2';
  if (requested) {
    open.searchParams.delete('ownerpreview');
    history.replaceState(history.state, '', open);
  }
  const digest = 'a246369090a14ddf6d1996d3acb74b7a4a5f3edb324f5d70ad522ae45d916421';
  const relay = 'https://prowhooper-dropoff.prowhooper.workers.dev';
  const name = String(store.get('pilotName', '')).trim().toLowerCase();
  const key = store.get('ownerKey', '');
  if ((requested || store.get('map', '') === 'ownerlab') && digest && key && name === 'heyheykoolaid' && window.PW_DROPOFF === relay) {
    const ctrl = new AbortController();
    const timeout = setTimeout(() => ctrl.abort(), 8000);
    try {
      const response = await fetch(relay + '/owner-preview?release=' + digest, {
        method: 'POST', body: JSON.stringify({key}), cache: 'no-store', redirect: 'error',
        credentials: 'omit', signal: ctrl.signal, headers: {'Content-Type': 'text/plain'}
      });
      if (response.status !== 200) throw new Error('unavailable');
      const bytes = await response.arrayBuffer();
      const hash = await crypto.subtle.digest('SHA-256', bytes);
      if (Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2, '0')).join('') !== digest)
        throw new Error('release mismatch');
      const url = URL.createObjectURL(new Blob([bytes], {type:'text/javascript'}));
      try {
        const release = await import(url);
        if (release.entry.id !== 'ownerlab' || store.get('ownerKey', '') !== key) throw new Error('access changed');
        S.MAPS.ownerlab = release.entry;
        if (release.screenshot) (window.PW_MAPTHUMBS ??= {}).ownerlab = release.screenshot;
        privateRelease = release;
        if (requested) {
          store.set('map', 'ownerlab');
          store.set('myMap', null);
          store.set('commMap', null);
        }
      } finally { URL.revokeObjectURL(url); }
    } catch {
      // Fall back to the regular map if offline, signed out or between releases.
      if (requested || store.get('map', '') === 'ownerlab')
        console.warn('Owner preview unavailable. Verify the Owner key in Options and try again.');
    } finally { clearTimeout(timeout); }
  }
}
