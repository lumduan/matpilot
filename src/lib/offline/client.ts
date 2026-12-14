/**
 * The page's side of MatPilot without the internet and as an installed app (ADR 0024): it
 * registers the service worker (sw.ts), follows what the workers report, asks for the offline
 * copy, switches to a new build only when asked (or when MatPilot opens, if the device is set
 * to update by itself: ADR 0024, D10), and offers the browser's own install prompt.
 * Framework-agnostic; `useOffline` (src/hooks/) is its only user, through {@link offlineClient}.
 */
import { askToKeep, type StorageAsker } from '../storage/persist';
import { WORKER_PATH } from './files';
import { isWorkerStatus, type ToWorker, type WorkerStatus } from './protocol';

/** 'insecure': an http:// address, where browsers allow no service worker. */
export type OfflineSupport = 'yes' | 'insecure' | 'no';

/**
 * What this device does with a new version once it is saved (ADR 0024, D10): ask (a notice with
 * Reload now), or switch to it when MatPilot is next opened, before anything is used.
 */
export type UpdateMode = 'ask' | 'on-open';

/** The answer to "Check for a new version". */
export type CheckResult = 'newer' | 'newest' | 'offline' | 'failed';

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
  /** "Later" was pressed for the waiting build: the notice stays away until another one. */
  readonly updateDismissed: boolean;
  /** Switching to the new build by itself, as MatPilot opens (the page reloads). */
  readonly updatingByItself: boolean;
  readonly updateMode: UpdateMode;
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
  readonly storage: StorageAsker | undefined;
  readonly reload: () => void;
  readonly every: (ms: number, run: () => void) => void;
  /** Calls `run` each time the page is brought to the front (an app's window, a tab). */
  readonly whenShown: (run: () => void) => void;
  /** Calls `run` once the page has loaded and its first requests are done. */
  readonly afterLoad: (run: () => void) => void;
  readonly after: (ms: number, run: () => void) => void;
  readonly now: () => number;
  /** This device's update mode, kept in the browser; reading may fail (then 'ask'). */
  readonly updateMode: { get(): UpdateMode; set(mode: UpdateMode): void };
}

/** How often an open page asks the server for a new build. */
export const UPDATE_CHECK_MS = 30 * 60_000;
/** A page brought to the front asks again if it last asked longer ago than this. */
export const SHOWN_CHECK_MS = 5 * 60_000;
/** Updating by itself gives up after this, and the notice asks instead. */
export const SWITCH_TIMEOUT_MS = 10_000;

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
  private lastCheck = Number.NEGATIVE_INFINITY;
  /** The waiting worker "Later" was pressed for. */
  private dismissed: ServiceWorker | null = null;
  /** "Later" was pressed for "updated in another tab". */
  private dismissedElsewhere = false;

  constructor(private readonly env: OfflineEnvironment) {
    this.view = {
      support: !env.secure ? 'insecure' : env.container === undefined ? 'no' : 'yes',
      copy: null,
      next: null,
      updateReady: false,
      updatedElsewhere: false,
      updateDismissed: false,
      updatingByItself: false,
      updateMode: env.updateMode.get(),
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
      this.checkInBackground();
    });
    env.whenShown(() => {
      if (env.now() - this.lastCheck >= SHOWN_CHECK_MS) this.checkInBackground();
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
        // A new version saved since MatPilot was last open: switch now, before anything is used.
        // Only once the page has loaded: asked while the old worker is still answering the page's
        // first requests, Chrome never finished the hand-over (found 2026-12-06,
        // scripts/e2e/offline.py). If it does not happen in time, the notice asks instead.
        if (this.view.updateMode === 'on-open' && this.waitingBuild()) {
          this.set({ updatingByItself: true });
          env.afterLoad(() => {
            this.applyUpdate();
            env.after(SWITCH_TIMEOUT_MS, () => {
              if (this.view.updatingByItself) this.set({ updatingByItself: false });
            });
          });
          return;
        }
        this.checkInBackground();
        env.every(UPDATE_CHECK_MS, () => this.checkInBackground());
      })
      .catch(() => this.set({ support: 'no' }));
  }

  /** A newer build is installed and waiting behind the working one. */
  private waitingBuild(): boolean {
    return this.registration?.waiting != null && this.registration.active != null;
  }

  /** The waiting build's state for the notice: ready, and whether "Later" was pressed for it. */
  private waitingState(): Pick<OfflineView, 'updateReady' | 'updateDismissed'> {
    const ready = this.waitingBuild();
    const laterForThis = ready && this.registration?.waiting === this.dismissed;
    const laterElsewhere = this.view.updatedElsewhere && this.dismissedElsewhere;
    return { updateReady: ready, updateDismissed: laterForThis || laterElsewhere };
  }

  private checkInBackground(): void {
    void this.checkNow().catch(() => undefined);
  }

  /** Ask the server for a new build now; a newer one is then saved by its worker. */
  async checkNow(): Promise<CheckResult> {
    const registration = this.registration;
    if (registration === null) return 'failed';
    if (!this.view.online) return 'offline';
    this.lastCheck = this.env.now();
    try {
      await registration.update();
    } catch {
      return 'failed';
    }
    return registration.installing !== null || registration.waiting !== null ? 'newer' : 'newest';
  }

  private follow(worker: ServiceWorker | null): void {
    worker?.addEventListener('statechange', () => {
      if (worker.state === 'redundant') this.set({ next: null });
      this.set(this.waitingState());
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
      this.set({ next: status, ...this.waitingState() });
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
    // The same asking as the first save of a child's work (../storage/persist.ts, ADR 0031 D3).
    const storage = this.env.storage;
    if (storage !== undefined) this.set({ persisted: await askToKeep(storage) });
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

  /** "Later": hide the notice until another build is waiting (the button still says Update). */
  dismissUpdate(): void {
    this.dismissed = this.registration?.waiting ?? null;
    this.dismissedElsewhere = this.view.updatedElsewhere;
    this.set(this.waitingState());
  }

  /** How this device takes new versions from now on. */
  setUpdateMode(mode: UpdateMode): void {
    this.env.updateMode.set(mode);
    this.set({ updateMode: mode });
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

/** How long after the page's load event it asks the new version to take over. */
const AFTER_LOAD_MS = 1_000;

/** Where this device's update mode is kept. */
export const UPDATE_MODE_KEY = 'matpilot.offline.updateMode';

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
    whenShown: (run) =>
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') run();
      }),
    afterLoad: (run) => {
      const soon = () => window.setTimeout(run, AFTER_LOAD_MS);
      if (document.readyState === 'complete') soon();
      else window.addEventListener('load', soon, { once: true });
    },
    after: (ms, run) => void window.setTimeout(run, ms),
    now: () => Date.now(),
    updateMode: {
      get: () => {
        try {
          return window.localStorage.getItem(UPDATE_MODE_KEY) === 'on-open' ? 'on-open' : 'ask';
        } catch {
          return 'ask';
        }
      },
      set: (mode) => {
        try {
          window.localStorage.setItem(UPDATE_MODE_KEY, mode);
        } catch {
          // Kept for this page only: the browser keeps no storage here.
        }
      },
    },
  });
  return shared;
}
