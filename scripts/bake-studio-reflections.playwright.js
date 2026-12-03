// With npm run dev -- --port 4176, run this file via playwright-cli run-code
// --filename=scripts/bake-studio-reflections.playwright.js. Rebuild the
// atlases if the fixed room geometry or its reflection materials change.
async page => {
  for (const [width, variant] of [[1440, 'wide'], [390, 'compact']]) {
    const context = await page.context().browser().newContext({
      viewport: { width, height: 900 }, acceptDownloads: true,
    });
    try {
      const tab = await context.newPage();
      await tab.route('**/office-reflections-*.bin.gz*', route => route.abort());
      await tab.route('**/studio-exact/studio.js?*', async route => {
        const response = await route.fetch();
        const source = await response.text();
        const call = '    scene.environment = bakedReflection ?? captureOfficeReflections({';
        if (!source.includes(call)) throw new Error('Reflection capture call has changed');
        const body = source.replace(call, `    await windowTextureReady;
    const target = captureOfficeReflections({ THREE, renderer, scene, table, courtyard, size: innerWidth <= 760 ? 64 : 128 });
    const pixels = new Uint16Array(target.width * target.height * 4);
    renderer.readRenderTargetPixels(target, 0, 0, target.width, target.height, pixels);
    if (!pixels.some(pixel => pixel !== 0)) throw new Error('Could not read the reflection target');
    const stream = new Blob([pixels]).stream().pipeThrough(new CompressionStream('gzip'));
    const link = document.createElement('a');
    link.href = URL.createObjectURL(await new Response(stream).blob());
    link.download = 'office-reflections-${variant}.bin.gz';
    link.click();
    target.dispose();
${call}`);
        await route.fulfill({ response, body });
      });
      const download = tab.waitForEvent('download', { timeout: 30000 });
      await tab.goto('http://127.0.0.1:4176/studio-exact/index.html#studio', { waitUntil: 'domcontentloaded' });
      await (await download).saveAs(`public/studio-exact/apple-media/generated/office-reflections-${variant}.bin.gz`);
    } finally {
      await context.close();
    }
  }
}
