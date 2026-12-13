import {apiRequest} from './client'

export type AccessMode = 'INHERIT' | 'PUBLIC_TENANT' | 'RESTRICTED'
export type KbVisibility = 'PRIVATE' | 'PUBLIC_TENANT' | 'RESTRICTED'
export type SourceType = 'FILE' | 'TEXT' | 'QA_PAIR'
export type PrincipalType = 'TENANT_ALL' | 'ORG' | 'ORG_AND_SUB' | 'DEPT' | 'DEPT_AND_SUB' | 'ROLE' | 'USER'
export type PermissionLevel = 'READER' | 'EDITOR' | 'MANAGER'

export interface CompiledScope {
  readonly scope: string
  readonly all: boolean
  readonly selfOnly: boolean
  readonly orgIds: readonly number[]
  readonly deptIds: readonly number[]
}

export interface MyDataScope {
  readonly tenantId: number
  readonly tenantCode: string
  readonly superAdmin: boolean
  readonly userId: number | null
  readonly username: string
  readonly realName: string
  readonly orgId: number | null
  readonly deptId: number | null
  readonly extraDeptIds: readonly number[]
  readonly roleCodes: readonly string[]
  readonly pageCodes: readonly string[]
  readonly actionCodes: readonly string[]
  readonly menuScopes: Readonly<Record<string, CompiledScope>>
  readonly actionScopes: Readonly<Record<string, CompiledScope>>
}

export interface AclPrincipalOrg {
  readonly id: number
  readonly parentId: number | null
  readonly code: string
  readonly name: string
}

export interface AclPrincipalDept {
  readonly id: number
  readonly orgId: number | null
  readonly parentId: number | null
  readonly code: string
  readonly name: string
}

export interface AclPrincipalRole {
  readonly id: number
  readonly code: string
  readonly name: string
  readonly appCode: string
}

export interface AclPrincipalUser {
  readonly userId: number
  readonly username: string
  readonly realName: string
  readonly orgId: number | null
  readonly deptId: number | null
}

export interface AclPrincipals {
  readonly orgs: readonly AclPrincipalOrg[]
  readonly depts: readonly AclPrincipalDept[]
  readonly roles: readonly AclPrincipalRole[]
  readonly users: readonly AclPrincipalUser[]
}

export interface PublishedModelItem {
  readonly id?: string
  readonly modelKey?: string
  readonly kind?: string
  readonly dimensions?: number
  readonly deployment?: string
  readonly object?: string
}

export interface WorkspaceKnowledgeBase {
  readonly id: string
  readonly name: string
  readonly description: string
  readonly ownerActorId: string
  readonly egressPolicy: string
  readonly chatModel: string
  readonly embeddingModel: string
  readonly embeddingSpaceId: string
  readonly dimensions: number | null
  readonly revision: number
  readonly orgId: number | null
  readonly deptId: number | null
  readonly visibility: KbVisibility
  readonly myRole: string
  readonly effectiveRole: PermissionLevel
  readonly documentCount: number
  readonly chunkCount: number
  readonly folderCount: number
  readonly createdAt: string
  readonly updatedAt: string
}

export interface WorkspaceCategory {
  readonly id: string
  readonly parentId: string | null
  readonly treePath: string
  readonly code: string
  readonly name: string
  readonly description: string
  readonly sortOrder: number
  readonly status: 'ACTIVE' | 'DISABLED'
  readonly orgId: number | null
  readonly deptId: number | null
  readonly documentCount: number
  readonly canEdit: boolean
  readonly createdAt: string
}

export interface WorkspaceFolder {
  readonly id: string
  readonly kbId: string
  readonly parentId: string | null
  readonly treePath: string
  readonly name: string
  readonly sortOrder: number
  readonly accessMode: AccessMode
  readonly orgId: number | null
  readonly deptId: number | null
  readonly effectiveRole: PermissionLevel
  readonly documentCount: number
}

