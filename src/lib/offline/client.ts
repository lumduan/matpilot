/**
 * The page's side of MatPilot without the internet and as an installed app (ADR 0024): it
 * registers the service worker (sw.ts), follows what the workers report, asks for the offline
 * copy, switches to a new build only when asked, and offers the browser's own install prompt.
 * Framework-agnostic; `useOffline` (src/hooks/) is its only user, through {@link offlineClient}.
 */
import { WORKER_PATH } from './files';
import { isWorkerStatus, type ToWorker, type WorkerStatus } from './protocol';

/** 'insecure': an http:// address, where browsers allow no service worker. */
export type OfflineSupport = 'yes' | 'insecure' | 'no';

export interface OfflineView {
  readonly support: OfflineSupport;
  /** The copy of the build this page is, as its worker reports it; null until it does. */
  readonly copy: WorkerStatus | null;
  /** A newer build's worker while it saves its copy; null when there is none. */
  readonly next: WorkerStatus | null;
  /** A newer build is saved and waiting: Reload switches to it. */
  readonly updateReady: boolean;
  /** Another tab switched to a newer build; this page stays the older one until reloaded. */
  readonly updatedElsewhere: boolean;
  /** The browser offers to install MatPilot as an app (Chrome and Edge do). */
  readonly canInstall: boolean;
  /** MatPilot is running as an installed app. */
  readonly installed: boolean;
  readonly online: boolean;
  /** Whether the browser keeps this site's storage when space runs short; null when unknown. */
  readonly persisted: boolean | null;
}

/** The event Chrome and Edge fire when the page could be installed. */
interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ readonly outcome: 'accepted' | 'dismissed' }>;
}

/** What the client uses of the browser, so the tests can give it fakes. */
export interface OfflineEnvironment {
  readonly secure: boolean;
  /** `navigator.serviceWorker`, or undefined where there is none (or in development). */
  readonly container: ServiceWorkerContainer | undefined;
  readonly window: Pick<Window, 'addEventListener' | 'removeEventListener'>;
  readonly standalone: () => boolean;
  readonly online: () => boolean;
  readonly storage: Pick<StorageManager, 'persist' | 'persisted'> | undefined;
  readonly reload: () => void;
  readonly every: (ms: number, run: () => void) => void;
}

/** How often an open page asks the server for a new build. */
export const UPDATE_CHECK_MS = 30 * 60_000;

export class OfflineClient {
  private view: OfflineView;
  private readonly listeners = new Set<(view: OfflineView) => void>();
  private registration: ServiceWorkerRegistration | null = null;
  private installPrompt: InstallPromptEvent | null = null;
  private started = false;
  /** This page asked the waiting build to take over, so it reloads when it does. */
  private tookOver = false;
  /** This page asked for the copy because it runs as an installed app (once per page). */
  private askedAsApp = false;
  private hadController = false;

  constructor(private readonly env: OfflineEnvironment) {
    this.view = {
      support: !env.secure ? 'insecure' : env.container === undefined ? 'no' : 'yes',
      copy: null,
      next: null,
      updateReady: false,
      updatedElsewhere: false,
      canInstall: false,
      installed: env.standalone(),
      online: env.online(),
      persisted: null,
    };
  }

  get current(): OfflineView {
    return this.view;
  }

  /** Calls `listener` with every change; the first subscriber starts the client. */
  subscribe(listener: (view: OfflineView) => void): () => void {
    this.listeners.add(listener);
    this.start();
    return () => this.listeners.delete(listener);
  }

  private set(change: Partial<OfflineView>): void {
    this.view = { ...this.view, ...change };
    for (const listener of this.listeners) listener(this.view);
  }

