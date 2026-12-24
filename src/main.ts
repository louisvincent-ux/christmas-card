import './styles/main.css';
import { FORMAL_PRESETS } from './data/presets';
import { TreeScene } from './scene/TreeScene';
import type { AppRoute, CardData } from './types';
import { mountEditorView } from './ui/EditorView';
import { openShareModal } from './ui/ShareModal';
import { mountViewerView, type ViewerController } from './ui/ViewerView';
import { MusicBoxAudio } from './utils/audio';
import { buildCardHash, parseRouteFromLocation } from './utils/codec';

const DEFAULT_TITLE = '星愿圣诞树 · 3D 粒子圣诞贺卡';

const app = document.getElementById('app')!;
const sceneLayer = document.createElement('div');
sceneLayer.className = 'scene-layer';
const uiLayer = document.createElement('div');
uiLayer.className = 'ui-layer';
app.append(sceneLayer, uiLayer);

const audio = new MusicBoxAudio();
let treeScene: TreeScene | null = null;
let cleanupView: (() => void) | null = null;
let closeModal: (() => void) | null = null;
let viewerCtrl: ViewerController | null = null;
let toastTimer: number | null = null;
let toastEl: HTMLElement | null = null;

function showToast(message: string): void {
  if (toastTimer !== null) window.clearTimeout(toastTimer);
  toastEl?.remove();
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  document.body.appendChild(el);
  toastEl = el;
  toastTimer = window.setTimeout(() => {
    el.remove();
    if (toastEl === el) toastEl = null;
  }, 2400);
}

try {
  treeScene = new TreeScene({
    container: sceneLayer,
    onOrnamentClick: (index) => {
      audio.playOrnamentChime(index);
    },
    onContextError: () => {
      const fallback = document.createElement('div');
      fallback.className = 'scene-fallback';
      fallback.textContent = '🎄';
      sceneLayer.appendChild(fallback);
    },
  });
} catch {
  const fallback = document.createElement('div');
  fallback.className = 'scene-fallback';
  fallback.textContent = '🎄';
  sceneLayer.appendChild(fallback);
}

audio.onStateChange((playing) => {
  viewerCtrl?.syncMusicButton(playing);
});

function navigate(hash: string): void {
  if (window.location.hash === hash) {
    renderRoute(parseRouteFromLocation());
  } else {
    window.location.hash = hash;
  }
}

function openCardPreview(card: CardData): void {
  navigate(buildCardHash(card));
}

function clearCurrentView(): void {
  closeModal?.();
  closeModal = null;
  cleanupView?.();
  cleanupView = null;
  viewerCtrl = null;
}

function renderRoute(route: AppRoute): void {
  clearCurrentView();

  if (route.view === 'editor') {
    audio.pause();
    document.title = DEFAULT_TITLE;
    const isMobile = window.innerWidth < 768;
    treeScene?.setLayoutMode(isMobile ? 'editor-mobile' : 'editor-desktop');
    treeScene?.setAssembled(true);

    cleanupView = mountEditorView(uiLayer, {
      onToast: showToast,
      onSubmit: (card) => {
        closeModal = openShareModal({
          card,
          onPreview: openCardPreview,
          onToast: showToast,
          onClose: () => {
            closeModal = null;
          },
        });
      },
    });
    return;
  }

  const { card } = route;
  document.title = `🎄 ${card.signature}送您一棵圣诞树`;
  treeScene?.setLayoutMode('viewer-card');
  treeScene?.setAssembled(false, true);

  viewerCtrl = mountViewerView(uiLayer, card, {
    onUnwrap: () => {
      audio.unlockAndPlay();
      audio.playMagicUnwrap();
      treeScene?.setAssembled(true);
    },
    onToggleMusic: () => audio.toggle(),
    isMusicPlaying: () => audio.isPlaying(),
    onCreateOwn: () => {
      audio.pause();
      navigate('#edit');
    },
  });
  cleanupView = () => viewerCtrl?.destroy();
}

window.addEventListener('hashchange', () => {
  renderRoute(parseRouteFromLocation());
});

const initialRoute = parseRouteFromLocation();
const pagePreset = document.body.dataset.preset;
if (window.location.hash === '#edit') {
  renderRoute({ view: 'editor' });
} else if (
  initialRoute.view === 'editor' &&
  (pagePreset === 'tongtong' || pagePreset === 'cui')
) {
  renderRoute({ view: 'card', card: FORMAL_PRESETS[pagePreset] });
} else {
  renderRoute(initialRoute);
}

window.addEventListener('beforeunload', () => {
  clearCurrentView();
  audio.dispose();
  treeScene?.dispose();
});