export interface WorkspaceDocument {
  readonly id: string
  readonly kbId: string
  readonly fileName: string
  readonly title: string
  readonly sourceType: SourceType
  readonly folderId: string | null
  readonly folderName: string
  readonly categoryId: string | null
  readonly categoryName: string
  readonly tags: readonly string[]
  readonly ragEnabled: boolean
  readonly accessMode: AccessMode
  readonly orgId: number | null
  readonly deptId: number | null
  readonly activeRevisionId: string | null
  readonly latestJobId: string | null
  readonly revision: number
  readonly status: string
  readonly chunkCount: number
  readonly effectiveRole: PermissionLevel
  readonly createUserId: string
  readonly createdAt: string
  readonly updatedAt: string
}

export interface WorkspaceDocumentDetail {
  readonly id: string
  readonly kbId: string
  readonly fileName: string
  readonly title: string
  readonly sourceType: SourceType
  readonly folderId: string | null
  readonly categoryId: string | null
  readonly tags: readonly string[]
  readonly ragEnabled: boolean
  readonly accessMode: AccessMode
  readonly revision: number
  readonly latestRevisionId: string | null
  readonly revisionStatus: string
  readonly chunkCount: number
  readonly content: string
  readonly effectiveRole: PermissionLevel
}

export interface WorkspaceChunk {
  readonly id: string
  readonly chunkIndex: number
  readonly content: string
  readonly charCount: number
  readonly contentHash: string
  readonly embeddingSpaceId: string
  readonly dimensions: number
  readonly createdAt: string
}

export interface WorkspaceAclEntry {
  readonly id?: string
  readonly principalType: PrincipalType
  readonly principalId: string
  readonly principalName: string
  readonly permissionLevel: PermissionLevel
}

export interface WorkspaceAclSnapshot {
  readonly kbId: string
  readonly resourceType: 'KB' | 'FOLDER' | 'DOCUMENT'
  readonly resourceId: string
  readonly accessMode: string
  readonly canManage: boolean
  readonly entries: readonly WorkspaceAclEntry[]
}

export interface RetrievalHit {
  readonly kbId: string
  readonly kbName: string
  readonly chunkId: string
  readonly documentId: string
  readonly documentRevisionId: string
  readonly title: string
  readonly fileName: string
  readonly sourceType: SourceType
  readonly folderName: string
  readonly categoryName: string
  readonly sourceHash: string
  readonly excerpt: string
  readonly score: number
  readonly vectorScore: number | null
  readonly keywordMatched: boolean
}

export interface RetrievalResponse {
  readonly hits: readonly RetrievalHit[]
  readonly searchMode: string
  readonly authorizedDocCount: number
  readonly embeddingMs: number
  readonly searchMs: number
}

export interface WorkspaceAnswerResponse {
  readonly outcome: 'ANSWERED' | 'NO_EVIDENCE'
  readonly answer: string
  readonly citations: readonly RetrievalHit[]
  readonly model: string
  readonly authorizedDocCount: number
  readonly embeddingMs: number
  readonly searchMs: number
  readonly generateMs: number
}

export interface GlobalJobItem {
  readonly id: string
  readonly kbId: string
  readonly kbName: string
  readonly type: string
  readonly resourceId: string | null
  readonly status: string
  readonly stage: string
  readonly attempt: number
  readonly errorCode: string
  readonly retryOfJobId: string | null
  readonly revision: number
  readonly createdAt: string
  readonly updatedAt: string
}

const WS = '/api/v1/yuheng/admin/workspace'

const qs = (params: Record<string, string | number | boolean | undefined | null>) => {
  const search = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') {
      search.set(k, String(v))
    }
  }
  const text = search.toString()
  return text ? `?${text}` : ''
}

