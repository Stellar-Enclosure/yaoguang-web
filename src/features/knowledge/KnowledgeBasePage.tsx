import {PictureOutlined} from '@ant-design/icons'
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query'
import {
  DEFAULT_WORKSPACE_PAGE_SIZE,
  DEFAULT_WORKSPACE_PAGE_SIZE_OPTIONS,
  useEmbeddedWorkbench,
} from '@stellar-enclosure/stellar-enclosure-web-shared'
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Drawer,
  Form,
  Input,
  InputNumber,
  List,
  Modal,
  Popconfirm,
  Radio,
  Select,
  Space,
  Switch,
  Table,
  Tabs,
  Tag,
  Tree,
  Typography,
} from 'antd'
import type {DataNode} from 'antd/es/tree'
import {useMemo, useRef, useState} from 'react'
import {Link, useNavigate, useParams, useSearchParams} from 'react-router-dom'
import {GatewayApiError} from '../../api/client'
import {
  knowledgeApi,
  knowledgeEgressPolicyValues,
  knowledgeMemberRoleValues,
  type KnowledgeMember,
} from '../../api/knowledge'
import {wikiApi} from '../../api/wiki'
import {
  workspaceApi,
  type AccessMode,
  type ChunkStrategy,
  type WorkspaceChunk,
  type WorkspaceDocument,
  type WorkspaceFolder,
} from '../../api/workspace'
import {useCapability} from '../../app/capabilities'
import {AuthAssetImage} from '../../components/AuthAssetImage'
import {EmptyBlock, LoadingBlock, QueryFailure} from '../../components/QueryState'
import {useYaoguangPageI18n} from '../../i18n/tianshuI18n'
import {useWritableFields} from '../../permissions/FieldCatalog'
import {AclModal} from '../workspace/AclModal'
import {KnowledgeAnswerPanel} from './KnowledgeAnswerPanel'
import {KnowledgeJobsPanel} from './KnowledgeJobsPanel'

const isConflict = (error: unknown): boolean =>
  error instanceof GatewayApiError && error.status === 409

interface SettingsForm {
  name: string
  description: string
  egressPolicy: string
  chatModel: string
  visionModel?: string
  chunkStrategy: ChunkStrategy
  chunkSize: number
  chunkOverlap: number
}

interface UploadDocForm {
  title?: string
  folderId?: string | null
  categoryId?: string | null
  tags?: string[]
  ragEnabled: boolean
  accessMode: AccessMode
  chunkStrategy: ChunkStrategy
}

interface TextAuthorForm {
  title: string
  sourceType: 'TEXT' | 'QA_PAIR'
  content?: string
  question?: string
  similarQuestions?: string[]
  answer?: string
  folderId?: string | null
  categoryId?: string | null
  tags?: string[]
  ragEnabled: boolean
  accessMode: AccessMode
  chunkStrategy?: ChunkStrategy
}

