# Git repository viewer

Inspect the Git repositories that belong to a workspace without leaving Paseo. The panel scans the workspace for repositories, shows each repository's branch, upstream tracking status, change counts, and latest commit, and lets you switch between them from a dropdown.

Changes view. Inspect uncommitted work or compare a local branch with a source branch, using their merge base to show local branch changes. Each file offers a diff view and a full content view.

History view. Browse the commit history of any local or remote branch, read a commit message, and inspect the files it changed.

Requirements. Git must be installed on the machine that runs the daemon, and the workspace directory must sit inside a Git repository. The scan walks up to four levels below the workspace, skips dependencies and common build directories, and never follows directory symlinks. When the workspace directory contains no repository, the plugin lists parent directories that do and asks before scanning them, so unrelated repositories are never pulled in silently.

Refresh fetches all remotes for the selected repository, updates remote-tracking refs and prunes stale ones. It does not upload code or switch branches. Binary files are not previewed, files over 200KB or 5000 lines show only the beginning, and diffs longer than 200,000 characters are truncated.