  private start(): void {
    if (this.started) return;
    this.started = true;
    const { env } = this;
    env.window.addEventListener('beforeinstallprompt', (event) => {
      // Our own Install button asks instead of the browser's small bar (Chrome on Android).
      event.preventDefault();
      this.installPrompt = event as InstallPromptEvent;
      this.set({ canInstall: true });
    });
    env.window.addEventListener('appinstalled', () => {
      this.installPrompt = null;
      this.set({ canInstall: false, installed: true });
      void this.keep();
    });
    env.window.addEventListener('online', () => {
      this.set({ online: true });
      const state = this.view.copy?.state;
      if (state === 'paused' || state === 'stopped') void this.keep();
      void this.registration?.update().catch(() => undefined);
    });
    env.window.addEventListener('offline', () => this.set({ online: false }));
    void env.storage
      ?.persisted()
      .then((persisted) => this.set({ persisted }))
      .catch(() => undefined);

    const container = env.container;
    if (this.view.support !== 'yes' || container === undefined) return;
    this.hadController = container.controller !== null;
    container.addEventListener('message', (event) => this.heard(event));
    container.addEventListener('controllerchange', () => {
      if (this.tookOver) return env.reload();
      // A device with the copy shows pages from it, so this page is now an older build.
      if (this.hadController && this.view.copy?.state === 'ready') {
        this.set({ updatedElsewhere: true });
      }
      this.hadController = true;
      this.ask(this.registration?.active ?? null, { type: 'status' });
    });
    void container
      .register(WORKER_PATH, { scope: '/', updateViaCache: 'none' })
      .then((registration) => {
        this.registration = registration;
        registration.addEventListener('updatefound', () => this.follow(registration.installing));
        this.follow(registration.installing);
        this.follow(registration.waiting);
        this.ask(registration.active, { type: 'status' });
        this.set({ updateReady: this.waitingBuild() });
        env.every(UPDATE_CHECK_MS, () => {
          if (this.view.online) void registration.update().catch(() => undefined);
        });
      })
      .catch(() => this.set({ support: 'no' }));
  }

  /** A newer build is installed and waiting behind the working one. */
  private waitingBuild(): boolean {
    return this.registration?.waiting != null && this.registration.active != null;
  }

  private follow(worker: ServiceWorker | null): void {
    worker?.addEventListener('statechange', () => {
      if (worker.state === 'redundant') this.set({ next: null });
      this.set({ updateReady: this.waitingBuild() });
    });
  }

  private ask(worker: ServiceWorker | null, message: ToWorker): void {
    worker?.postMessage(message);
  }

  private heard(event: MessageEvent): void {
    const status: unknown = event.data;
    if (!isWorkerStatus(status)) return;
    const registration = this.registration;
    const fromNewer =
      registration !== null &&
      event.source !== registration.active &&
      (event.source === registration.waiting || event.source === registration.installing);
    if (fromNewer) {
      this.set({ next: status, updateReady: this.waitingBuild() });
      return;
    }
    this.set({ copy: status });
    if (status.state === 'paused' && this.view.online) void this.keep();
    // An installed app keeps the copy without being asked (ADR 0024, D2).
    if (status.state === 'off' && this.view.installed && !this.askedAsApp) {
      this.askedAsApp = true;
      void this.keep();
    }
  }

  private async active(): Promise<ServiceWorker | null> {
    const container = this.env.container;
    if (this.view.support !== 'yes' || container === undefined) return null;
    return (await container.ready).active;
  }

  /** Keep the copy on this device, or go on saving it; asks the browser to keep it for good. */
  async keep(): Promise<void> {
    const worker = await this.active();
    if (worker === null) return;
    this.set({ copy: this.view.copy && { ...this.view.copy, state: 'saving', error: null } });
    worker.postMessage({ type: 'keep' } satisfies ToWorker);
    const storage = this.env.storage;
    if (storage !== undefined) {
      const persisted = await storage.persist().catch(() => null);
      this.set({ persisted });
    }
  }

  /** Remove the copy from this device. */
  async remove(): Promise<void> {
    (await this.active())?.postMessage({ type: 'remove' } satisfies ToWorker);
  }

  /** Ask the workers again (when the dialog opens). */
  async refresh(): Promise<void> {
    this.ask(await this.active(), { type: 'status' });
    this.ask(this.registration?.waiting ?? null, { type: 'status' });
  }

  /** Switch to the waiting build: it takes over, and this page reloads. */
  applyUpdate(): void {
    const waiting = this.registration?.waiting;
    if (!waiting) return;
    this.tookOver = true;
    waiting.postMessage({ type: 'take-over' } satisfies ToWorker);
  }

  /** The browser's own install prompt; 'unavailable' when it offers none. */
  async install(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
    const prompt = this.installPrompt;
    if (prompt === null) return 'unavailable';
    this.installPrompt = null;
    this.set({ canInstall: false });
    await prompt.prompt();
    return (await prompt.userChoice).outcome;
  }
}

let shared: OfflineClient | null = null;

/** The page's one client. In development there is no service worker: Next.js serves the pages. */
export function offlineClient(): OfflineClient {
  shared ??= new OfflineClient({
    secure: window.isSecureContext,
    container:
      process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator
        ? navigator.serviceWorker
        : undefined,
    window,
    standalone: () =>
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as { standalone?: boolean }).standalone === true,
    online: () => navigator.onLine,
    storage: navigator.storage,
    reload: () => window.location.reload(),
    every: (ms, run) => void window.setInterval(run, ms),
  });
  return shared;
}
