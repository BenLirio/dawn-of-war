/* <unit-model>: loads the squad's 3D model when it scrolls into view and plays its idle animation. */
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
// These high-detail models have large decoded textures. Bound the retained model cache.
customElements.whenDefined('model-viewer').then(() => {
  customElements.get('model-viewer').modelCacheSize = 3;
});

class UnitModel extends HTMLElement {
  connectedCallback() {
    if (this.viewer) return;
    this.viewer = this.querySelector('model-viewer');
    if (!this.viewer) return;
    this.visible = false;
    this.loadState = 'waiting';
    this.readySource = null;
    this.abort = new AbortController();
    const on = (target, type, fn) => target.addEventListener(type, fn, {signal: this.abort.signal});
    on(this.viewer, 'load', () => this.ready());
    on(this.viewer, 'progress', e => { this.progress = e.detail.totalProgress; this.status(); });
    on(this.viewer, 'error', () => { this.loadState = 'error'; clearTimeout(this.loadTimer); this.status(); });
    on(reducedMotion, 'change', () => this.sync());
    on(document, 'visibilitychange', () => this.sync());
    this.observer = new IntersectionObserver(entries => {
      // A view switch can queue hidden and visible entries in the same batch.
      this.visible = entries[entries.length - 1].isIntersecting;
      this.sync();
    });
    this.observer.observe(this);
    this.note = document.createElement('p');
    this.note.className = 'model-status'; this.note.setAttribute('role', 'status'); this.note.hidden = true;
    this.retry = document.createElement('button');
    this.retry.type = 'button'; this.retry.className = 'btn sm ghost model-retry'; this.retry.textContent = 'Retry'; this.retry.hidden = true;
    this.retry.addEventListener('click', () => this.startLoad(true));
    this.append(this.note, this.retry);
    if (this.viewer.loaded) this.ready();
  }

  disconnectedCallback() {
    this.viewer?.pause?.();
    this.abort?.abort();
    this.observer?.disconnect();
    clearTimeout(this.loadTimer);
    this.note?.remove(); this.retry?.remove();
    this.viewer = null;
  }

  async startLoad(retry = false) {
    if (!this.viewer || (!retry && this.loadState !== 'waiting')) return;
    this.loadState = 'loading'; this.progress = 0; this.loadStart = performance.now();
    this.readySource = null;
    clearTimeout(this.loadTimer);
    const signal = this.abort.signal;
    await customElements.whenDefined('model-viewer');
    if (signal.aborted) return;
    let src = this.dataset.src;
    if (retry) {
      const url = new URL(src, document.baseURI);
      url.searchParams.set('retry', Date.now()); src = url.href;
    }
    this.viewer.src = src;
    // Reconcile cached loads as well as load events. A disconnected/replaced
    // viewer must never leave a subsequent viewer waiting for a missed event.
    const poll = () => {
      if (signal.aborted || this.loadState !== 'loading') return;
      if (this.viewer.loaded) { this.ready(); return; }
      this.status();
      this.loadTimer = setTimeout(poll, 250);
    };
    this.loadTimer = setTimeout(poll, 250);
    this.status();
  }

  // Only says something while the model is still loading after a second, or when it failed.
  status() {
    if (!this.note) return;
    const error = this.loadState === 'error', loading = this.loadState === 'loading';
    const elapsed = this.loadStart ? (performance.now() - this.loadStart) / 1000 : 0;
    const text = error ? 'Could not load the 3D model.' : loading && elapsed >= 1 ? `Loading 3D model, ${Math.min(100, Math.round((this.progress || 0) * 100))}%` : '';
    if (this.note.textContent !== text) this.note.textContent = text;
    this.note.hidden = !text;
    this.retry.hidden = !error;
  }

  ready() {
    if (!this.viewer?.loaded || this.readySource === this.viewer.src) return;
    clearTimeout(this.loadTimer);
    this.readySource = this.viewer.src;
    this.loadState = 'ready';
    this.status();
    const names = this.viewer.availableAnimations;
    const idle = names.find(n => n === 'default_idle') || names.find(n => n.toLowerCase().includes('idle')) || names[0];
    if (idle) this.viewer.animationName = idle;
    this.sync();
  }

  sync() {
    if (this.visible && this.loadState === 'waiting') this.startLoad();
    if (!this.viewer?.loaded || !this.viewer.availableAnimations.length) return;
    if (!reducedMotion.matches && this.visible && !document.hidden) this.viewer.play({repetitions: Infinity});
    else this.viewer.pause();
  }
}
customElements.define('unit-model', UnitModel);
