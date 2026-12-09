import type { QueryClient } from "@tanstack/react-query";

const REPOSITORY_QUERIES = new Set([
  "git-branches", "git-history", "git-commit-files", "git-commit-patch",
  "git-diff-files", "git-diff-patch", "git-file-content",
]);

/** Refresh active views and mark other cached views of this repository stale. */
export function refreshRepositoryQueries(client: QueryClient, directory: string) {
  return client.invalidateQueries({
    predicate: (query) => typeof query.queryKey[0] === "string" && REPOSITORY_QUERIES.has(query.queryKey[0]) && query.queryKey[1] === directory,
  });
}
