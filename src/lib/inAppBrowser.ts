const IN_APP =
  /; wv\)|FBAN|FBAV|FB_IAB|Instagram|WhatsApp|Snapchat|musical_ly|TikTok|LinkedInApp|Line\/|Twitter/i;

/**
 * True inside another app's built-in browser, such as Instagram's. Google refuses
 * to sign anyone in there and shows its own error page, so we warn parents first.
 * An iPhone home-screen app also has no "Safari" in its name, hence `standalone`.
 */
export function isInAppBrowser(userAgent: string, standalone: boolean): boolean {
  if (IN_APP.test(userAgent)) return true;
  const isIos = /iPhone|iPad|iPod/.test(userAgent);
  return isIos && !standalone && !/Safari\//.test(userAgent);
}

export function inAppBrowserNow(): boolean {
  const standalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return isInAppBrowser(navigator.userAgent, standalone);
}
