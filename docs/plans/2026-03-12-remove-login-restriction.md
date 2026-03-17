# Remove Login Restriction Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 去除 vibe-kanban 本地部署的登录限制，未登录用户可以使用全部核心功能，同时禁止触发任何远程同步 API 调用。

**Architecture:** 修改 `LocalAuthProvider` 使 `isSignedIn` 固定为 `true`、`isLoaded` 固定为 `true`，这样所有依赖 `isSignedIn` 的核心功能 gate 自动通过。同时将所有远程同步相关的 hooks/components 中的 `enabled` 条件改为始终 `false`，确保不触发任何远程 API 调用（organizations、remote projects、relay、electric shape 订阅等）。

**Tech Stack:** React, TypeScript, TanStack Query, ElectricSQL shapes

---

## 背景说明

本地 vibe-kanban 应用的认证状态来自后端 `/api/auth/status`，返回 `LoggedOut | LoggedIn`。
`LocalAuthProvider` 将 `loginStatus.status === 'loggedin'` 映射为 `isSignedIn`。

`isSignedIn` 有两种用途：
1. **核心功能 gate**（如 `ProjectKanban` 中的 LoginRequiredPrompt）— 需要去掉
2. **远程同步功能 gate**（如 organizations query、electric shape 订阅）— 需要保持禁用

---

### Task 1: 修改 `LocalAuthProvider` — 始终返回已登录状态

**Files:**
- Modify: `packages/web-core/src/shared/providers/auth/LocalAuthProvider.tsx`

**Step 1: 读取当前文件确认内容**

文件路径：`packages/web-core/src/shared/providers/auth/LocalAuthProvider.tsx`

当前内容（第 17 行）：
```typescript
isSignedIn: loginStatus?.status === 'loggedin',
isLoaded: loginStatus !== null,
userId: loginStatus?.status === 'loggedin' ? loginStatus.profile.user_id : null,
```

**Step 2: 修改 `LocalAuthProvider`**

将 `isSignedIn` 固定为 `true`，`isLoaded` 固定为 `true`，`userId` 固定为 `'local'`：

```typescript
export function LocalAuthProvider({ children }: LocalAuthProviderProps) {
  const value = useMemo<AuthContextValue>(
    () => ({
      isSignedIn: true,
      isLoaded: true,
      userId: 'local',
    }),
    []
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
```

注意：`useUserSystem` 的 import 和调用可以一并删除，因为不再需要 `loginStatus`。

**Step 3: 验证类型检查通过**

```bash
cd /Users/xingguishuai/develop/workspaces/.vibe-kanban-workspaces/3751-/vibe-kanban
pnpm run check 2>&1 | head -50
```

Expected: 无类型错误（或只有与此无关的已有错误）

**Step 4: Commit**

```bash
git add packages/web-core/src/shared/providers/auth/LocalAuthProvider.tsx
git commit -m "feat: make LocalAuthProvider always return signed-in state for local deployment"
```

---

### Task 2: 禁用 `useUserOrganizations` 中的远程 API 调用

**Files:**
- Modify: `packages/web-core/src/shared/hooks/useUserOrganizations.ts`

**Step 1: 当前文件内容**

```typescript
enabled: isSignedIn,
```

**Step 2: 将 enabled 改为 false**

将第 16 行从 `enabled: isSignedIn,` 改为 `enabled: false,`

完整修改后：
```typescript
export function useUserOrganizations() {
  return useQuery<ListOrganizationsResponse>({
    queryKey: organizationKeys.userList(),
    queryFn: () => organizationsApi.getUserOrganizations(),
    enabled: false,
    staleTime: 5 * 60 * 1000,
  });
}
```

同时删除不再需要的 `useAuth` 导入和调用（第 3、11 行）。

**Step 3: 验证**

```bash
pnpm run check 2>&1 | head -50
```

**Step 4: Commit**

```bash
git add packages/web-core/src/shared/hooks/useUserOrganizations.ts
git commit -m "feat: disable remote organizations API call in local deployment"
```

---

### Task 3: 禁用 `useOrganizationProjects` 中的 Electric shape 订阅

**Files:**
- Modify: `packages/web-core/src/shared/hooks/useOrganizationProjects.ts`

**Step 1: 当前文件内容**

```typescript
const enabled = isSignedIn && !!organizationId;
```

**Step 2: 将 enabled 改为 false**

```typescript
export function useOrganizationProjects(organizationId: string | null) {
  const { data, isLoading, error } = useShape(
    PROJECTS_SHAPE,
    { organization_id: organizationId || '' },
    { enabled: false }
  );

  return {
    data,
    isLoading,
    isError: !!error,
    error,
  };
}
```

删除不再需要的 `useAuth` 导入和调用。

**Step 3: 验证并 commit**

```bash
pnpm run check 2>&1 | head -50
git add packages/web-core/src/shared/hooks/useOrganizationProjects.ts
git commit -m "feat: disable remote organization projects Electric shape in local deployment"
```

---

### Task 4: 禁用 `useAllOrganizationProjects` 中的 Electric shape 订阅

**Files:**
- Modify: `packages/web-core/src/shared/hooks/useAllOrganizationProjects.ts`

**Step 1: 当前逻辑**

```typescript
if (!isSignedIn || orgIds.length === 0) {
  setProjects([]);
  setIsLoading(false);
  return;
}
```

**Step 2: 直接在 useEffect 顶部返回空数组**

