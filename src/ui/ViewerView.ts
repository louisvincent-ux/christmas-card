import type { CardData } from '../types';

export interface ViewerCallbacks {
  onUnwrap: () => void;
  onToggleMusic: () => boolean;
  isMusicPlaying: () => boolean;
  onCreateOwn: () => void;
}

export interface ViewerController {
  syncMusicButton: (playing: boolean) => void;
  destroy: () => void;
}

export function mountViewerView(
  container: HTMLElement,
  card: CardData,
  cb: ViewerCallbacks,
): ViewerController {
  let unwrapped = false;
  let cardCollapsed = false;

  const isCrimson = card.style === 'crimson';

  // 1. Gilded festive envelope cover
  const unwrapOverlay = document.createElement('div');
  unwrapOverlay.className = 'viewer-unwrap';
  unwrapOverlay.innerHTML = `
    <div class="unwrap-card ${isCrimson ? 'unwrap-card--crimson' : 'unwrap-card--emerald'}">
      <div class="unwrap-card__seal">
        <span class="unwrap-card__seal-icon">${isCrimson ? '🎁' : '🎄'}</span>
      </div>
      <div class="unwrap-card__sender"></div>
      <p class="unwrap-card__desc">轻点拆开，点亮 3D 粒子圣诞树与八音盒旋律</p>
      <button type="button" class="btn btn-primary btn-lg btn-block unwrap-card__cta" data-role="unwrap-btn">
        ✨ 点亮圣诞树
      </button>
    </div>
  `;
  unwrapOverlay.querySelector('.unwrap-card__sender')!.textContent =
    `${card.signature} 送您一棵圣诞树`;

  // 2. Clean top-right toolbar: music toggle + collapse/expand + create own
  const toolbar = document.createElement('div');
  toolbar.className = 'viewer-toolbar';
  toolbar.style.opacity = '0';
  toolbar.style.pointerEvents = 'none';
  toolbar.innerHTML = `
    <button type="button" class="icon-btn" data-role="music" aria-label="切换音乐">🎵</button>
    <button type="button" class="icon-btn" data-role="toggle-card">收起祝福</button>
    <button type="button" class="icon-btn" data-role="create">我也写一张</button>
  `;

  // 3. Minimal bottom blessing card (greeting text + signature only)
  const dock = document.createElement('div');
  dock.className = 'viewer-card-dock is-collapsed';
  dock.innerHTML = `
    <div class="blessing-card glass-panel">
      <p class="blessing-body"></p>
      <div class="blessing-from"></div>
    </div>
  `;
  dock.querySelector('.blessing-body')!.textContent = card.greeting;
  dock.querySelector('.blessing-from')!.textContent = `—— ${card.signature}`;

  const unwrapBtn = unwrapOverlay.querySelector<HTMLButtonElement>('[data-role="unwrap-btn"]')!;
  const musicBtn = toolbar.querySelector<HTMLButtonElement>('[data-role="music"]')!;
  const toggleBtn = toolbar.querySelector<HTMLButtonElement>('[data-role="toggle-card"]')!;
  const createBtn = toolbar.querySelector<HTMLButtonElement>('[data-role="create"]')!;

  const syncMusicButton = (playing: boolean) => {
    musicBtn.textContent = playing ? '🎵' : '🔇';
    musicBtn.classList.toggle('is-active', playing);
    musicBtn.title = playing ? '点击静音' : '点击播放圣诞八音盒';
  };

  const handleUnwrap = () => {
    if (unwrapped) return;
    unwrapped = true;
    unwrapOverlay.classList.add('is-hidden');
    toolbar.style.opacity = '1';
    toolbar.style.pointerEvents = 'auto';
    cb.onUnwrap();
    syncMusicButton(cb.isMusicPlaying());
    window.setTimeout(() => {
      dock.classList.remove('is-collapsed');
    }, 650);
  };

  const handleMusic = () => syncMusicButton(cb.onToggleMusic());

  const handleToggle = () => {
    cardCollapsed = !cardCollapsed;
    dock.classList.toggle('is-collapsed', cardCollapsed);
    toggleBtn.textContent = cardCollapsed ? '展开祝福' : '收起祝福';
  };

  const handleCreate = () => cb.onCreateOwn();

  unwrapBtn.addEventListener('click', handleUnwrap);
  musicBtn.addEventListener('click', handleMusic);
  toggleBtn.addEventListener('click', handleToggle);
  createBtn.addEventListener('click', handleCreate);

  container.append(toolbar, dock, unwrapOverlay);

  return {
    syncMusicButton,
    destroy: () => {
      unwrapBtn.removeEventListener('click', handleUnwrap);
      musicBtn.removeEventListener('click', handleMusic);
      toggleBtn.removeEventListener('click', handleToggle);
      createBtn.removeEventListener('click', handleCreate);
      toolbar.remove();
      dock.remove();
      unwrapOverlay.remove();
    },
  };
}
