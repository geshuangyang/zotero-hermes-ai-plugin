import { renderRichContentFinal, renderStreamingContent } from "./richContent";

export class StreamRenderer {
  private target = "";
  private displayedLength = 0;
  private rafId = 0;
  private lastRenderAt = 0;
  private finalized = false;
  private readonly container: HTMLElement;
  private readonly doc: Document;
  private readonly onScroll?: () => void;

  constructor(container: HTMLElement, onScroll?: () => void) {
    this.container = container;
    this.doc = container.ownerDocument!;
    this.onScroll = onScroll;
  }

  update(partial: string): void {
    if (this.finalized) return;
    this.target = partial;
    if (partial.length < this.displayedLength) {
      this.displayedLength = partial.length;
    }
    this.scheduleTick();
  }

  async finalize(full: string): Promise<void> {
    this.finalized = true;
    this.target = full;
    this.displayedLength = full.length;
    this.cancelTick();
    await renderRichContentFinal(this.doc, this.container, full);
    this.onScroll?.();
  }

  destroy(): void {
    this.finalized = true;
    this.cancelTick();
  }

  private cancelTick(): void {
    if (!this.rafId) return;
    this.container.ownerDocument?.defaultView?.cancelAnimationFrame(this.rafId);
    this.rafId = 0;
  }

  private scheduleTick(): void {
    if (this.rafId || this.finalized) return;
    const win = this.doc.defaultView;
    if (!win) {
      this.tick();
      return;
    }
    this.rafId = win.requestAnimationFrame(() => this.tick());
  }

  private tick(): void {
    this.rafId = 0;
    if (this.finalized) return;

    const lag = this.target.length - this.displayedLength;
    if (lag > 120) {
      this.displayedLength = this.target.length;
    } else if (lag > 0) {
      const step = Math.max(1, Math.ceil(lag / 24));
      this.displayedLength = Math.min(
        this.target.length,
        this.displayedLength + step,
      );
    }

    const now = Date.now();
    const caughtUpNow = this.displayedLength >= this.target.length;
    if (caughtUpNow || now - this.lastRenderAt >= 40) {
      this.render();
      this.lastRenderAt = now;
    }

    if (!caughtUpNow) {
      this.scheduleTick();
    }
  }

  private render(): void {
    const visible = this.target.slice(0, this.displayedLength);
    renderStreamingContent(this.doc, this.container, visible);
    this.onScroll?.();
  }
}
