import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

const ROOT = path.resolve(__dirname, '../..');

describe('Vercel & Production Bundle Render Safeguards', () => {
  it('provides a zero-dependency src/buffer-shim.ts initializing global Buffer, global, and process', async () => {
    const shimPath = path.join(ROOT, 'src', 'buffer-shim.ts');
    const shimContent = fs.readFileSync(shimPath, 'utf8');
    // Must not import internal app modules (prevents Rollup from bundling into entry chunk)
    expect(shimContent).not.toMatch(/from\s+['"]\.\//);
    expect(shimContent).not.toMatch(/from\s+['"]@\//);

    const mod = await import('@/buffer-shim');
    expect(mod.Buffer).toBeDefined();
    expect((globalThis as any).Buffer).toBeDefined();
    expect((globalThis as any).global).toBeDefined();
    expect((globalThis as any).process).toBeDefined();
  });

  it('configures vite.config.ts to emit vendor-buffer and import it at top of vendor-ton and entry chunks', () => {
    const viteConfig = fs.readFileSync(path.join(ROOT, 'vite.config.ts'), 'utf8');
    expect(viteConfig).toContain("return 'vendor-buffer';");
    expect(viteConfig).toContain('tonjamEarlyBufferPolyfillPlugin');
    expect(viteConfig).toContain("item.name === 'vendor-ton'");
  });

  it('configures vercel.json with Vite dist output, API function entrypoints, and non-swallowing SPA rewrites', () => {
    const vercelConfig = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
    expect(vercelConfig.outputDirectory).toBe('dist');
    expect(vercelConfig.routes).toBeUndefined();
    expect(Array.isArray(vercelConfig.rewrites)).toBe(true);

    const spaRewrite = vercelConfig.rewrites.find((r: any) => r.destination === '/index.html');
    expect(spaRewrite).toBeDefined();
    expect(spaRewrite.source).toContain('api/');
    expect(spaRewrite.source).toContain('assets/');
    expect(spaRewrite.source).toContain('tonconnect-manifest');
    expect(spaRewrite.source).toContain('sw');

    expect(fs.existsSync(path.join(ROOT, 'api', 'index.ts'))).toBe(true);
    expect(fs.existsSync(path.join(ROOT, 'api', '[...path].ts'))).toBe(true);
  });

  it('ensures server.ts is Vercel serverless safe (/tmp uploads, /api/health, and !isVercel static guard)', () => {
    const serverSrc = fs.readFileSync(path.join(ROOT, 'server.ts'), 'utf8');
    expect(serverSrc).toContain("path.join('/tmp', 'tonjam-uploads')");
    expect(serverSrc).toContain("app.get('/api/health'");
    expect(serverSrc).toContain("process.env.NODE_ENV === 'production' && !isVercel");
  });
});
