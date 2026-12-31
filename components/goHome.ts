import { router } from 'expo-router';

/** Close everything that is open and show Today. */
export function goHome() {
  if (router.canDismiss()) router.dismissAll();
  router.replace('/');
}
