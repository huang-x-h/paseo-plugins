import { type PluginClientContext, type PluginWorkspacePanelProps, useRpc, useTabState, useWorkspace } from "@getpaseo/plugin/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { z } from "zod";
import { DiffPanel } from "./client/diff";
import { HistoryPanel } from "./client/history";
import { refreshRepositoryQueries } from "./client/refresh";
import { useSharedPanelState } from "./client/shared-state";
import { repositoriesRpc } from "./shared/repositories";
import { fetchBranchesRpc } from "./shared/history";

type Tab = "changes" | "history";

const panelStateSchema = z.object({
  selected: z.string(),
  extraRoots: z.array(z.string()),
  tab: z.enum(["changes", "history"]),
});
type PanelState = z.infer<typeof panelStateSchema>;

function GitPanel(props: PluginWorkspacePanelProps) {
  const { theme, layout, workspaceId, tab: panelTab } = props;
  const directory = useWorkspace(workspaceId, (workspace) => workspace.directory) ?? "";
  const getRepositories = useRpc(repositoriesRpc);
  const fetchBranches = useRpc(fetchBranchesRpc);
  const [fetchError, setFetchError] = useState("");
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const [persisted, setPersisted] = useTabState(panelTab, panelStateSchema, { selected: "", extraRoots: [], tab: "changes" } satisfies PanelState);
  const [filter, setFilter] = useState("");
  const [repoPicker, setRepoPicker] = useState(false);
  // Shared across every instance of the panel in this workspace.
  const { shared, write } = useSharedPanelState(workspaceId, persisted);
  const setState = (next: PanelState) => { write(next); setPersisted(next); };
  const tab = shared.tab;
  const setTab = (next: Tab) => setState({ ...shared, tab: next });
  const selected = shared.selected;
  const setSelected = (next: string) => setState({ ...shared, selected: next });
  const extraRoots = shared.extraRoots;
  const setExtraRoots = (next: string[]) => setState({ ...shared, extraRoots: next });
  const result = useQuery({
    queryKey: ["git-repositories", directory, extraRoots],
    queryFn: () => getRepositories({ directory, roots: extraRoots }),
    enabled: !!directory,
    staleTime: Infinity,
    // Refresh when the panel opens so newly added repositories show up.
    refetchOnMount: "always",
  });
  const repositories = result.data?.repositories ?? [];
  const currentRepo = repositories.find((repo) => repo.directory === selected) ?? repositories[0];
  const current = currentRepo?.directory ?? "";
  const text = { color: theme.colors.foreground };
  const muted = { color: theme.colors.foregroundMuted };
  const button = { padding: 8, borderWidth: 1, borderColor: theme.colors.foregroundMuted, borderRadius: 5 };
  const active = { backgroundColor: theme.colors.accent };
  const activeText = { color: theme.colors.accentForeground };
  const changed = currentRepo ? currentRepo.staged + currentRepo.unstaged + currentRepo.untracked + currentRepo.conflicts : 0;
  const matched = repositories.filter((repo) => repo.directory.toLowerCase().includes(filter.trim().toLowerCase()));
  const refresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    setFetchError("");
    try {
      if (current) {
        try { await fetchBranches({ directory: current }); }
        catch (error) { setFetchError(error instanceof Error ? error.message : String(error)); }
      }
      await Promise.all([
        result.refetch(),
        refreshRepositoryQueries(queryClient, current),
      ]);
    } finally { setRefreshing(false); }
  };
  return <View style={{ flex: 1, backgroundColor: theme.colors.surface0 }}>
    <View style={{ flexDirection: "row", flexWrap: "wrap", paddingHorizontal: layout.compact ? 10 : 16, paddingTop: 10, gap: 8 }}>
      {([ ["changes", "查看改动"], ["history", "提交历史"] ] as const).map(([id, title]) => <Pressable key={id} accessibilityRole="button" onPress={() => setTab(id)} style={{ padding: 8, borderRadius: 5, ...(tab === id ? active : {}) }}><Text style={tab === id ? activeText : text}>{title}</Text></Pressable>)}
      <Pressable accessibilityRole="button" accessibilityLabel="刷新仓库和当前内容，并获取当前仓库的源端分支" accessibilityState={{ disabled: refreshing }} disabled={refreshing} onPress={() => void refresh()} style={{ padding: 8, borderRadius: 5, borderWidth: 1, borderColor: theme.colors.border }}><Text style={text}>{refreshing ? "刷新中…" : "刷新（含源端）"}</Text></Pressable>
    </View>
    <View style={{ flex: 1, minHeight: 0, gap: 8, padding: layout.compact ? 8 : 12 }}>
      <View style={{ gap: 6 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="选择仓库" accessibilityState={{ expanded: repoPicker }} onPress={() => setRepoPicker(!repoPicker)} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, padding: 8, borderRadius: 6, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surface1 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text numberOfLines={1} style={text} selectable>{currentRepo ? currentRepo.directory : result.isFetching ? "正在扫描仓库…" : "未找到 Git 仓库"}</Text>
            {currentRepo && <Text numberOfLines={1} style={muted}>
              {currentRepo.branch || "未知分支"}{currentRepo.upstream ? ` → ${currentRepo.upstream}` : ""}{currentRepo.upstream ? ` ↑${currentRepo.ahead} ↓${currentRepo.behind}` : ""}
              {changed > 0 ? ` · ${changed} 处改动` : " · 工作区干净"}
            </Text>}
          </View>
          <Text style={muted}>{repoPicker ? "▴" : "▾"}</Text>
        </Pressable>
        {repoPicker && <View style={{ gap: 6 }}>
          <TextInput accessibilityLabel="检索仓库" value={filter} onChangeText={setFilter} placeholder="按仓库路径检索" placeholderTextColor={theme.colors.foregroundMuted} style={{ ...button, ...text }} />
          <ScrollView style={{ maxHeight: 240 }} contentContainerStyle={{ gap: 4 }}>
            {matched.map((repo) => <Pressable accessibilityRole="button" key={repo.directory} onPress={() => { setSelected(repo.directory); setRepoPicker(false); }} style={{ padding: 8, borderRadius: 5, backgroundColor: current === repo.directory ? theme.colors.accent : theme.colors.surface1, borderWidth: 1, borderColor: theme.colors.border }}>
              <Text numberOfLines={1} style={{ ...(current === repo.directory ? activeText : text), fontSize: 12 }} selectable>{repo.directory}</Text>
              <Text numberOfLines={1} style={{ ...(current === repo.directory ? activeText : muted), fontSize: 11 }}>{repo.branch || "未知分支"}{repo.staged + repo.unstaged + repo.untracked > 0 ? ` · ${repo.staged + repo.unstaged + repo.untracked} 处改动` : ""}</Text>
            </Pressable>)}
            {repositories.length === 0 && <Text style={muted}>{result.isFetching ? "正在扫描…" : "没有可切换的仓库。"}</Text>}
            {repositories.length > 0 && matched.length === 0 && <Text style={muted}>没有匹配的仓库。</Text>}
          </ScrollView>
        </View>}
      </View>
      {fetchError && <Text selectable style={text}>{fetchError} 本地内容已刷新。</Text>}
      {result.error && <Text selectable style={text}>扫描失败：{result.error instanceof Error ? result.error.message : String(result.error)}</Text>}
      {result.data?.truncated && <Text style={muted}>仓库扫描达到上限，列表可能不完整。</Text>}
      {!!result.data?.warnings.length && <Text style={muted} selectable>部分目录扫描失败：{result.data.warnings[0]}{result.data.warnings.length > 1 ? `（共 ${result.data.warnings.length} 项）` : ""}</Text>}
      {result.data?.suggestions.map((suggestion) => <View key={suggestion.directory} style={{ gap: 6 }}>
        <Text style={muted}>工作区内没有仓库。上级目录 {suggestion.directory} 下有 {suggestion.repositoryCount} 个仓库。</Text>
        <Pressable accessibilityRole="button" onPress={() => setExtraRoots([...extraRoots, suggestion.directory])} style={button}><Text style={text}>扫描该目录</Text></Pressable>
      </View>)}
      {extraRoots.map((root) => <View key={root} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Text style={{ ...muted, flex: 1 }} numberOfLines={1} selectable>附加目录：{root}</Text>
        <Pressable accessibilityRole="button" onPress={() => setExtraRoots(extraRoots.filter((item) => item !== root))} style={button}><Text style={text}>移除</Text></Pressable>
      </View>)}
      {!current ? <Text style={muted}>{result.isFetching ? "正在扫描工作区中的 Git 仓库…" : "工作区中没有找到 Git 仓库。"}</Text> : tab === "changes" ? <DiffPanel key={current} {...props} directory={current} upstream={currentRepo?.upstream ?? ""} /> : <HistoryPanel key={current} {...props} directory={current} />}
    </View>
  </View>;
}

export default function contribute(client: PluginClientContext) {
  client.addWorkspacePanel({ id: "git-diff", title: "Git 仓库", icon: "GitCompare", context: "workspace", locations: ["workspace", "explorer"], Component: GitPanel });
  client.addCommandCenterItem({ id: "open-git-diff", title: "打开 Git 仓库面板", icon: "GitCompare", context: "workspace", onSelect({ openPanel }) { openPanel("git-diff"); } });
  return () => {};
}
