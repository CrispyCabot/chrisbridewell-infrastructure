export interface ConsentBannerProps {
  appName: string;
  privacyUrl: string;
  /** Pass the app's in-app browser opener on Android so the policy opens outside the WebView. */
  openLink?: (url: string) => void;
}
