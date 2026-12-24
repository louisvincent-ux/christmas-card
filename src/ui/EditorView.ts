import { DEFAULT_GREETING } from '../data/presets';
import type { CardData } from '../types';

export interface EditorViewCallbacks {
  onSubmit: (card: CardData) => void;
  onToast: (msg: string) => void;
}

export function mountEditorView(
  container: HTMLElement,
  cb: EditorViewCallbacks,
): () => void {
  const shell = document.createElement('div');
  shell.className = 'editor-shell';
  shell.innerHTML = `
    <div class="editor-panel glass-panel">
      <div class="editor-panel__header">
        <h1 class="editor-panel__title">🎄 制作圣诞树贺卡</h1>
        <p class="editor-panel__subtitle">写上祝福和落款，一键生成链接或海报发给别人</p>
      </div>

      <div class="editor-panel__body">
        <label class="field">
          <span class="field-label">祝福文字</span>
          <textarea
            class="textarea"
            data-field="greeting"
            maxlength="300"
            placeholder="写下你的圣诞祝福…"
          ></textarea>
        </label>

        <label class="field">
          <span class="field-label">落款</span>
          <input
            class="input"
            data-field="signature"
            type="text"
            maxlength="24"
            placeholder="填写你的名字或称呼"
          />
        </label>
      </div>

      <div class="editor-panel__footer">
        <button type="button" class="btn btn-primary btn-lg btn-block" data-role="submit">
          ✨ 生成贺卡发给别人
        </button>
      </div>
    </div>
  `;

  const greetingInput = shell.querySelector<HTMLTextAreaElement>('[data-field="greeting"]')!;
  const signatureInput = shell.querySelector<HTMLInputElement>('[data-field="signature"]')!;
  const submitBtn = shell.querySelector<HTMLButtonElement>('[data-role="submit"]')!;

  greetingInput.value = DEFAULT_GREETING;

  const onSubmit = () => {
    const greeting = greetingInput.value.trim();
    const signature = signatureInput.value.trim();
    if (!greeting) {
      cb.onToast('请先写一句祝福文字');
      greetingInput.focus();
      return;
    }
    if (!signature) {
      cb.onToast('请先填写落款');
      signatureInput.focus();
      return;
    }
    cb.onSubmit({ greeting, signature, style: 'emerald' });
  };

  submitBtn.addEventListener('click', onSubmit);
  container.appendChild(shell);

  return () => {
    submitBtn.removeEventListener('click', onSubmit);
    shell.remove();
  };
}