const KB_DETAIL_FALLBACK = {
  'zh-CN': {
    accessInherit: '继承权限',
    accessPublicTenant: '全员公开',
    accessRestricted: '机密隔离',
    sourceFile: '上传文件',
    sourceImage: '多模态图片',
    sourceText: '在线文本',
    sourceQaPair: 'Q&A 问答对',
    chunkAuto: 'AUTO（按文档格式智能切分）',
    chunkMarkdownHeading: 'MARKDOWN_HEADING（Markdown 标题层级）',
    chunkRecursive: 'RECURSIVE（中英文语义递归切分）',
    chunkExcelTable: 'EXCEL_TABLE（表头保持表格切分）',
    chunkQaPair: 'QA_PAIR（问答对原子切分）',
    chunkToken: 'TOKEN（固定窗口切分）',
    treeAllFolders: '全部目录知识',
    treeTagRestricted: '密',
    treeTagPublic: '公',
    treeBtnEdit: '改',
    treeBtnAcl: '权',
    folderAclResource: '目录：{name}',
    kbAclResource: '知识库：{name}',
    docAclResource: '文档：{name}',
    uploadSelectFileError: '请选择要上传的文件或图片',
    readOnlyPublicTitle: '官方公共能力向量库（只读模式）',
    readOnlyPublicDesc: '该知识库由 control 官方统一维护并向全平台租户共享开放。您可浏览全部公开文档与分块、或在「检索测试台 / 问答助手」中与本租户私有库联合检索。',
    tagOfficialPublicKb: '官方公共库 (control)',
    tagTenantPrivateKb: '本租户私有库',
    tagMyRole: '我的角色：{role}',
    tagEmbedding: '嵌入：{model} ({dims} 维)',
    tagChat: '对话：{model}',
    tagVision: '视觉：{model}',
    btnKbAcl: '知识库数据权限',
    tabDocuments: '知识目录与内容',
    tabWiki: 'Wiki 主题',
    tabAsk: '知识问答',
    tabJobs: '处理任务',
    tabSettings: '知识库设置',
    folderTreeTitle: '树状分组目录',
    btnAddRootFolder: '+ 根分组',
    btnFolderAcl: '目录权限',
    confirmDeleteFolder: '删除此目录？（内部文档将移至上级目录）',
    btnDeleteFolder: '删除目录',
    searchTitlePlaceholder: '标题或文件名',
    filterCategoryPlaceholder: '知识分类',
    filterSourceTypePlaceholder: '内容来源',
    includeSubfolders: '含子目录',
    btnSearch: '查询',
    btnReset: '重置',
    btnRefresh: '刷新',
    btnUpload: '上传文件 / 图片',
    btnOnlineAuthor: '在线填写知识',
    paginationTotal: '共 {total} 条',
    emptyDocs: '当前目录暂无知识条目',
    colDocTitle: '知识标题 / 文件',
    tagAssetCount: '{count} 图',
    tagRagDisabled: '不参与 RAG',
    colAccessMode: '数据权限',
    colStatusChunks: '状态 / 分块',
    tagChunkCount: '{count} 块',
    colActions: '操作',
    actionView: '查看',
    actionEdit: '编辑',
    actionChunksMultimodal: '分块与多模态',
    actionAcl: '权限',
    confirmDeleteDoc: '确认删除该知识条目及其关联分块与图片资产？',
    actionDelete: '删除',
    btnNewWiki: '新建 Wiki',
    emptyWiki: '暂无 Wiki 页面',
    colWikiTitle: '标题',
    colWikiSlug: '逻辑地址',
    colWikiPubStatus: '发布状态',
    colWikiSourceStatus: '来源状态',
    tagSourceStale: '来源已变化',
    tagSourceValid: '来源有效',
    settingsReadOnlyPublicAlert: '官方公共能力向量库仅允许 control 租户管理员修改配置',
    settingsOwnerOnlyAlert: '只有知识库管理员可修改基础模型、切分策略与成员配置',
    saveFailed: '保存失败',
    versionConflict: '版本已变更，请刷新重试。',
    fieldName: '名称',
    fieldDesc: '说明',
    fieldEgressPolicy: '出域策略',
    fieldChatAlias: '对话模型 alias',
    fieldVisionAlias: '多模态视觉模型 alias（可选）',
    fieldVisionAliasPlaceholder: '留空默认复用对话模型',
    fieldChunkStrategy: '默认文档切分策略',
    fieldChunkSize: '分块大小（字符）',
    fieldChunkOverlap: '重叠度',
    btnSaveSettings: '保存设置',
    legacyMembersCardTitle: '传统成员白名单（推荐同时使用右上角「知识库数据权限」按组织/部门/角色授权）',
    fieldMemberActor: '成员账号',
    fieldMemberRole: '角色',
    btnRemove: '移除',
    btnAddMember: '增加成员',
    btnSaveMembers: '保存成员',
    descKbId: '知识库 ID',
    descScope: '归属范围',
    descScopePublic: 'PLATFORM_PUBLIC（官方公共能力库）',
    descScopePrivate: 'TENANT_PRIVATE（本租户私有库）',
    descOwner: '所有者',
    descEmbeddingSpace: '嵌入空间',
    descEmbeddingSpaceVal: '{model} · {space} ({dims} 维)',
    modalEditFolderTitle: '编辑分组 · {name}',
    modalNewFolderTitle: '新建树状分组目录',
    fieldFolderName: '分组名称',
    fieldFolderNameRequired: '请输入分组名称',
    fieldFolderNamePlaceholder: '例如：核心架构设计 / 研发规范 / 机密预案',
    fieldParentFolder: '上级分组',
    fieldParentFolderPlaceholder: '留空为根分组',
    fieldFolderAccessMode: '目录数据权限模式',
    optFolderInherit: 'INHERIT（继承上级目录/知识库权限）',
    optFolderPublic: 'PUBLIC_TENANT（全租户公开只读）',
    optFolderRestricted: 'RESTRICTED（机密隔离：阻断继承与组织透传，仅授权名单可见）',
    drawerUploadTitle: '上传多模态文档与图片资产',
    btnSubmitUpload: '提交上传并多模态入库',
    uploadAlertTitle: '支持 PDF / DOCX / PPTX / XLSX / CSV / MD / TXT 及 PNG / JPG / WEBP 图片（最高 100 MiB）',
    uploadAlertDesc: '原件将存入对象存储，自动拆解正文、表格、PDF/Office 内嵌插图与扫描图表页，经 Vision/OCR 提取视觉语义后统一构建 bge-m3 向量与分词全文双路索引。',
    uploadFailed: '上传失败',
    fieldDisplayTitle: '展示标题（留空默认取文件名）',
    fieldUploadFolder: '所属树状目录分组',
    placeholderRootFolder: '根目录',
    fieldUploadCategory: '所属业务知识分类',
    placeholderSelectCategory: '选择分类',
    fieldDocChunkStrategy: '文档切分策略',
    fieldTags: '标签',
    placeholderTags: '输入标签按回车',
    fieldDocAccessMode: '文档数据权限模式',
    optDocInherit: '继承所属目录权限',
    optDocPublic: '全租户公开只读',
    optDocRestricted: '机密隔离（仅显式 ACL 可见）',
    fieldRagEnabledUpload: '参与混合检索与多模态问答',
    drawerTextEditTitle: '查看 / 在线编辑知识内容',
    drawerTextReadOnlyTitle: '查看知识内容（只读）',
    drawerTextNewTitle: '在线填写知识（Markdown 图文 / 标准 Q&A）',
    btnSaveText: '保存并构建混合索引',
    fieldAuthorMode: '填写模式',
    modeMarkdown: 'Markdown 图文知识',
    modeQaPair: '标准 Q&A 问答对',
    fieldKnowledgeTitle: '知识标题',
    fieldKnowledgeTitleRequired: '请填写标题',
    fieldKnowledgeTitlePlaceholder: '例如：测试环境发布审批 SOP',
    fieldTextCategory: '所属知识分类',
    fieldTextAccessMode: '数据权限模式',
    optTextInherit: '继承目录权限',
    optTextPublic: '全租户公开',
    optTextRestricted: '机密隔离',
    fieldRagEnabledText: '参与 RAG 检索',
    fieldStandardQuestion: '标准问题',
    fieldStandardQuestionRequired: '请填写标准问题',
    fieldStandardQuestionPlaceholder: '例如：申请测试环境 K8s 权限需要走哪个流程？',
    fieldSimilarQuestions: '相似问法（可选，回车添加多条）',
    fieldSimilarQuestionsPlaceholder: '输入同义问法',
    fieldStandardAnswer: '标准答案',
    fieldStandardAnswerRequired: '请填写标准答案',
    fieldStandardAnswerPlaceholder: '填写清晰、权威的标准解答...',
    btnInsertImage: '插入多模态图片资产（亦可在下方编辑器直接 Ctrl/Cmd+V 粘贴截图）',
    fieldContentLabel: '知识正文（支持 Markdown 与内嵌多模态图片）',
    fieldContentRequired: '请填写知识正文',
    fieldContentPlaceholder: '# 章节标题\n\n在此直接填写企业知识内容或粘贴截图，保存后自动按标题切分并构建图文混合索引...',
    drawerChunksTitle: '分块与多模态切片明细 · {title}',
    emptyChunks: '暂无已生效分块（文档可能仍在多模态解析与向量化队列中）',
    chunkTitle: '分块 #{index}',
    modalityImage: '图片视觉',
    modalityTable: '结构化表格',
    modalityText: '文本段落',
    pageNoTag: '第 {pageNo} 页',
    charCountTag: '{count} 字符',
    dimsTag: '{dims} 维',
    modalManualWikiTitle: '手动新建 Wiki 页面',
    fieldWikiTitle: 'Wiki 标题',
    fieldWikiTitleRequired: '请输入标题',
    fieldWikiSlug: '逻辑地址 slug（可选）',
    fieldWikiMarkdown: '初始正文',
  },
  'en-US': {
    accessInherit: 'Inherit',
    accessPublicTenant: 'Tenant Public',
    accessRestricted: 'Restricted',
    sourceFile: 'Uploaded File',
    sourceImage: 'Multimodal Image',
    sourceText: 'Online Text',
    sourceQaPair: 'Q&A Pair',
    chunkAuto: 'AUTO (Smart Format-Aware)',
    chunkMarkdownHeading: 'MARKDOWN_HEADING (Markdown Headings)',
    chunkRecursive: 'RECURSIVE (Semantic Recursive)',
    chunkExcelTable: 'EXCEL_TABLE (Header-Preserved Table)',
    chunkQaPair: 'QA_PAIR (Atomic Q&A Pairs)',
    chunkToken: 'TOKEN (Fixed Window)',
    treeAllFolders: 'All Folders',
    treeTagRestricted: 'Sec',
    treeTagPublic: 'Pub',
    treeBtnEdit: 'Edit',
    treeBtnAcl: 'ACL',
    folderAclResource: 'Folder: {name}',
    kbAclResource: 'Knowledge Base: {name}',
    docAclResource: 'Document: {name}',
    uploadSelectFileError: 'Please select a file or image to upload',
    readOnlyPublicTitle: 'Official Public Vector KB (Read-Only)',
    readOnlyPublicDesc: 'Maintained centrally by control and shared read-only across all tenants. Browse public documents and chunks, or combine with tenant KBs in Retrieval Lab / Assistant.',
    tagOfficialPublicKb: 'Official Public KB (control)',
    tagTenantPrivateKb: 'Tenant Private KB',
    tagMyRole: 'Role: {role}',
    tagEmbedding: 'Embed: {model} ({dims}d)',
    tagChat: 'Chat: {model}',
    tagVision: 'Vision: {model}',
    btnKbAcl: 'KB Permissions',
    tabDocuments: 'Folders & Documents',
    tabWiki: 'Wiki Pages',
    tabAsk: 'Q&A',
    tabJobs: 'Jobs',
    tabSettings: 'Settings',
    folderTreeTitle: 'Folder Tree',
    btnAddRootFolder: '+ Root Folder',
    btnFolderAcl: 'Folder ACL',
    confirmDeleteFolder: 'Delete this folder? Documents inside will move to the parent folder.',
    btnDeleteFolder: 'Delete Folder',
    searchTitlePlaceholder: 'Title or filename',
    filterCategoryPlaceholder: 'Category',
    filterSourceTypePlaceholder: 'Source type',
    includeSubfolders: 'Subfolders',
    btnSearch: 'Search',
    btnReset: 'Reset',
    btnRefresh: 'Refresh',
    btnUpload: 'Upload File / Image',
    btnOnlineAuthor: 'Write Online',
    paginationTotal: '{total} items',
    emptyDocs: 'No documents in this folder',
    colDocTitle: 'Title / File',
    tagAssetCount: '{count} img',
    tagRagDisabled: 'RAG Off',
    colAccessMode: 'Access',
    colStatusChunks: 'Status / Chunks',
    tagChunkCount: '{count} chunks',
    colActions: 'Actions',
    actionView: 'View',
    actionEdit: 'Edit',
    actionChunksMultimodal: 'Chunks & Visuals',
    actionAcl: 'ACL',
    confirmDeleteDoc: 'Delete this document along with its chunks and image assets?',
    actionDelete: 'Delete',
    btnNewWiki: 'New Wiki',
    emptyWiki: 'No Wiki pages',
    colWikiTitle: 'Title',
    colWikiSlug: 'Slug',
    colWikiPubStatus: 'Status',
    colWikiSourceStatus: 'Source Status',
    tagSourceStale: 'Source Changed',
    tagSourceValid: 'Up to Date',
    settingsReadOnlyPublicAlert: 'Only control tenant administrators can modify an Official Public KB.',
    settingsOwnerOnlyAlert: 'Only KB owners/managers can modify models, chunking strategy, and members.',
    saveFailed: 'Save failed',
    versionConflict: 'Revision changed. Please refresh and retry.',
    fieldName: 'Name',
    fieldDesc: 'Description',
    fieldEgressPolicy: 'Egress Policy',
    fieldChatAlias: 'Chat Model Alias',
    fieldVisionAlias: 'Vision Model Alias (Optional)',
    fieldVisionAliasPlaceholder: 'Leave blank to reuse chat model',
    fieldChunkStrategy: 'Default Chunk Strategy',
    fieldChunkSize: 'Chunk Size (chars)',
    fieldChunkOverlap: 'Overlap',
    btnSaveSettings: 'Save Settings',
    legacyMembersCardTitle: 'Legacy Member Allowlist (recommended to use "KB Permissions" above for org/dept/role ACLs)',
    fieldMemberActor: 'Member Account',
    fieldMemberRole: 'Role',
    btnRemove: 'Remove',
    btnAddMember: 'Add Member',
    btnSaveMembers: 'Save Members',
    descKbId: 'KB ID',
    descScope: 'Scope',
    descScopePublic: 'PLATFORM_PUBLIC (Official Public KB)',
    descScopePrivate: 'TENANT_PRIVATE (Tenant Private KB)',
    descOwner: 'Owner',
    descEmbeddingSpace: 'Embedding Space',
    descEmbeddingSpaceVal: '{model} · {space} ({dims} dims)',
    modalEditFolderTitle: 'Edit Folder · {name}',
    modalNewFolderTitle: 'New Folder',
    fieldFolderName: 'Folder Name',
    fieldFolderNameRequired: 'Please enter a folder name',
    fieldFolderNamePlaceholder: 'e.g. Architecture / Engineering Standards / Runbooks',
    fieldParentFolder: 'Parent Folder',
    fieldParentFolderPlaceholder: 'Leave empty for root folder',
    fieldFolderAccessMode: 'Folder Access Mode',
    optFolderInherit: 'INHERIT (Inherit from parent folder / KB)',
    optFolderPublic: 'PUBLIC_TENANT (Tenant-wide read-only)',
    optFolderRestricted: 'RESTRICTED (Isolated: blocks inheritance; explicit ACL only)',
    drawerUploadTitle: 'Upload Multimodal Document & Image Assets',
    btnSubmitUpload: 'Upload & Index',
    uploadAlertTitle: 'Supports PDF / DOCX / PPTX / XLSX / CSV / MD / TXT and PNG / JPG / WEBP images (up to 100 MiB)',
    uploadAlertDesc: 'Originals are stored in object storage, extracting text, tables, embedded figures, and scanned diagrams via Vision/OCR for hybrid bge-m3 vector and full-text indexing.',
    uploadFailed: 'Upload failed',
    fieldDisplayTitle: 'Display Title (defaults to filename)',
    fieldUploadFolder: 'Folder',
    placeholderRootFolder: 'Root folder',
    fieldUploadCategory: 'Category',
    placeholderSelectCategory: 'Select category',
    fieldDocChunkStrategy: 'Chunk Strategy',
    fieldTags: 'Tags',
    placeholderTags: 'Type tag and press Enter',
    fieldDocAccessMode: 'Document Access Mode',
    optDocInherit: 'Inherit folder permissions',
    optDocPublic: 'Tenant-wide read-only',
    optDocRestricted: 'Restricted (explicit ACL only)',
    fieldRagEnabledUpload: 'Include in Hybrid Search & Multimodal Q&A',
    drawerTextEditTitle: 'View / Edit Knowledge Content',
    drawerTextReadOnlyTitle: 'View Knowledge Content (Read-Only)',
    drawerTextNewTitle: 'Write Knowledge Online (Markdown / Q&A)',
    btnSaveText: 'Save & Index',
    fieldAuthorMode: 'Authoring Mode',
    modeMarkdown: 'Markdown & Images',
    modeQaPair: 'Standard Q&A Pair',
    fieldKnowledgeTitle: 'Title',
    fieldKnowledgeTitleRequired: 'Please enter a title',
    fieldKnowledgeTitlePlaceholder: 'e.g. Test Environment Release SOP',
    fieldTextCategory: 'Category',
    fieldTextAccessMode: 'Access Mode',
    optTextInherit: 'Inherit folder',
    optTextPublic: 'Tenant public',
    optTextRestricted: 'Restricted',
    fieldRagEnabledText: 'Enable RAG Retrieval',
    fieldStandardQuestion: 'Standard Question',
    fieldStandardQuestionRequired: 'Please enter the standard question',
    fieldStandardQuestionPlaceholder: 'e.g. How do I request K8s access in the test cluster?',
    fieldSimilarQuestions: 'Similar Questions (optional, press Enter to add)',
    fieldSimilarQuestionsPlaceholder: 'Enter alternate phrasings',
    fieldStandardAnswer: 'Standard Answer',
    fieldStandardAnswerRequired: 'Please enter the standard answer',
    fieldStandardAnswerPlaceholder: 'Write a clear, authoritative answer...',
    btnInsertImage: 'Insert Image Asset (or paste screenshots with Ctrl/Cmd+V below)',
    fieldContentLabel: 'Content (Markdown with inline multimodal images)',
    fieldContentRequired: 'Please enter content',
    fieldContentPlaceholder: '# Section Title\n\nWrite content or paste screenshots here. Saving automatically chunks and builds hybrid indexes...',
    drawerChunksTitle: 'Chunks & Multimodal Slices · {title}',
    emptyChunks: 'No active chunks yet (document may still be in the parsing & embedding queue)',
    chunkTitle: 'Chunk #{index}',
    modalityImage: 'Visual Image',
    modalityTable: 'Structured Table',
    modalityText: 'Text Passage',
    pageNoTag: 'Page {pageNo}',
    charCountTag: '{count} chars',
    dimsTag: '{dims}d',
    modalManualWikiTitle: 'New Wiki Page',
    fieldWikiTitle: 'Wiki Title',
    fieldWikiTitleRequired: 'Please enter a title',
    fieldWikiSlug: 'Slug (optional)',
    fieldWikiMarkdown: 'Initial Markdown',
  },
} as const

