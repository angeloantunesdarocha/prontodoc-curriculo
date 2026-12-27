// PKCE requires the login and callback to share the same browser origin.
export const stablePreview = "https://prontodoc-curriculo-git-test-entrevista-a-ceeeea-angeloantunes1.vercel.app";

export function needsStableLogin(origin: string, previewOnly: boolean) {
  return previewOnly && origin !== stablePreview;
}
