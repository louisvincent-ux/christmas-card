import type { CardData } from '../types';
import { buildCardUrl } from '../utils/codec';
import {
  buildWechatShareText,
  copyToClipboard,
  downloadDataUrl,
  renderQrPosterDataUrl,
} from '../utils/share';

export interface ShareModalOptions {
  card: CardData;
  url?: string;
  onPreview: (card: CardData) => void;
  onToast: (msg: string) => void;
  onClose?: () => void;
}

export function openShareModal(options: ShareModalOptions): () => void {
  const url = options.url ?? buildCardUrl(options.card);
  const wechatText = buildWechatShareText(options.card, url);
  let posterDataUrl = '';
  let closed = false;

  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `
    <div class="modal-card" role="dialog" aria-modal="true" aria-label="发给别人">
      <div class="modal-head">
        <h3 class="modal-title">🎁 贺卡已准备好</h3>
        <button type="button" class="icon-btn" data-role="close" aria-label="关闭">✕</button>
      </div>

      <div class="poster-preview" data-role="poster-box">
        <span style="font-size: 13px; color: rgba(255,255,255,0.7);">正在生成二维码海报…</span>
      </div>
      <p class="poster-hint">微信内长按图片可保存或转发</p>

      <textarea class="share-text-box" readonly data-role="share-text"></textarea>

      <div class="modal-actions">
        <button type="button" class="btn btn-primary btn-block" data-role="copy-wechat">
          📋 复制微信话术 + 链接
        </button>
        <div class="modal-row">
          <button type="button" class="btn btn-secondary btn-sm" data-role="download-poster" disabled>
            🖼 下载海报
          </button>
          <button type="button" class="btn btn-secondary btn-sm" data-role="copy-link">
            🔗 仅复制链接
          </button>
        </div>
        <button type="button" class="btn btn-ghost btn-sm btn-block" data-role="preview">
          🎄 预览贺卡
        </button>
      </div>
    </div>
  `;

  const closeBtn = backdrop.querySelector<HTMLButtonElement>('[data-role="close"]')!;
  const posterBox = backdrop.querySelector<HTMLElement>('[data-role="poster-box"]')!;
  const shareTextBox = backdrop.querySelector<HTMLTextAreaElement>('[data-role="share-text"]')!;
  const copyWechatBtn = backdrop.querySelector<HTMLButtonElement>('[data-role="copy-wechat"]')!;
  const downloadBtn = backdrop.querySelector<HTMLButtonElement>('[data-role="download-poster"]')!;
  const copyLinkBtn = backdrop.querySelector<HTMLButtonElement>('[data-role="copy-link"]')!;
  const previewBtn = backdrop.querySelector<HTMLButtonElement>('[data-role="preview"]')!;

  shareTextBox.value = wechatText;

  const close = () => {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKeyDown);
    backdrop.remove();
    options.onClose?.();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') close();
  };

  closeBtn.addEventListener('click', close);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });
  document.addEventListener('keydown', onKeyDown);

  copyWechatBtn.addEventListener('click', async () => {
    const ok = await copyToClipboard(wechatText);
    options.onToast(ok ? '已复制话术和链接，可以直接粘贴发送！' : '复制失败，请手动复制');
  });

  copyLinkBtn.addEventListener('click', async () => {
    const ok = await copyToClipboard(url);
    options.onToast(ok ? '链接已复制！' : '复制失败，请手动复制');
  });

  downloadBtn.addEventListener('click', () => {
    if (!posterDataUrl) return;
    const safeName = options.card.signature.replace(/[\\/:*?"<>|\s]+/g, '_');
    downloadDataUrl(posterDataUrl, `圣诞树贺卡-${safeName || '祝福'}.png`);
    options.onToast('已开始下载海报');
  });

  previewBtn.addEventListener('click', () => {
    close();
    options.onPreview(options.card);
  });

  document.body.appendChild(backdrop);

  renderQrPosterDataUrl(options.card, url)
    .then((dataUrl) => {
      if (closed) return;
      posterDataUrl = dataUrl;
      posterBox.innerHTML = '';
      const img = document.createElement('img');
      img.src = dataUrl;
      img.alt = '3D 粒子圣诞树贺卡二维码海报';
      posterBox.appendChild(img);
      downloadBtn.disabled = false;
    })
    .catch(() => {
      if (closed) return;
      posterBox.innerHTML = '';
      const fallback = document.createElement('span');
      fallback.style.fontSize = '13px';
      fallback.style.color = '#fda4af';
      fallback.textContent = '海报生成失败，请精简祝福文字后重试';
      posterBox.appendChild(fallback);
    });

  return close;
}
