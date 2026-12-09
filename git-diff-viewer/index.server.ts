import type { PluginServerContext } from "@getpaseo/plugin/server";
import { getDiff } from "./server/diff";
import { diffRpc } from "./shared/diff";
import { branchesRpc, historyRpc, commitRpc, fetchBranchesRpc } from "./shared/history";
import { getBranches, getHistory, getCommit, fetchBranches } from "./server/history";
import { repositoriesRpc } from "./shared/repositories";
import { getRepositories } from "./server/repositories";
import { fileContentRpc } from "./shared/file";
import { getFileContent } from "./server/file";

export default function contribute(server: PluginServerContext) {
  server.handle(diffRpc, getDiff);
  server.handle(branchesRpc, getBranches);
  server.handle(fetchBranchesRpc, fetchBranches);
  server.handle(historyRpc, getHistory);
  server.handle(commitRpc, getCommit);
  server.handle(repositoriesRpc, getRepositories);
  server.handle(fileContentRpc, getFileContent);
  return () => {};
}
