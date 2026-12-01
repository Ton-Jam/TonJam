import { Buffer } from 'buffer';

const g = globalThis as any;

if (typeof g.Buffer === 'undefined') {
  g.Buffer = Buffer;
}

if (typeof window !== 'undefined' && typeof (window as any).Buffer === 'undefined') {
  (window as any).Buffer = g.Buffer;
}

if (typeof g.global === 'undefined') {
  g.global = g;
}

if (typeof window !== 'undefined' && typeof (window as any).global === 'undefined') {
  (window as any).global = window;
}

if (typeof g.process === 'undefined') {
  g.process = {
    env: { NODE_DEBUG: undefined },
    browser: true,
    version: '',
    nextTick: (cb: (...args: any[]) => void, ...args: any[]) => setTimeout(() => cb(...args), 0),
  };
}

if (typeof window !== 'undefined' && typeof (window as any).process === 'undefined') {
  (window as any).process = g.process;
}

export { Buffer };
