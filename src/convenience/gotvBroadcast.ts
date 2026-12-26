/**
 * Client for GOTV broadcasts over HTTP (`tv_broadcast`), the protocol of the
 * game's `playcast` console command.
 *
 * `<url>/sync` tells the current fragment. `<n>/start` has the signon data,
 * then the current fragment is read in full, and from then on one
 * `<n>/delta` after another. A fragment covers a few seconds and answers 404
 * until it is complete.
 */

export interface BroadcastSync {
  readonly tick: number;
  readonly fragment: number;
  readonly signup_fragment: number;
  readonly tps: number;
  readonly map: string;
  readonly protocol: number;
  readonly token_redirect?: string;
}

export interface BroadcastOptions {
  readonly signal?: AbortSignal;
  readonly fetch?: (url: string, init: { signal?: AbortSignal }) => Promise<Response>;
  readonly retryDelayMs?: number;
  readonly timeoutMs?: number;
}

export interface Broadcast {
  readonly url: string;
  readonly sync: BroadcastSync;
  readonly fragments: AsyncGenerator<Uint8Array, void, undefined>;
}

const PROTOCOL = 4;
const DEFAULT_RETRY_DELAY_MS = 1500;
const DEFAULT_TIMEOUT_MS = 60_000;

export async function openBroadcast(
  url: string,
  options: BroadcastOptions = {},
): Promise<Broadcast> {
  const { signal } = options;
  const doFetch = options.fetch ?? ((input, init) => fetch(input, init));
  const get = (path: string, base: string): Promise<Response> =>
    doFetch(new URL(path, base).toString(), signal === undefined ? {} : { signal });

  let base = url.endsWith("/") ? url : `${url}/`;
  const response = await get("sync", base);
  if (!response.ok) throw new Error(`GOTV broadcast: ${response.status} for ${base}sync`);
  const sync = (await response.json()) as BroadcastSync;
  if (sync.protocol !== PROTOCOL) {
    throw new Error(`GOTV broadcast: expected protocol ${PROTOCOL}, got ${sync.protocol}`);
  }
  if (sync.token_redirect) {
    base = new URL(sync.token_redirect, base).toString();
    if (!base.endsWith("/")) base += "/";
  }

  async function* fragments(): AsyncGenerator<Uint8Array, void, undefined> {
    const start = await get(`${sync.signup_fragment ?? 0}/start`, base);
    if (!start.ok) throw new Error(`GOTV broadcast: ${start.status} for the start fragment`);
    yield new Uint8Array(await start.arrayBuffer());

    const retryDelayMs = options.retryDelayMs ?? DEFAULT_RETRY_DELAY_MS;
    const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    let fragment = sync.fragment;
    let type = "full";
    let waitingSince = Date.now();
    for (;;) {
      const data = await tryGet(() => get(`${fragment}/${type}`, base), signal);
      if (data === undefined) {
        if (Date.now() - waitingSince >= timeoutMs) return;
        await delay(retryDelayMs, signal);
        continue;
      }
      yield data;
      waitingSince = Date.now();
      // The current fragment is needed both in full and as a delta.
      if (type === "full") type = "delta";
      else fragment += 1;
    }
  }
  return { url: base, sync, fragments: fragments() };
}

async function tryGet(
  request: () => Promise<Response>,
  signal: AbortSignal | undefined,
): Promise<Uint8Array | undefined> {
  try {
    const response = await request();
    return response.ok ? new Uint8Array(await response.arrayBuffer()) : undefined;
  } catch {
    // The network failed, which may pass; or the caller aborted.
    signal?.throwIfAborted();
    return undefined;
  }
}

function delay(ms: number, signal: AbortSignal | undefined): Promise<void> {
  return new Promise((resolve, reject) => {
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(signal!.reason as Error);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}