interface FolderTreeNode extends WorkspaceFolder {
  children: FolderTreeNode[]
}

interface FolderTreeLabels {
  readonly allFolders: string
  readonly tagRestricted: string
  readonly tagPublic: string
  readonly btnEdit: string
  readonly btnAcl: string
}

const buildFolderTreeNodes = (
  folders: readonly WorkspaceFolder[],
  readOnlyKb: boolean,
  labels: FolderTreeLabels,
  onAction: (action: 'addChild' | 'edit' | 'acl' | 'delete', folder: WorkspaceFolder) => void,
): DataNode[] => {
  const map = new Map<string, FolderTreeNode>()
  for (const f of folders) {
    map.set(f.id, {...f, children: []})
  }
  const roots: FolderTreeNode[] = []
  for (const node of map.values()) {
    if (node.parentId && map.has(node.parentId)) {
      map.get(node.parentId)!.children.push(node)
    } else {
      roots.push(node)
    }
  }
  const convert = (node: FolderTreeNode): DataNode => ({
    key: node.id,
    title: (
      <Space size={4} style={{width: '100%', justifyContent: 'space-between'}}>
        <Space size={4}>
          <span>{node.name}</span>
          <Tag style={{marginInlineEnd: 0, fontSize: 11}}>{node.documentCount}</Tag>
          {node.accessMode === 'RESTRICTED' && <Tag color="red" style={{marginInlineEnd: 0, fontSize: 10}}>{labels.tagRestricted}</Tag>}
          {node.accessMode === 'PUBLIC_TENANT' && <Tag color="green" style={{marginInlineEnd: 0, fontSize: 10}}>{labels.tagPublic}</Tag>}
        </Space>
        {!readOnlyKb && (
          <Space size={2} onClick={(e) => e.stopPropagation()}>
            {node.effectiveRole !== 'READER' && (
              <Button size="small" type="text" style={{padding: '0 4px'}} onClick={() => onAction('addChild', node)}>+</Button>
            )}
            {node.effectiveRole !== 'READER' && (
              <Button size="small" type="text" style={{padding: '0 4px'}} onClick={() => onAction('edit', node)}>{labels.btnEdit}</Button>
            )}
            {node.effectiveRole === 'MANAGER' && (
              <Button size="small" type="text" style={{padding: '0 4px'}} onClick={() => onAction('acl', node)}>{labels.btnAcl}</Button>
            )}
          </Space>
        )}
      </Space>
    ),
    children: node.children.map(convert),
  })
  return [
    {key: '__ALL__', title: <strong>{labels.allFolders}</strong>},
    ...roots.map(convert),
  ]
}