export const workspaceApi = {
  myDataScope: (signal?: AbortSignal) =>
    apiRequest<MyDataScope>(`${WS}/my-data-scope`, {signal}),

  aclPrincipals: (signal?: AbortSignal) =>
    apiRequest<AclPrincipals>(`${WS}/acl-principals`, {signal}),

  models: (signal?: AbortSignal) =>
    apiRequest<{readonly items: readonly PublishedModelItem[]}>(`${WS}/models`, {signal}),

  listKnowledgeBases: (search?: string, signal?: AbortSignal) =>
    apiRequest<{readonly items: readonly WorkspaceKnowledgeBase[]; readonly total: number}>(
      `${WS}/knowledge-bases${qs({search})}`, {signal}),

  createKnowledgeBase: (body: {
    name: string
    description?: string
    egressPolicy: string
    chatModel: string
    embeddingModel: string
    visibility?: KbVisibility
  }) => apiRequest<WorkspaceKnowledgeBase>(`${WS}/knowledge-bases`, {
    method: 'POST',
    body,
    idempotencyKey: `kb-${crypto.randomUUID()}`,
  }),

  listCategories: (signal?: AbortSignal) =>
    apiRequest<{readonly items: readonly WorkspaceCategory[]; readonly total: number}>(`${WS}/categories`, {signal}),

  createCategory: (body: {
    name: string
    code?: string
    parentId?: string | null
    description?: string
    sortOrder?: number
  }) => apiRequest<{readonly id: string; readonly code: string; readonly name: string}>(`${WS}/categories`, {
    method: 'POST',
    body,
  }),

  updateCategory: (id: string, body: {name?: string; description?: string; sortOrder?: number; status?: 'ACTIVE' | 'DISABLED'}) =>
    apiRequest<{readonly id: string}>(`${WS}/categories/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body,
    }),

  deleteCategory: (id: string) =>
    apiRequest<void>(`${WS}/categories/${encodeURIComponent(id)}`, {method: 'DELETE'}),

  listFolders: (kbId: string, signal?: AbortSignal) =>
    apiRequest<{readonly items: readonly WorkspaceFolder[]; readonly total: number}>(
      `${WS}/knowledge-bases/${encodeURIComponent(kbId)}/folders`, {signal}),

  createFolder: (kbId: string, body: {name: string; parentId?: string | null; accessMode?: AccessMode; sortOrder?: number}) =>
    apiRequest<{readonly id: string; readonly name: string}>(
      `${WS}/knowledge-bases/${encodeURIComponent(kbId)}/folders`, {method: 'POST', body}),

  updateFolder: (kbId: string, folderId: string, body: {name?: string; parentId?: string | null; accessMode?: AccessMode; sortOrder?: number}) =>
    apiRequest<{readonly id: string}>(
      `${WS}/knowledge-bases/${encodeURIComponent(kbId)}/folders/${encodeURIComponent(folderId)}`, {method: 'PUT', body}),

  deleteFolder: (kbId: string, folderId: string) =>
    apiRequest<void>(
      `${WS}/knowledge-bases/${encodeURIComponent(kbId)}/folders/${encodeURIComponent(folderId)}`, {method: 'DELETE'}),

  listDocuments: (
    kbId: string,
    params: {
      folderId?: string | null
      includeSubfolders?: boolean
      categoryId?: string | null
      sourceType?: string
      search?: string
      page?: number
      size?: number
    } = {},
    signal?: AbortSignal,
  ) =>
    apiRequest<{readonly items: readonly WorkspaceDocument[]; readonly page: number; readonly size: number; readonly total: number}>(
      `${WS}/knowledge-bases/${encodeURIComponent(kbId)}/documents${qs(params)}`, {signal}),

  createTextDocument: (kbId: string, body: {
    title: string
    sourceType: 'TEXT' | 'QA_PAIR'
    content?: string
    question?: string
    similarQuestions?: readonly string[]
    answer?: string
    folderId?: string | null
    categoryId?: string | null
    tags?: readonly string[]
    ragEnabled?: boolean
    accessMode?: AccessMode
  }) => apiRequest<{readonly documentId: string; readonly revisionId: string; readonly jobId: string; readonly status: string}>(
    `${WS}/knowledge-bases/${encodeURIComponent(kbId)}/documents/text`, {
      method: 'POST',
      body,
      idempotencyKey: `txt-${crypto.randomUUID()}`,
    }),

  updateTextDocument: (kbId: string, docId: string, body: {
    title?: string
    sourceType?: SourceType
    content?: string
    question?: string
    similarQuestions?: readonly string[]
    answer?: string
    folderId?: string | null
    categoryId?: string | null
    tags?: readonly string[]
    ragEnabled?: boolean
    accessMode?: AccessMode
  }) => apiRequest<{readonly documentId: string; readonly jobId?: string}>(
    `${WS}/knowledge-bases/${encodeURIComponent(kbId)}/documents/${encodeURIComponent(docId)}/text`, {
      method: 'PUT',
      body,
      idempotencyKey: `txtedit-${crypto.randomUUID()}`,
    }),

  uploadFileDocument: (kbId: string, formData: FormData) =>
    apiRequest<{readonly documentId: string; readonly revisionId: string; readonly jobId: string; readonly status: string}>(
      `${WS}/knowledge-bases/${encodeURIComponent(kbId)}/documents/upload`, {
        method: 'POST',
        body: formData,
        idempotencyKey: `upload-${crypto.randomUUID()}`,
      }),

  getDocumentDetail: (kbId: string, docId: string, signal?: AbortSignal) =>
    apiRequest<WorkspaceDocumentDetail>(
      `${WS}/knowledge-bases/${encodeURIComponent(kbId)}/documents/${encodeURIComponent(docId)}/detail`, {signal}),

  listDocumentChunks: (kbId: string, docId: string, page = 1, size = 50, signal?: AbortSignal) =>
    apiRequest<{readonly items: readonly WorkspaceChunk[]; readonly page: number; readonly size: number; readonly total: number}>(
      `${WS}/knowledge-bases/${encodeURIComponent(kbId)}/documents/${encodeURIComponent(docId)}/chunks${qs({page, size})}`, {signal}),

  getAcl: (kbId: string, resourceType: 'KB' | 'FOLDER' | 'DOCUMENT', resourceId: string, signal?: AbortSignal) =>
    apiRequest<WorkspaceAclSnapshot>(
      `${WS}/knowledge-bases/${encodeURIComponent(kbId)}/acl${qs({resourceType, resourceId})}`, {signal}),

  replaceAcl: (kbId: string, body: {
    resourceType: 'KB' | 'FOLDER' | 'DOCUMENT'
    resourceId: string
    accessMode: string
    entries: readonly WorkspaceAclEntry[]
  }) => apiRequest<WorkspaceAclSnapshot>(
    `${WS}/knowledge-bases/${encodeURIComponent(kbId)}/acl`, {method: 'PUT', body}),

  retrieve: (body: {
    kbIds: readonly string[]
    folderId?: string | null
    includeSubfolders?: boolean
    categoryId?: string | null
    query: string
    searchMode: 'HYBRID' | 'VECTOR' | 'KEYWORD'
    topK: number
    minScore?: number
  }) => apiRequest<RetrievalResponse>(`${WS}/retrieve`, {method: 'POST', body}),

  answer: (body: {
    kbIds: readonly string[]
    folderId?: string | null
    includeSubfolders?: boolean
    categoryId?: string | null
    question: string
    searchMode: 'HYBRID' | 'VECTOR' | 'KEYWORD'
    topK: number
    history?: readonly {question: string; answer: string}[]
  }) => apiRequest<WorkspaceAnswerResponse>(`${WS}/answer`, {method: 'POST', body}),

  createManualWikiPage: (kbId: string, body: {title: string; slug?: string; markdown?: string; categoryId?: string | null; tags?: readonly string[]}) =>
    apiRequest<{readonly id: string; readonly kbId: string; readonly slug: string; readonly title: string}>(
      `${WS}/knowledge-bases/${encodeURIComponent(kbId)}/wiki/pages`, {method: 'POST', body}),

  listGlobalJobs: (params: {kbId?: string; status?: string; page?: number; size?: number} = {}, signal?: AbortSignal) =>
    apiRequest<{readonly items: readonly GlobalJobItem[]; readonly page: number; readonly size: number; readonly total: number}>(
      `${WS}/jobs${qs(params)}`, {signal}),
}
