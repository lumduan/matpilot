import { describe, expect, it, vi } from 'vitest';
import { OfflineClient, SHOWN_CHECK_MS, type OfflineEnvironment, type UpdateMode } from './client';
import type { ToWorker, WorkerStatus } from './protocol';

class FakeWorker extends EventTarget {
  readonly sent: ToWorker[] = [];
  constructor(public state: ServiceWorkerState = 'activated') {
    super();
  }
  postMessage(message: ToWorker) {
    this.sent.push(message);
  }
}

class FakeRegistration extends EventTarget {
  active: FakeWorker | null = new FakeWorker();
  waiting: FakeWorker | null = null;
  installing: FakeWorker | null = null;
  update = vi.fn(async () => undefined);
}

function setUp(
  options: {
    secure?: boolean;
    standalone?: boolean;
    controlled?: boolean;
    /** A new build was saved before the page opened. */
    waiting?: boolean;
    mode?: UpdateMode;
    online?: boolean;
  } = {},
) {
  const registration = new FakeRegistration();
  if (options.waiting) registration.waiting = new FakeWorker('installed');
  const clock = { now: 1_000_000 };
  const shown: (() => void)[] = [];
  const loaded: (() => void)[] = [];
  const timers: (() => void)[] = [];
  const modes: UpdateMode[] = [];
  const container = Object.assign(new EventTarget(), {
    controller: options.controlled === false ? null : {},
    register: vi.fn(async () => registration),
    ready: Promise.resolve(registration),
  });
  const page = new EventTarget();
  const storage = { persist: vi.fn(async () => true), persisted: vi.fn(async () => false) };
  const reload = vi.fn();
  const env: OfflineEnvironment = {
    secure: options.secure ?? true,
    container: container as unknown as ServiceWorkerContainer,
    window: page as unknown as OfflineEnvironment['window'],
    standalone: () => options.standalone ?? false,
    online: () => options.online ?? true,
    storage: storage as unknown as OfflineEnvironment['storage'],
    reload,
    every: () => undefined,
    whenShown: (run) => shown.push(run),
    afterLoad: (run) => loaded.push(run),
    after: (_ms, run) => timers.push(run),
    now: () => clock.now,
    updateMode: { get: () => options.mode ?? 'ask', set: (mode) => modes.push(mode) },
  };
  const client = new OfflineClient(env);
  client.subscribe(() => undefined);
  /** A worker's status message, as the page hears it. */
  const hear = (source: FakeWorker | null, status: Partial<WorkerStatus>) =>
    container.dispatchEvent(
      Object.assign(new Event('message'), {
        source,
        data: {
          type: 'status',
          version: 'v1',
          state: 'off',
          filesDone: 0,
          filesTotal: 10,
          bytesDone: 0,
          bytesTotal: 1000,
          built: null,
          error: null,
          ...status,
        } satisfies WorkerStatus,
      }),
    );
  /** The page brought to the front. */
  const show = () => shown.forEach((run) => run());
  /** The page's load event, then any timers. */
  const load = () => loaded.splice(0).forEach((run) => run());
  const tick = () => timers.splice(0).forEach((run) => run());
  return {
    client,
    container,
    registration,
    page,
    storage,
    reload,
    hear,
    clock,
    show,
    modes,
    load,
    tick,
  };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('OfflineClient', () => {
  it('registers the worker for the whole site and asks it how the copy is', async () => {
    const { container, registration } = setUp();
    await settle();
    expect(container.register).toHaveBeenCalledWith('/sw.js', {
      scope: '/',
      updateViaCache: 'none',
    });
    expect(registration.active?.sent).toEqual([{ type: 'status' }]);
  });

  it('follows the copy, and goes on saving a paused one by itself', async () => {
    const { client, registration, hear } = setUp();
    await settle();
    hear(registration.active, { state: 'saving', filesDone: 4, bytesDone: 400 });
    expect(client.current.copy?.state).toBe('saving');
    hear(registration.active, { state: 'paused', filesDone: 4 });
    await settle();
    expect(registration.active?.sent.at(-1)).toEqual({ type: 'keep' });
  });

  it('keeps the copy when asked, and asks the browser to keep it for good', async () => {
    const { client, registration, storage } = setUp();
    await settle();
    await client.keep();
    expect(registration.active?.sent.at(-1)).toEqual({ type: 'keep' });
    expect(storage.persist).toHaveBeenCalled();
    expect(client.current.persisted).toBe(true);
    await client.remove();
    expect(registration.active?.sent.at(-1)).toEqual({ type: 'remove' });
  });

  it('keeps the copy without asking when MatPilot runs as an installed app, once', async () => {
    const { registration, hear } = setUp({ standalone: true });
    await settle();
    hear(registration.active, { state: 'off' });
    hear(registration.active, { state: 'off' });
    await settle();
    expect(registration.active?.sent.filter((message) => message.type === 'keep')).toHaveLength(1);
  });

  it("offers the browser's install prompt instead of the browser's own bar", async () => {
    const { client, page } = setUp();
    const prompt = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt: vi.fn(async () => undefined),
      userChoice: Promise.resolve({ outcome: 'accepted' as const }),
    });
    page.dispatchEvent(prompt);
    expect(prompt.defaultPrevented).toBe(true);
    expect(client.current.canInstall).toBe(true);
    expect(await client.install()).toBe('accepted');
    expect(prompt.prompt).toHaveBeenCalled();
    expect(client.current.canInstall).toBe(false);
    expect(await client.install()).toBe('unavailable');
  });

  it('switches to a waiting build only when asked, then reloads this page', async () => {
    const { client, container, registration, reload, hear } = setUp();
    const next = new FakeWorker('installing');
    registration.installing = next;
    await settle();
    hear(next, { version: 'v2', state: 'saving' });
    expect(client.current.next?.version).toBe('v2');
    expect(client.current.copy).toBeNull();
    registration.installing = null;
    registration.waiting = next;
    next.state = 'installed';
    next.dispatchEvent(new Event('statechange'));
    expect(client.current.updateReady).toBe(true);
    container.dispatchEvent(new Event('controllerchange'));
    expect(reload).not.toHaveBeenCalled();
    client.applyUpdate();
    expect(next.sent).toEqual([{ type: 'take-over' }]);
    container.dispatchEvent(new Event('controllerchange'));
    expect(reload).toHaveBeenCalledOnce();
  });

  it('says another tab updated MatPilot only where pages come from the copy', async () => {
    const withCopy = setUp();
    await settle();
    withCopy.hear(withCopy.registration.active, { state: 'ready' });
    withCopy.container.dispatchEvent(new Event('controllerchange'));
    expect(withCopy.client.current.updatedElsewhere).toBe(true);

    const withoutCopy = setUp();
    await settle();
    withoutCopy.hear(withoutCopy.registration.active, { state: 'off' });
    withoutCopy.container.dispatchEvent(new Event('controllerchange'));
    expect(withoutCopy.client.current.updatedElsewhere).toBe(false);

    const firstVisit = setUp({ controlled: false });
    await settle();
    firstVisit.hear(firstVisit.registration.active, { state: 'ready' });
    firstVisit.container.dispatchEvent(new Event('controllerchange'));
    expect(firstVisit.client.current.updatedElsewhere).toBe(false);
  });

  it('registers nothing on an http:// address', async () => {
    const { client, container } = setUp({ secure: false });
    await settle();
    expect(client.current.support).toBe('insecure');
    expect(container.register).not.toHaveBeenCalled();
  });

  it('switches by itself as MatPilot opens, once the page has loaded, when set to', async () => {
    const { client, container, registration, reload, load } = setUp({
      waiting: true,
      mode: 'on-open',
    });
    await settle();
    expect(client.current.updatingByItself).toBe(true);
    // Not while the page is still loading through the old version.
    expect(registration.waiting?.sent).toEqual([]);
    load();
    expect(registration.waiting?.sent).toEqual([{ type: 'take-over' }]);
    container.dispatchEvent(new Event('controllerchange'));
    expect(reload).toHaveBeenCalledOnce();
  });

  it('asks with the notice instead if the switch does not happen in time', async () => {
    const { client, load, tick } = setUp({ waiting: true, mode: 'on-open' });
    await settle();
    load();
    tick();
    expect(client.current.updatingByItself).toBe(false);
    expect(client.current.updateReady).toBe(true);
  });

  it('asks first otherwise, and Later hides the notice until another build waits', async () => {
    const { client, registration } = setUp({ waiting: true });
    await settle();
    expect(client.current.updatingByItself).toBe(false);
    expect(registration.waiting?.sent).toEqual([]);
    expect(client.current.updateReady).toBe(true);
    expect(client.current.updateDismissed).toBe(false);
    client.dismissUpdate();
    expect(client.current.updateDismissed).toBe(true);
    // A newer build still: the notice comes back for it.
    const newer = new FakeWorker('installed');
    registration.waiting = newer;
    newer.dispatchEvent(new Event('statechange'));
    expect(client.current.updateDismissed).toBe(true);
    registration.installing = null;
    const third = new FakeWorker('installing');
    registration.installing = third;
    registration.dispatchEvent(new Event('updatefound'));
    registration.installing = null;
    registration.waiting = third;
    third.state = 'installed';
    third.dispatchEvent(new Event('statechange'));
    expect(client.current.updateDismissed).toBe(false);
  });

  it('looks for a new version as it opens, when the internet is back, and when shown again', async () => {
    const { registration, page, clock, show } = setUp();
    await settle();
    expect(registration.update).toHaveBeenCalledTimes(1);
    page.dispatchEvent(new Event('online'));
    await settle();
    expect(registration.update).toHaveBeenCalledTimes(2);
    // Brought to the front soon after: no need to ask again.
    clock.now += 60_000;
    show();
    expect(registration.update).toHaveBeenCalledTimes(2);
    clock.now += SHOWN_CHECK_MS;
    show();
    await settle();
    expect(registration.update).toHaveBeenCalledTimes(3);
  });

  it('checks by hand, and keeps the chosen mode', async () => {
    const { client, registration, modes } = setUp();
    await settle();
    expect(await client.checkNow()).toBe('newest');
    registration.update.mockImplementationOnce(async () => {
      registration.installing = new FakeWorker('installing');
    });
    expect(await client.checkNow()).toBe('newer');
    registration.update.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    registration.installing = null;
    expect(await client.checkNow()).toBe('failed');
    client.setUpdateMode('on-open');
    expect(client.current.updateMode).toBe('on-open');
    expect(modes).toEqual(['on-open']);
    const offline = setUp({ online: false });
    await settle();
    expect(await offline.client.checkNow()).toBe('offline');
  });
});
