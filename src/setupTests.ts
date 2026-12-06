import '@testing-library/jest-dom/vitest';

// jsdom には matchMedia と ResizeObserver が実装されていないため、
// Mantine が必要とする最小限のスタブを用意する（OS設定のテストは個別に上書きする）
if (typeof window.matchMedia !== 'function') {
  window.matchMedia = (query: string): MediaQueryList =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }) as MediaQueryList;
}

if (typeof window.ResizeObserver !== 'function') {
  class ResizeObserverStub {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  window.ResizeObserver = ResizeObserverStub;
}

// テストでは外部 API へ実通信しない。fetch は既定で失敗させ、
// 通信が必要なテストは個別に vi.stubGlobal で差し替える
globalThis.fetch = () => Promise.reject(new Error('fetch is not stubbed in this test'));