const KnowledgeBaseInner = ({kbId}: {readonly kbId: string}) => {
  const {t, isEn} = useYaoguangPageI18n('knowledge_base_detail', KB_DETAIL_FALLBACK)
  const {embedded} = useEmbeddedWorkbench()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const queryClient = useQueryClient()
  const settingsFields = useWritableFields('KnowledgeBaseCommandDTO')
  const memberFields = useWritableFields('KnowledgeMembersReplaceCommandDTO', 'KnowledgeMemberWriteDTO')
  const canWrite = useCapability('yaoguang.button.KnowledgeBasePage.canWrite')
  const canAdmin = useCapability('yaoguang.button.KnowledgeBasePage.canAdmin')

  const accessModeTag = useMemo<Readonly<Record<AccessMode, {label: string; color: string}>>>(() => ({
    INHERIT: {label: t('accessInherit'), color: 'default'},
    PUBLIC_TENANT: {label: t('accessPublicTenant'), color: 'green'},
    RESTRICTED: {label: t('accessRestricted'), color: 'red'},
  }), [t])

  const sourceTypeTag = useMemo<Readonly<Record<string, {label: string; color: string}>>>(() => ({
    FILE: {label: t('sourceFile'), color: 'blue'},
    IMAGE: {label: t('sourceImage'), color: 'magenta'},
    TEXT: {label: t('sourceText'), color: 'cyan'},
    QA_PAIR: {label: t('sourceQaPair'), color: 'purple'},
  }), [t])

  const chunkStrategyOptions = useMemo<ReadonlyArray<{value: ChunkStrategy; label: string}>>(() => [
    {value: 'AUTO', label: t('chunkAuto')},
    {value: 'MARKDOWN_HEADING', label: t('chunkMarkdownHeading')},
    {value: 'RECURSIVE', label: t('chunkRecursive')},
    {value: 'EXCEL_TABLE', label: t('chunkExcelTable')},
    {value: 'QA_PAIR', label: t('chunkQaPair')},
    {value: 'TOKEN', label: t('chunkToken')},
  ], [t])

  // Tree & Filters
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null)
  const [includeSubfolders, setIncludeSubfolders] = useState(true)
  const [categoryFilter, setCategoryFilter] = useState<string | undefined>()
  const [sourceTypeFilter, setSourceTypeFilter] = useState<string | undefined>()
  const [draftSearch, setDraftSearch] = useState('')
  const [searchText, setSearchText] = useState('')
  const [docPageNo, setDocPageNo] = useState(1)
  const [docPageSize, setDocPageSize] = useState(DEFAULT_WORKSPACE_PAGE_SIZE)
  const [wikiPageNo, setWikiPageNo] = useState(1)
  const [wikiPageSize, setWikiPageSize] = useState(DEFAULT_WORKSPACE_PAGE_SIZE)

  // Modals & Drawers
  const [folderModal, setFolderModal] = useState<{open: boolean; editing?: WorkspaceFolder; parentId?: string | null}>({open: false})
  const [folderForm] = Form.useForm<{name: string; parentId?: string | null; accessMode: AccessMode; sortOrder: number}>()

  const [uploadOpen, setUploadOpen] = useState(false)
  const [uploadFile, setUploadFile] = useState<File>()
  const [uploadForm] = Form.useForm<UploadDocForm>()

  const [textDrawer, setTextDrawer] = useState<{open: boolean; editingDocId?: string}>({open: false})
  const [textForm] = Form.useForm<TextAuthorForm>()
  const [textSourceType, setTextSourceType] = useState<'TEXT' | 'QA_PAIR'>('TEXT')
  const inlineImgInputRef = useRef<HTMLInputElement | null>(null)

  const [chunksDoc, setChunksDoc] = useState<WorkspaceDocument | null>(null)
  const [aclTarget, setAclTarget] = useState<{resourceType: 'KB' | 'FOLDER' | 'DOCUMENT'; resourceId: string; resourceName: string} | null>(null)
  const [manualWikiOpen, setManualWikiOpen] = useState(false)
  const [manualWikiForm] = Form.useForm<{title: string; slug?: string; markdown?: string; tags?: string[]}>()

  // Load workspace KB (supports both tenant-private KBs and control's cross-tenant PLATFORM_PUBLIC KBs)
  const kb = useQuery({
    queryKey: ['workspace', 'kb-detail', kbId],
    queryFn: ({signal}) => workspaceApi.getKnowledgeBase(kbId, signal),
    enabled: Boolean(kbId),
  })
  const foldersQuery = useQuery({
    queryKey: ['workspace', 'folders', kbId],
    queryFn: ({signal}) => workspaceApi.listFolders(kbId, signal),
    enabled: Boolean(kbId),
  })
  const categoriesQuery = useQuery({
    queryKey: ['workspace', 'categories'],
    queryFn: ({signal}) => workspaceApi.listCategories(signal),
  })
  const docsQuery = useQuery({
    queryKey: ['workspace', 'documents', kbId, {selectedFolderId, includeSubfolders, categoryFilter, sourceTypeFilter, searchText}],
    queryFn: ({signal}) => workspaceApi.listDocuments(kbId, {
      folderId: selectedFolderId,
      includeSubfolders,
      categoryId: categoryFilter,
      sourceType: sourceTypeFilter,
      search: searchText || undefined,
      page: 1,
      size: 200,
    }, signal),
    enabled: Boolean(kbId),
  })
  const chunksQuery = useQuery({
    queryKey: ['workspace', 'chunks', kbId, chunksDoc?.id],
    queryFn: ({signal}) => workspaceApi.listDocumentChunks(kbId, chunksDoc!.id, 1, 100, signal),
    enabled: Boolean(chunksDoc),
  })
  const isOfficialPublic = Boolean(kb.data?.kbScope === 'PLATFORM_PUBLIC' || kb.data?.officialPublic)
  const isReadOnlyPublic = Boolean(isOfficialPublic && kb.data?.readOnly)
  const tab = searchParams.get('tab') ?? 'documents'

  const members = useQuery({
    queryKey: ['knowledge', kbId, 'members'],
    queryFn: ({signal}) => knowledgeApi.members(kbId, signal),
    enabled: tab === 'settings' && !isReadOnlyPublic && canAdmin && kb.data?.myRole === 'OWNER',
  })
  const wikiPages = useQuery({
    queryKey: ['wiki', kbId, 'pages', {includeDraft: canWrite && !isReadOnlyPublic}],
    queryFn: ({signal}) => wikiApi.pages(kbId, {includeDraft: canWrite && !isReadOnlyPublic}, signal),
    enabled: Boolean(kbId) && tab === 'wiki',
  })

  const refreshWorkspace = async () => {
    await Promise.all([
      queryClient.invalidateQueries({queryKey: ['workspace', 'folders', kbId]}),
      queryClient.invalidateQueries({queryKey: ['workspace', 'documents', kbId]}),
      queryClient.invalidateQueries({queryKey: ['workspace', 'kb-detail', kbId]}),
      queryClient.invalidateQueries({queryKey: ['workspace', 'kbs']}),
    ])
  }

  const saveFolder = useMutation({
    mutationFn: (values: {name: string; parentId?: string | null; accessMode: AccessMode; sortOrder: number}) =>
      folderModal.editing
        ? workspaceApi.updateFolder(kbId, folderModal.editing.id, values)
        : workspaceApi.createFolder(kbId, values),
    onSuccess: async () => {
      setFolderModal({open: false})
      folderForm.resetFields()
      await refreshWorkspace()
    },
  })

  const {mutate: mutateDeleteFolder} = useMutation({
    mutationFn: (folderId: string) => workspaceApi.deleteFolder(kbId, folderId),
    onSuccess: async () => {
      setSelectedFolderId(null)
      await refreshWorkspace()
    },
  })

  const uploadMutation = useMutation({
    mutationFn: (values: UploadDocForm) => {
      if (!uploadFile) throw new Error(t('uploadSelectFileError'))
      const form = new FormData()
      form.set('file', uploadFile)
      if (values.title) form.set('title', values.title)
      if (values.folderId) form.set('folderId', values.folderId)
      if (values.categoryId) form.set('categoryId', values.categoryId)
      if (values.tags && values.tags.length > 0) form.set('tags', values.tags.join(','))
      form.set('ragEnabled', String(values.ragEnabled))
      form.set('accessMode', values.accessMode)
      if (values.chunkStrategy) form.set('chunkStrategy', values.chunkStrategy)
      return workspaceApi.uploadFileDocument(kbId, form)
    },
    onSuccess: async () => {
      setUploadOpen(false)
      setUploadFile(undefined)
      uploadForm.resetFields()
      await refreshWorkspace()
    },
  })

  const uploadInlineImgMutation = useMutation({
    mutationFn: (file: File) => workspaceApi.uploadInlineAsset(kbId, file),
    onSuccess: (uploaded) => {
      const prev = textForm.getFieldValue('content') ?? ''
      const sep = prev && !prev.endsWith('\n') ? '\n\n' : ''
      textForm.setFieldValue('content', `${prev}${sep}${uploaded.markdown}\n`)
    },
  })

  const saveTextMutation = useMutation({
    mutationFn: (values: TextAuthorForm) =>
      textDrawer.editingDocId
        ? workspaceApi.updateTextDocument(kbId, textDrawer.editingDocId, values)
        : workspaceApi.createTextDocument(kbId, values),
    onSuccess: async () => {
      setTextDrawer({open: false})
      textForm.resetFields()
      await refreshWorkspace()
    },
  })

  const removeDoc = useMutation({
    mutationFn: (doc: WorkspaceDocument) => workspaceApi.deleteDocument(kbId, doc.id),
    onSuccess: refreshWorkspace,
  })

  const saveSettings = useMutation({
    mutationFn: (values: SettingsForm) => workspaceApi.updateKnowledgeBase(kbId, values),
    onSuccess: async () => {
      await queryClient.invalidateQueries({queryKey: ['workspace', 'kb-detail', kbId]})
      await queryClient.invalidateQueries({queryKey: ['workspace', 'kbs']})
    },
  })

  const saveMembers = useMutation({
    mutationFn: (values: {members: KnowledgeMember[]}) => knowledgeApi.replaceMembers(kbId, {
      members: values.members,
      expectedRevision: members.data!.revision,
    }),
    onSuccess: () => queryClient.invalidateQueries({queryKey: ['knowledge', kbId, 'members']}),
  })

  const createManualWiki = useMutation({
    mutationFn: (values: {title: string; slug?: string; markdown?: string; tags?: string[]}) =>
      workspaceApi.createManualWikiPage(kbId, values),
    onSuccess: async (created) => {
      setManualWikiOpen(false)
      manualWikiForm.resetFields()
      await queryClient.invalidateQueries({queryKey: ['wiki', kbId]})
      navigate(`/knowledge/${kbId}/wiki/${created.id}`)
    },
  })

  const folders = useMemo(() => foldersQuery.data?.items ?? [], [foldersQuery.data])
  const docsDataSource = useMemo(() => [...(docsQuery.data?.items ?? [])], [docsQuery.data])
  const chunksDataSource = useMemo(() => [...(chunksQuery.data?.items ?? [])], [chunksQuery.data])
  const categories = categoriesQuery.data?.items ?? []

  const openEditText = async (doc: WorkspaceDocument) => {
    setTextDrawer({open: true, editingDocId: doc.id})
    const detail = await workspaceApi.getDocumentDetail(kbId, doc.id)
    const nextSourceType = detail.sourceType === 'QA_PAIR' ? 'QA_PAIR' : 'TEXT'
    setTextSourceType(nextSourceType)
    textForm.setFieldsValue({
      title: detail.title,
      sourceType: nextSourceType,
      content: detail.content,
      question: detail.title,
      answer: detail.content,
      folderId: detail.folderId,
      categoryId: detail.categoryId,
      tags: [...detail.tags],
      ragEnabled: detail.ragEnabled,
      accessMode: detail.accessMode,
      chunkStrategy: (detail.chunkStrategy as ChunkStrategy | undefined) ?? 'AUTO',
    })
  }

  const selectedTreeKeys = useMemo(() => [selectedFolderId ?? '__ALL__'], [selectedFolderId])

  const folderTreeLabels = useMemo<FolderTreeLabels>(() => ({
    allFolders: t('treeAllFolders'),
    tagRestricted: t('treeTagRestricted'),
    tagPublic: t('treeTagPublic'),
    btnEdit: t('treeBtnEdit'),
    btnAcl: t('treeBtnAcl'),
  }), [t])

  const treeNodes = useMemo(() => buildFolderTreeNodes(folders, isReadOnlyPublic, folderTreeLabels, (action, folder) => {
    if (action === 'addChild') {
      folderForm.setFieldsValue({name: '', parentId: folder.id, accessMode: 'INHERIT', sortOrder: 10})
      setFolderModal({open: true, parentId: folder.id})
    } else if (action === 'edit') {
      folderForm.setFieldsValue({name: folder.name, parentId: folder.parentId, accessMode: folder.accessMode, sortOrder: folder.sortOrder})
      setFolderModal({open: true, editing: folder})
    } else if (action === 'acl') {
      setAclTarget({resourceType: 'FOLDER', resourceId: folder.id, resourceName: t('folderAclResource', {name: folder.name})})
    } else if (action === 'delete') {
      mutateDeleteFolder(folder.id)
    }
  }), [folders, isReadOnlyPublic, folderTreeLabels, folderForm, mutateDeleteFolder, t])

  if (kb.isLoading) return <LoadingBlock />
  if (kb.isError) return <QueryFailure error={kb.error} retry={() => void kb.refetch()} />
  if (!kb.data) return <LoadingBlock />

  const membership = kb.data.myRole
  const isEditor = !isReadOnlyPublic && canWrite && (membership === 'EDITOR' || membership === 'OWNER' || kb.data.effectiveRole === 'EDITOR' || kb.data.effectiveRole === 'MANAGER')
  const isOwner = !isReadOnlyPublic && canAdmin && (membership === 'OWNER' || kb.data.effectiveRole === 'MANAGER')
  const selectedFolderObj = folders.find((f) => f.id === selectedFolderId) ?? null

  return (
    <div style={{width: '100%', minWidth: 0}}>
      {isReadOnlyPublic && (
        <Alert
          type="info"
          showIcon
          style={{marginBottom: 12}}
          title={t('readOnlyPublicTitle')}
          description={t('readOnlyPublicDesc')}
        />
      )}
      <Card
        title={embedded ? undefined : kb.data.name}
        extra={(
          <Space wrap>
            {isOfficialPublic ? (
              <Tag color="geekblue">{t('tagOfficialPublicKb')}</Tag>
            ) : (
              <Tag>{t('tagTenantPrivateKb')}</Tag>
            )}
            <Tag>{t('tagMyRole', {role: kb.data.myRole})}</Tag>
            <Tag color="blue">{t('tagEmbedding', {model: kb.data.embeddingModel, dims: kb.data.dimensions ?? '—'})}</Tag>
            <Tag color="purple">{t('tagChat', {model: kb.data.chatModel})}</Tag>
            {kb.data.visionModel && <Tag color="magenta">{t('tagVision', {model: kb.data.visionModel})}</Tag>}
            {!isReadOnlyPublic && (
              <Button size="small" onClick={() => setAclTarget({resourceType: 'KB', resourceId: kbId, resourceName: t('kbAclResource', {name: kb.data.name})})}>
                {t('btnKbAcl')}
              </Button>
            )}
          </Space>
        )}
      >
        <Tabs
          activeKey={tab}
          onChange={(next) => setSearchParams({tab: next})}
          items={[
            {
              key: 'documents',
              label: t('tabDocuments'),
              children: (
                <div style={{display: 'grid', gap: 16, gridTemplateColumns: '260px minmax(0, 1fr)'}}>
                  <Card
                    size="small"
                    title={t('folderTreeTitle')}
                    extra={isEditor && (
                      <Button
                        size="small"
                        type="link"
                        onClick={() => {
                          folderForm.setFieldsValue({name: '', parentId: null, accessMode: 'INHERIT', sortOrder: 10})
                          setFolderModal({open: true, parentId: null})
                        }}
                      >
                        {t('btnAddRootFolder')}
                      </Button>
                    )}
                  >
                    <Tree
                      blockNode
                      motion={false}
                      defaultExpandAll
                      selectedKeys={selectedTreeKeys}
                      treeData={treeNodes}
                      onSelect={(keys) => {
                        const key = keys[0] ? String(keys[0]) : '__ALL__'
                        setSelectedFolderId(key === '__ALL__' ? null : key)
                      }}
                    />
                    {!isReadOnlyPublic && selectedFolderObj && selectedFolderObj.effectiveRole === 'MANAGER' && (
                      <Space style={{marginTop: 12}} wrap>
                        <Button size="small" onClick={() => setAclTarget({resourceType: 'FOLDER', resourceId: selectedFolderObj.id, resourceName: t('folderAclResource', {name: selectedFolderObj.name})})}>
                          {t('btnFolderAcl')}
                        </Button>
                        <Popconfirm title={t('confirmDeleteFolder')} onConfirm={() => mutateDeleteFolder(selectedFolderObj.id)}>
                          <Button size="small" danger>{t('btnDeleteFolder')}</Button>
                        </Popconfirm>
                      </Space>
                    )}
                  </Card>

                  <Space orientation="vertical" size="middle" style={{width: '100%', minWidth: 0}}>
                    <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8}}>
                      <Space wrap>
                        <span style={{display: 'inline-flex', alignItems: 'center', gap: 4}}>
                          <label htmlFor="kb-doc-search-title" style={{whiteSpace: 'nowrap', fontSize: 12.5, fontWeight: 500, color: '#334155'}}>
                            {t('searchTitlePlaceholder')}{isEn ? ':' : '：'}
                          </label>
                          <Input
                            id="kb-doc-search-title"
                            allowClear
                            placeholder={isEn ? 'Enter' : '请输入'}
                            aria-label={t('searchTitlePlaceholder')}
                            style={{width: 180}}
                            value={draftSearch}
                            onChange={(e) => {
                              setDraftSearch(e.target.value)
                              if (!e.target.value) {
                                setSearchText('')
                                setDocPageNo(1)
                              }
                            }}
                            onPressEnter={() => { setSearchText(draftSearch.trim()); setDocPageNo(1) }}
                          />
                        </span>
                        <span style={{display: 'inline-flex', alignItems: 'center', gap: 4}}>
                          <label htmlFor="kb-doc-filter-category" style={{whiteSpace: 'nowrap', fontSize: 12.5, fontWeight: 500, color: '#334155'}}>
                            {t('filterCategoryPlaceholder')}{isEn ? ':' : '：'}
                          </label>
                          <Select
                            id="kb-doc-filter-category"
                            allowClear
                            style={{width: 140}}
                            placeholder={isEn ? 'Select' : '请选择'}
                            aria-label={t('filterCategoryPlaceholder')}
                            value={categoryFilter}
                            onChange={(v) => { setCategoryFilter(v); setDocPageNo(1) }}
                            options={categories.map((c) => ({value: c.id, label: c.name}))}
                          />
                        </span>
                        <span style={{display: 'inline-flex', alignItems: 'center', gap: 4}}>
                          <label htmlFor="kb-doc-filter-source" style={{whiteSpace: 'nowrap', fontSize: 12.5, fontWeight: 500, color: '#334155'}}>
                            {t('filterSourceTypePlaceholder')}{isEn ? ':' : '：'}
                          </label>
                          <Select
                            id="kb-doc-filter-source"
                            allowClear
                            style={{width: 130}}
                            placeholder={isEn ? 'Select' : '请选择'}
                            aria-label={t('filterSourceTypePlaceholder')}
                            value={sourceTypeFilter}
                            onChange={(v) => { setSourceTypeFilter(v); setDocPageNo(1) }}
                            options={[
                              {value: 'FILE', label: t('sourceFile')},
                              {value: 'IMAGE', label: t('sourceImage')},
                              {value: 'TEXT', label: t('sourceText')},
                              {value: 'QA_PAIR', label: t('sourceQaPair')},
                            ]}
                          />
                        </span>
                        {selectedFolderId && (
                          <Space size={4}>
                            <Typography.Text type="secondary">{t('includeSubfolders')}</Typography.Text>
                            <Switch size="small" checked={includeSubfolders} onChange={(v) => { setIncludeSubfolders(v); setDocPageNo(1) }} />
                          </Space>
                        )}
                        <Button type="primary" onClick={() => { setSearchText(draftSearch.trim()); setDocPageNo(1) }}>
                          {t('btnSearch')}
                        </Button>
                        <Button
                          onClick={() => {
                            setDraftSearch('')
                            setSearchText('')
                            setCategoryFilter(undefined)
                            setSourceTypeFilter(undefined)
                            setDocPageNo(1)
                          }}
                        >
                          {t('btnReset')}
                        </Button>
                      </Space>
                      <Space wrap>
                        <Button onClick={() => void refreshWorkspace()}>{t('btnRefresh')}</Button>
                        {isEditor && (
                          <>
                            <Button
                              onClick={() => {
                                uploadForm.setFieldsValue({
                                  title: '',
                                  folderId: selectedFolderId,
                                  categoryId: categoryFilter ?? null,
                                  tags: [],
                                  ragEnabled: true,
                                  accessMode: 'INHERIT',
                                  chunkStrategy: kb.data.chunkStrategy ?? 'AUTO',
                                })
                                setUploadOpen(true)
                              }}
                            >
                              {t('btnUpload')}
                            </Button>
                            <Button
                              type="primary"
                              onClick={() => {
                                setTextSourceType('TEXT')
                                textForm.setFieldsValue({
                                  title: '',
                                  sourceType: 'TEXT',
                                  content: '',
                                  question: '',
                                  similarQuestions: [],
                                  answer: '',
                                  folderId: selectedFolderId,
                                  categoryId: categoryFilter ?? null,
                                  tags: [],
                                  ragEnabled: true,
                                  accessMode: 'INHERIT',
                                  chunkStrategy: 'AUTO',
                                })
                                setTextDrawer({open: true})
                              }}
                            >
                              {t('btnOnlineAuthor')}
                            </Button>
                          </>
                        )}
                      </Space>
                    </div>

                    <Table<WorkspaceDocument>
                      rowKey="id"
                      size="middle"
                      loading={docsQuery.isLoading}
                      dataSource={docsDataSource}
                      pagination={{
                        current: docPageNo,
                        pageSize: docPageSize,
                        showSizeChanger: true,
                        pageSizeOptions: [...DEFAULT_WORKSPACE_PAGE_SIZE_OPTIONS],
                        showTotal: (total) => t('paginationTotal', {total}),
                        onChange: (p, s) => {
                          if (s !== docPageSize) {
                            setDocPageSize(s)
                            setDocPageNo(1)
                          } else {
                            setDocPageNo(p)
                          }
                        },
                      }}
                      locale={{emptyText: <EmptyBlock description={t('emptyDocs')} />}}
                      columns={[
                        {
                          title: t('colDocTitle'),
                          dataIndex: 'title',
                          render: (_, r) => (
                            <Space orientation="vertical" size={2}>
                              <Typography.Link strong onClick={() => void openEditText(r)}>{r.title || r.fileName}</Typography.Link>
                              <Space size={4} wrap>
                                <Tag color={sourceTypeTag[r.sourceType]?.color}>{sourceTypeTag[r.sourceType]?.label ?? r.sourceType}</Tag>
                                <Tag>{r.folderName}</Tag>
                                {r.categoryName && <Tag color="purple">{r.categoryName}</Tag>}
                                {(r.assetCount ?? 0) > 0 && <Tag color="magenta">{t('tagAssetCount', {count: r.assetCount ?? 0})}</Tag>}
                                {!r.ragEnabled && <Tag color="orange">{t('tagRagDisabled')}</Tag>}
                              </Space>
                            </Space>
                          ),
                        },
                        {
                          title: t('colAccessMode'),
                          dataIndex: 'accessMode',
                          width: 110,
                          render: (v: AccessMode) => (
                            <Tag color={accessModeTag[v]?.color}>{accessModeTag[v]?.label ?? v}</Tag>
                          ),
                        },
                        {
                          title: t('colStatusChunks'),
                          width: 155,
                          render: (_, r) => (
                            <Space size={4} wrap>
                              <Tag color={r.status === 'READY' ? 'green' : r.status === 'FAILED' ? 'red' : 'processing'}>
                                {r.status === 'PROCESSING' && r.jobStage ? `${r.status}(${r.jobStage})` : r.status}
                              </Tag>
                              <Tag color="cyan">{t('tagChunkCount', {count: r.chunkCount})}</Tag>
                            </Space>
                          ),
                        },
                        {
                          title: t('colActions'),
                          width: 260,
                          render: (_, r) => (
                            <Space size={4} wrap>
                              <Button size="small" type="link" onClick={() => void openEditText(r)}>
                                {isReadOnlyPublic || r.effectiveRole === 'READER' ? t('actionView') : t('actionEdit')}
                              </Button>
                              <Button size="small" type="link" onClick={() => setChunksDoc(r)}>{t('actionChunksMultimodal')}</Button>
                              {!isReadOnlyPublic && r.effectiveRole === 'MANAGER' && (
                                <Button size="small" type="link" onClick={() => setAclTarget({resourceType: 'DOCUMENT', resourceId: r.id, resourceName: t('docAclResource', {name: r.title})})}>
                                  {t('actionAcl')}
                                </Button>
                              )}
                              {!isReadOnlyPublic && r.effectiveRole !== 'READER' && (
                                <Popconfirm title={t('confirmDeleteDoc')} onConfirm={() => removeDoc.mutate(r)}>
                                  <Button size="small" type="link" danger>{t('actionDelete')}</Button>
                                </Popconfirm>
                              )}
                            </Space>
                          ),
                        },
                      ]}
                    />
                  </Space>
                </div>
              ),
            },
            {
              key: 'wiki',
              label: t('tabWiki'),
              children: (
                <Space orientation="vertical" size="middle" style={{width: '100%'}}>
                  <div style={{display: 'flex', justifyContent: 'flex-end', gap: 8}}>
                    <Button onClick={() => void wikiPages.refetch()}>{t('btnRefresh')}</Button>
                    {isEditor && (
                      <Button type="primary" onClick={() => setManualWikiOpen(true)}>
                        {t('btnNewWiki')}
                      </Button>
                    )}
                  </div>
                  <Table
                    rowKey="id"
                    size="middle"
                    dataSource={wikiPages.data?.items ?? []}
                    pagination={{
                      current: wikiPageNo,
                      pageSize: wikiPageSize,
                      showSizeChanger: true,
                      pageSizeOptions: [...DEFAULT_WORKSPACE_PAGE_SIZE_OPTIONS],
                      showTotal: (total) => t('paginationTotal', {total}),
                      onChange: (p, s) => {
                        if (s !== wikiPageSize) {
                          setWikiPageSize(s)
                          setWikiPageNo(1)
                        } else {
                          setWikiPageNo(p)
                        }
                      },
                    }}
                    locale={{emptyText: <EmptyBlock description={t('emptyWiki')} />}}
                    columns={[
                      {
                        title: t('colWikiTitle'),
                        dataIndex: 'title',
                        render: (_, record) => <Link to={`/knowledge/${kbId}/wiki/${record.id}`}>{record.title}</Link>,
                      },
                      {title: t('colWikiSlug'), dataIndex: 'slug'},
                      {title: t('colWikiPubStatus'), dataIndex: 'publicationStatus', render: (v: string | null) => v ?? '—'},
                      {
                        title: t('colWikiSourceStatus'),
                        dataIndex: 'stale',
                        render: (value: boolean) => (value ? <Tag color="orange">{t('tagSourceStale')}</Tag> : <Tag color="blue">{t('tagSourceValid')}</Tag>),
                      },
                    ]}
                  />
                </Space>
              ),
            },
            {key: 'ask', label: t('tabAsk'), children: <KnowledgeAnswerPanel kbId={kbId} />},
            ...(!isReadOnlyPublic ? [{key: 'jobs', label: t('tabJobs'), children: <KnowledgeJobsPanel kbId={kbId} />}] : []),
            {
              key: 'settings',
              label: t('tabSettings'),
              children: (
                <Space orientation="vertical" size="middle" style={{width: '100%'}}>
                  {!isOwner && (
                    <Alert
                      type="info"
                      showIcon
                      title={isReadOnlyPublic ? t('settingsReadOnlyPublicAlert') : t('settingsOwnerOnlyAlert')}
                    />
                  )}
                  {(saveSettings.error || saveMembers.error) && (
                    <Alert
                      type="error"
                      showIcon
                      title={(saveSettings.error ?? saveMembers.error)?.message ?? t('saveFailed')}
                      description={isConflict(saveSettings.error ?? saveMembers.error) ? t('versionConflict') : undefined}
                    />
                  )}
                  <Form<SettingsForm>
                    layout="vertical"
                    disabled={!isOwner || !settingsFields}
                    initialValues={{
                      name: kb.data.name,
                      description: kb.data.description,
                      egressPolicy: kb.data.egressPolicy,
                      chatModel: kb.data.chatModel,
                      visionModel: kb.data.visionModel ?? '',
                      chunkStrategy: kb.data.chunkStrategy ?? 'AUTO',
                      chunkSize: kb.data.chunkSize ?? 800,
                      chunkOverlap: kb.data.chunkOverlap ?? 120,
                    }}
                    onFinish={(values) => saveSettings.mutate(values)}
                    key={`settings-${kb.data.revision}`}
                  >
                    <Form.Item name="name" label={t('fieldName')} rules={[{required: true}, {max: 128}]}>
                      <Input />
                    </Form.Item>
                    <Form.Item name="description" label={t('fieldDesc')}>
                      <Input.TextArea rows={2} maxLength={2000} />
                    </Form.Item>
                    <Space wrap style={{width: '100%'}}>
                      <Form.Item name="egressPolicy" label={t('fieldEgressPolicy')} style={{minWidth: 200}}>
                        <Select options={knowledgeEgressPolicyValues.map((value) => ({value, label: value}))} />
                      </Form.Item>
                      <Form.Item name="chatModel" label={t('fieldChatAlias')} style={{minWidth: 220}}>
                        <Input />
                      </Form.Item>
                      <Form.Item name="visionModel" label={t('fieldVisionAlias')} style={{minWidth: 240}}>
                        <Input placeholder={t('fieldVisionAliasPlaceholder')} />
                      </Form.Item>
                    </Space>
                    <Space wrap style={{width: '100%'}}>
                      <Form.Item name="chunkStrategy" label={t('fieldChunkStrategy')} style={{minWidth: 260}}>
                        <Select options={[...chunkStrategyOptions]} />
                      </Form.Item>
                      <Form.Item name="chunkSize" label={t('fieldChunkSize')}>
                        <InputNumber min={128} max={4000} step={64} />
                      </Form.Item>
                      <Form.Item name="chunkOverlap" label={t('fieldChunkOverlap')}>
                        <InputNumber min={0} max={1000} step={20} />
                      </Form.Item>
                    </Space>
                    <Button type="primary" htmlType="submit" loading={saveSettings.isPending}>{t('btnSaveSettings')}</Button>
                  </Form>
                  {isOwner && members.data && (
                    <Card title={t('legacyMembersCardTitle')} size="small">
                      <Form<{members: KnowledgeMember[]}>
                        layout="vertical"
                        initialValues={{members: members.data?.members ?? []}}
                        key={`members-${kbId}-${members.data?.members.length ?? 0}`}
                        onFinish={(values) => saveMembers.mutate(values)}
                      >
                        <Form.List name="members">
                          {(fields, {add, remove: drop}) => (
                            <Space orientation="vertical" style={{width: '100%'}}>
                              {fields.map((field) => (
                                <Space key={field.key} align="baseline" wrap>
                                  <Form.Item name={[field.name, 'actorId']} label={t('fieldMemberActor')} rules={[{required: true}]}>
                                    <Input />
                                  </Form.Item>
                                  <Form.Item name={[field.name, 'role']} label={t('fieldMemberRole')} rules={[{required: true}]}>
                                    <Select style={{minWidth: 130}} options={knowledgeMemberRoleValues.map((v) => ({value: v, label: v}))} />
                                  </Form.Item>
                                  <Button size="small" onClick={() => drop(field.name)}>{t('btnRemove')}</Button>
                                </Space>
                              ))}
                              <Space>
                                <Button size="small" onClick={() => add({actorId: '', role: 'READER'})}>{t('btnAddMember')}</Button>
                                <Button type="primary" htmlType="submit" disabled={!memberFields} loading={saveMembers.isPending}>{t('btnSaveMembers')}</Button>
                              </Space>
                            </Space>
                          )}
                        </Form.List>
                      </Form>
                    </Card>
                  )}
                  <Descriptions
                    size="small"
                    column={2}
                    items={[
                      {key: 'id', label: t('descKbId'), children: kb.data.id},
                      {key: 'scope', label: t('descScope'), children: isOfficialPublic ? t('descScopePublic') : t('descScopePrivate')},
                      {key: 'owner', label: t('descOwner'), children: kb.data.ownerActorId},
                      {
                        key: 'space',
                        label: t('descEmbeddingSpace'),
                        children: t('descEmbeddingSpaceVal', {
                          model: kb.data.embeddingModel,
                          space: kb.data.embeddingSpaceId ?? '—',
                          dims: kb.data.dimensions ?? '—',
                        }),
                      },
                    ]}
                  />
                </Space>
              ),
            },
          ]}
        />
      </Card>

      {/* Create / Edit Folder Modal */}
      <Modal
        open={folderModal.open}
        title={folderModal.editing ? t('modalEditFolderTitle', {name: folderModal.editing.name}) : t('modalNewFolderTitle')}
        onCancel={() => setFolderModal({open: false})}
        onOk={() => folderForm.submit()}
        confirmLoading={saveFolder.isPending}
        destroyOnHidden
      >
        {saveFolder.isError && <Alert type="error" showIcon style={{marginBottom: 12}} title={saveFolder.error instanceof Error ? saveFolder.error.message : t('saveFailed')} />}
        <Form form={folderForm} layout="vertical" onFinish={(v) => saveFolder.mutate(v)}>
          <Form.Item name="name" label={t('fieldFolderName')} rules={[{required: true, message: t('fieldFolderNameRequired')}]}>
            <Input placeholder={t('fieldFolderNamePlaceholder')} maxLength={128} />
          </Form.Item>
          <Form.Item name="parentId" label={t('fieldParentFolder')}>
            <Select
              allowClear
              placeholder={t('fieldParentFolderPlaceholder')}
              options={folders.filter((f) => f.id !== folderModal.editing?.id).map((f) => ({value: f.id, label: f.name}))}
            />
          </Form.Item>
          <Form.Item name="accessMode" label={t('fieldFolderAccessMode')} rules={[{required: true}]}>
            <Select
              options={[
                {value: 'INHERIT', label: t('optFolderInherit')},
                {value: 'PUBLIC_TENANT', label: t('optFolderPublic')},
                {value: 'RESTRICTED', label: t('optFolderRestricted')},
              ]}
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* Upload File / Image Drawer */}
      <Drawer
        open={uploadOpen}
        title={t('drawerUploadTitle')}
        size="large"
        onClose={() => setUploadOpen(false)}
        extra={(
          <Button type="primary" disabled={!uploadFile || uploadMutation.isPending} loading={uploadMutation.isPending} onClick={() => uploadForm.submit()}>
            {t('btnSubmitUpload')}
          </Button>
        )}
      >
        <Space orientation="vertical" size="middle" style={{width: '100%'}}>
          <Alert
            type="info"
            showIcon
            title={t('uploadAlertTitle')}
            description={t('uploadAlertDesc')}
          />
          {uploadMutation.isError && <Alert type="error" showIcon title={uploadMutation.error instanceof Error ? uploadMutation.error.message : t('uploadFailed')} />}
          <Input
            type="file"
            accept=".md,.markdown,.txt,.csv,.pdf,.docx,.pptx,.xlsx,.png,.jpg,.jpeg,.webp"
            onChange={(e) => setUploadFile(e.target.files?.[0])}
          />
          <Form<UploadDocForm> form={uploadForm} layout="vertical" onFinish={(v) => uploadMutation.mutate(v)}>
            <Form.Item name="title" label={t('fieldDisplayTitle')}>
              <Input maxLength={255} />
            </Form.Item>
            <Form.Item name="folderId" label={t('fieldUploadFolder')}>
              <Select allowClear placeholder={t('placeholderRootFolder')} options={folders.map((f) => ({value: f.id, label: f.name}))} />
            </Form.Item>
            <Form.Item name="categoryId" label={t('fieldUploadCategory')}>
              <Select allowClear placeholder={t('placeholderSelectCategory')} options={categories.map((c) => ({value: c.id, label: c.name}))} />
            </Form.Item>
            <Form.Item name="chunkStrategy" label={t('fieldDocChunkStrategy')}>
              <Select options={[...chunkStrategyOptions]} />
            </Form.Item>
            <Form.Item name="tags" label={t('fieldTags')}>
              <Select mode="tags" placeholder={t('placeholderTags')} />
            </Form.Item>
            <Form.Item name="accessMode" label={t('fieldDocAccessMode')}>
              <Select
                options={[
                  {value: 'INHERIT', label: t('optDocInherit')},
                  {value: 'PUBLIC_TENANT', label: t('optDocPublic')},
                  {value: 'RESTRICTED', label: t('optDocRestricted')},
                ]}
              />
            </Form.Item>
            <Form.Item name="ragEnabled" label={t('fieldRagEnabledUpload')} valuePropName="checked">
              <Switch />
            </Form.Item>
          </Form>
        </Space>
      </Drawer>

      {/* Online Text / Q&A Authoring Drawer */}
      <Drawer
        open={textDrawer.open}
        title={textDrawer.editingDocId ? (isEditor ? t('drawerTextEditTitle') : t('drawerTextReadOnlyTitle')) : t('drawerTextNewTitle')}
        size="large"
        onClose={() => setTextDrawer({open: false})}
        extra={isEditor && (
          <Button type="primary" loading={saveTextMutation.isPending} onClick={() => textForm.submit()}>
            {t('btnSaveText')}
          </Button>
        )}
      >
        <Space orientation="vertical" size="middle" style={{width: '100%'}}>
          {saveTextMutation.isError && <Alert type="error" showIcon title={saveTextMutation.error instanceof Error ? saveTextMutation.error.message : t('saveFailed')} />}
          <Form<TextAuthorForm> form={textForm} disabled={!isEditor} layout="vertical" onFinish={(v) => saveTextMutation.mutate(v)}>
            <Form.Item name="sourceType" label={t('fieldAuthorMode')}>
              <Radio.Group
                optionType="button"
                buttonStyle="solid"
                onChange={(e) => setTextSourceType(e.target.value === 'QA_PAIR' ? 'QA_PAIR' : 'TEXT')}
              >
                <Radio.Button value="TEXT">{t('modeMarkdown')}</Radio.Button>
                <Radio.Button value="QA_PAIR">{t('modeQaPair')}</Radio.Button>
              </Radio.Group>
            </Form.Item>
            <Form.Item name="title" label={t('fieldKnowledgeTitle')} rules={[{required: true, message: t('fieldKnowledgeTitleRequired')}]}>
              <Input placeholder={t('fieldKnowledgeTitlePlaceholder')} maxLength={255} />
            </Form.Item>
            <Space wrap style={{width: '100%'}}>
              <Form.Item name="folderId" label={t('fieldUploadFolder')} style={{minWidth: 190}}>
                <Select allowClear placeholder={t('placeholderRootFolder')} options={folders.map((f) => ({value: f.id, label: f.name}))} />
              </Form.Item>
              <Form.Item name="categoryId" label={t('fieldTextCategory')} style={{minWidth: 170}}>
                <Select allowClear placeholder={t('placeholderSelectCategory')} options={categories.map((c) => ({value: c.id, label: c.name}))} />
              </Form.Item>
              <Form.Item name="accessMode" label={t('fieldTextAccessMode')} style={{minWidth: 150}}>
                <Select
                  options={[
                    {value: 'INHERIT', label: t('optTextInherit')},
                    {value: 'PUBLIC_TENANT', label: t('optTextPublic')},
                    {value: 'RESTRICTED', label: t('optTextRestricted')},
                  ]}
                />
              </Form.Item>
            </Space>
            <Space wrap>
              <Form.Item name="tags" label={t('fieldTags')} style={{minWidth: 300}}>
                <Select mode="tags" placeholder={t('placeholderTags')} />
              </Form.Item>
              <Form.Item name="ragEnabled" label={t('fieldRagEnabledText')} valuePropName="checked">
                <Switch />
              </Form.Item>
            </Space>
            {textSourceType === 'QA_PAIR' ? (
              <>
                <Form.Item name="question" label={t('fieldStandardQuestion')} rules={[{required: true, message: t('fieldStandardQuestionRequired')}]}>
                  <Input placeholder={t('fieldStandardQuestionPlaceholder')} />
                </Form.Item>
                <Form.Item name="similarQuestions" label={t('fieldSimilarQuestions')}>
                  <Select mode="tags" placeholder={t('fieldSimilarQuestionsPlaceholder')} />
                </Form.Item>
                <Form.Item name="answer" label={t('fieldStandardAnswer')} rules={[{required: true, message: t('fieldStandardAnswerRequired')}]}>
                  <Input.TextArea rows={10} placeholder={t('fieldStandardAnswerPlaceholder')} />
                </Form.Item>
              </>
            ) : (
              <>
                {isEditor && (
                  <div style={{marginBottom: 8}}>
                    <input
                      ref={inlineImgInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      style={{display: 'none'}}
                      onChange={(e) => {
                        const f = e.target.files?.[0]
                        if (f) uploadInlineImgMutation.mutate(f)
                        e.target.value = ''
                      }}
                    />
                    <Button
                      size="small"
                      icon={<PictureOutlined />}
                      loading={uploadInlineImgMutation.isPending}
                      onClick={() => inlineImgInputRef.current?.click()}
                    >
                      {t('btnInsertImage')}
                    </Button>
                  </div>
                )}
                <Form.Item name="content" label={t('fieldContentLabel')} rules={[{required: true, message: t('fieldContentRequired')}]}>
                  <Input.TextArea
                    rows={14}
                    onPaste={(e) => {
                      const files = e.clipboardData?.files
                      if (isEditor && files && files.length > 0 && files[0]?.type.startsWith('image/')) {
                        e.preventDefault()
                        uploadInlineImgMutation.mutate(files[0])
                      }
                    }}
                    placeholder={t('fieldContentPlaceholder')}
                  />
                </Form.Item>
              </>
            )}
          </Form>
        </Space>
      </Drawer>

      {/* Chunks & Multimodal Visual Assets Drawer */}
      <Drawer
        open={Boolean(chunksDoc)}
        title={t('drawerChunksTitle', {title: chunksDoc?.title ?? ''})}
        size="large"
        onClose={() => setChunksDoc(null)}
      >
        <List<WorkspaceChunk>
          loading={chunksQuery.isLoading}
          dataSource={chunksDataSource}
          locale={{emptyText: t('emptyChunks')}}
          renderItem={(chunk) => (
            <List.Item key={chunk.id}>
              <Card
                size="small"
                style={{width: '100%'}}
                title={(
                  <Space size={6} wrap>
                    <span>{t('chunkTitle', {index: chunk.chunkIndex + 1})}</span>
                    {chunk.modality && (
                      <Tag color={chunk.modality === 'IMAGE' ? 'magenta' : chunk.modality === 'TABLE' ? 'orange' : 'default'}>
                        {chunk.modality === 'IMAGE' ? t('modalityImage') : chunk.modality === 'TABLE' ? t('modalityTable') : t('modalityText')}
                      </Tag>
                    )}
                    {chunk.pageNo && <Tag color="blue">{t('pageNoTag', {pageNo: chunk.pageNo})}</Tag>}
                    {chunk.headingPath && <Tag>{chunk.headingPath}</Tag>}
                  </Space>
                )}
                extra={(
                  <Space size={4}>
                    <Tag>{t('charCountTag', {count: chunk.charCount})}</Tag>
                    <Tag color="blue">{t('dimsTag', {dims: chunk.dimensions})}</Tag>
                  </Space>
                )}
              >
                <div style={{display: 'flex', gap: 12, alignItems: 'flex-start'}}>
                  {chunk.assetId && (
                    <AuthAssetImage kbId={kbId} assetId={chunk.assetId} alt={t('chunkTitle', {index: chunk.chunkIndex + 1})} />
                  )}
                  <Typography.Paragraph style={{whiteSpace: 'pre-wrap', marginBottom: 0, flex: 1}}>
                    {chunk.content}
                  </Typography.Paragraph>
                </div>
              </Card>
            </List.Item>
          )}
        />
      </Drawer>

      {/* Manual Create Wiki Modal */}
      <Modal
        open={manualWikiOpen}
        title={t('modalManualWikiTitle')}
        width={640}
        onCancel={() => setManualWikiOpen(false)}
        onOk={() => manualWikiForm.submit()}
        confirmLoading={createManualWiki.isPending}
        destroyOnHidden
      >
        <Form form={manualWikiForm} layout="vertical" onFinish={(v) => createManualWiki.mutate(v)}>
          <Form.Item name="title" label={t('fieldWikiTitle')} rules={[{required: true, message: t('fieldWikiTitleRequired')}]}>
            <Input maxLength={128} />
          </Form.Item>
          <Form.Item name="slug" label={t('fieldWikiSlug')}>
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item name="tags" label={t('fieldTags')}>
            <Select mode="tags" />
          </Form.Item>
          <Form.Item name="markdown" label={t('fieldWikiMarkdown')}>
            <Input.TextArea rows={10} />
          </Form.Item>
        </Form>
      </Modal>

      {/* Three-layer Data ACL Modal */}
      {aclTarget && (
        <AclModal
          open={Boolean(aclTarget)}
          kbId={kbId}
          resourceType={aclTarget.resourceType}
          resourceId={aclTarget.resourceId}
          resourceName={aclTarget.resourceName}
          onClose={() => setAclTarget(null)}
        />
      )}
    </div>
  )
}

export const KnowledgeBasePage = () => {
  const {kbId = ''} = useParams()
  return <KnowledgeBaseInner key={kbId} kbId={kbId} />
}