将 `isSignedIn` 条件改为始终不执行远程订阅：

```typescript
export function useAllOrganizationProjects() {
  const { data: orgsData } = useUserOrganizations();

  const orgIds = useMemo(
    () => (orgsData?.organizations ?? []).map((o) => o.id),
    [orgsData?.organizations]
  );

  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Remote sync disabled for local deployment
  // orgIds will always be empty since useUserOrganizations is disabled

  return { data: projects, isLoading };
}
```

同时删除不再需要的 `useAuth` 导入和 `isSignedIn` 相关代码，以及 Electric shape 订阅逻辑（createShapeCollection 等）。

**Step 3: 验证并 commit**

```bash
pnpm run check 2>&1 | head -50
git add packages/web-core/src/shared/hooks/useAllOrganizationProjects.ts
git commit -m "feat: disable remote all-organization projects sync in local deployment"
```

---

### Task 5: 禁用 `UserProvider` 中的 Electric shape 订阅

**Files:**
- Modify: `packages/web-core/src/shared/providers/remote/UserProvider.tsx`

**Step 1: 当前逻辑**

```typescript
const enabled = isSignedIn;
const workspacesResult = useShape(USER_WORKSPACES_SHAPE, params, { enabled });
```

**Step 2: 将 enabled 改为 false**

```typescript
export function UserProvider({ children }: UserProviderProps) {
  const params = useMemo(() => ({}), []);

  const workspacesResult = useShape(USER_WORKSPACES_SHAPE, params, { enabled: false });

  // ... rest of the component unchanged
}
```

删除不再需要的 `useAuth` 导入和 `isSignedIn` 变量。

**Step 3: 验证并 commit**

```bash
pnpm run check 2>&1 | head -50
git add packages/web-core/src/shared/providers/remote/UserProvider.tsx
git commit -m "feat: disable remote user workspaces Electric shape in local deployment"
```

---

### Task 6: 禁用 `SharedAppLayout` 中的远程 shape 订阅

**Files:**
- Modify: `packages/web-core/src/shared/components/ui-new/containers/SharedAppLayout.tsx`

**Step 1: 定位相关代码（约第 114-120 行）**

```typescript
const {
  data: orgProjects = [],
  isLoading,
  updateMany: updateManyProjects,
} = useShape(PROJECTS_SHAPE, projectParams, {
  enabled: isSignedIn && !!selectedOrgId,
  mutation: PROJECT_MUTATION,
});
```

**Step 2: 将 enabled 改为 false**

```typescript
const {
  data: orgProjects = [],
  isLoading,
  updateMany: updateManyProjects,
} = useShape(PROJECTS_SHAPE, projectParams, {
  enabled: false,
  mutation: PROJECT_MUTATION,
});
```

注意：`isSignedIn` 变量在此文件中还用于：
- 第 271 行：`handleMigrate` 中的 `if (!isSignedIn)` — 保留（只影响迁移流程UI，不影响远程API）
- 第 305、366、429 行：传递给 AppBar/UI 组件的 prop — 保留（只影响UI显示）

所以只修改 `enabled` 条件，不删除 `isSignedIn` 的使用。

**Step 3: 验证并 commit**

```bash
pnpm run check 2>&1 | head -50
git add packages/web-core/src/shared/components/ui-new/containers/SharedAppLayout.tsx
git commit -m "feat: disable remote projects Electric shape in SharedAppLayout for local deployment"
```

---

### Task 7: 最终验证 — 运行完整类型检查和 lint

**Step 1: 类型检查**

```bash
cd /Users/xingguishuai/develop/workspaces/.vibe-kanban-workspaces/3751-/vibe-kanban
pnpm run check
```

Expected: 通过（无新增错误）

**Step 2: Lint 检查**

```bash
pnpm run lint
```

Expected: 通过（无新增错误）

**Step 3: 格式化**

```bash
pnpm run format
```

**Step 4: 最终 commit（如果 format 有修改）**

```bash
git add -A
git commit -m "chore: format code after login restriction removal"
```

---

## 验证方式

启动本地开发服务器后验证：

1. **未登录时可以查看 ProjectKanban** — 不再显示 LoginRequiredPrompt
2. **LocalProjectKanban 显示 ProjectsGuide** — `isSignedIn: true` 且 `isLoaded: true` 时自动触发
3. **浏览器 Network 面板** — 不应有任何对 `/v1/organizations`、`/electric`、`/v1/profile` 的请求
4. **核心功能正常** — 工作区、issues、看板均可正常使用

## 注意事项

- `RelaySettingsSection`、`RemoteProjectsSettingsSection`、`OrganizationsSettingsSection` 中的 `isSignedIn` 检查**不需要改动** — 它们检查 `isSignedIn` 来决定是否显示登录提示，但由于 Task 1 中 `isSignedIn` 固定为 `true`，这些 sections 会尝试显示内容。如果远程 API 返回空数据（因为 Task 2-6 中的查询全部 `enabled: false`），则这些 sections 会显示空列表，这是可接受的行为。
- `SignIn` action（command bar 中）的 `isVisible: (ctx) => !ctx.isSignedIn` 会因为 `isSignedIn: true` 而自动隐藏，这是预期行为。
- `SignOut` action 的 `isVisible: (ctx) => ctx.isSignedIn` 会显示，但执行时调用 `oauthApi.logout()` 会失败（无 session），这在可接受范围内（或者可以在后续 task 中隐藏 SignOut）。
