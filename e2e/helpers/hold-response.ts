import { Page } from '@playwright/test';

/**
 * Hold every request matching `urlGlob` until `release()` is called, so a
 * test can check a loading state that a fast response would hide.
 *
 * All requests wait on one gate, so `release()` also works when it is called
 * before the request arrives.
 *
 * The app cancels a sample fetch after 10 s (SAMPLE_FETCH_TIMEOUT_MS in
 * src/components/ui/FileUpload.tsx), so release well inside that.
 */
export async function holdResponse(page: Page, urlGlob: string): Promise<{ release: () => void }> {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });

  await page.route(urlGlob, async (route) => {
    await gate;
    await route.continue();
  });

  return { release };
}
