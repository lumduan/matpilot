/**
 * What pdf.js's build for older browsers still takes for granted (./picture.ts): it brings its own
 * stand-ins for the newest things, but calls `Promise.withResolvers` as it is, which came with
 * Chrome 119, Safari 17.4 and Firefox 121. Imported for what it does, before pdf.js, on the page
 * and in its worker (./pdf-worker.ts).
 */
type WithResolvers = <T>() => {
  promise: Promise<T>;
  resolve: (value: T | PromiseLike<T>) => void;
  reject: (reason?: unknown) => void;
};

/** `Promise.withResolvers` as the language has it (ECMAScript 2024, 27.2.4.9). */
export const withResolvers: WithResolvers = <T>() => {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
};

const constructor = Promise as unknown as { withResolvers?: WithResolvers };
constructor.withResolvers ??= withResolvers;
