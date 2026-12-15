import {PictureOutlined} from '@ant-design/icons'
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query'
import {useEmbeddedWorkbench} from '@stellar-enclosure/stellar-enclosure-web-shared'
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

const ACCESS_MODE_TAG: Readonly<Record<AccessMode, {label: string; color: string}>> = {
  INHERIT: {label: '继承权限', color: 'default'},
  PUBLIC_TENANT: {label: '全员公开', color: 'green'},
  RESTRICTED: {label: '机密隔离', color: 'red'},
}

const SOURCE_TYPE_TAG: Readonly<Record<string, {label: string; color: string}>> = {
  FILE: {label: '上传文件', color: 'blue'},
  IMAGE: {label: '多模态图片', color: 'magenta'},
  TEXT: {label: '在线文本', color: 'cyan'},
  QA_PAIR: {label: 'Q&A 问答对', color: 'purple'},
}

const CHUNK_STRATEGY_OPTIONS: ReadonlyArray<{value: ChunkStrategy; label: string}> = [
  {value: 'AUTO', label: 'AUTO（按文档格式智能切分）'},
  {value: 'MARKDOWN_HEADING', label: 'MARKDOWN_HEADING（Markdown 标题层级）'},
  {value: 'RECURSIVE', label: 'RECURSIVE（中英文语义递归切分）'},
  {value: 'EXCEL_TABLE', label: 'EXCEL_TABLE（表头保持表格切分）'},
  {value: 'QA_PAIR', label: 'QA_PAIR（问答对原子切分）'},
  {value: 'TOKEN', label: 'TOKEN（固定窗口切分）'},
]

interface FolderTreeNode extends WorkspaceFolder {
  children: FolderTreeNode[]
}

const buildFolderTreeNodes = (
  folders: readonly WorkspaceFolder[],
  readOnlyKb: boolean,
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
          {node.accessMode === 'RESTRICTED' && <Tag color="red" style={{marginInlineEnd: 0, fontSize: 10}}>密</Tag>}
          {node.accessMode === 'PUBLIC_TENANT' && <Tag color="green" style={{marginInlineEnd: 0, fontSize: 10}}>公</Tag>}
        </Space>
        {!readOnlyKb && (
          <Space size={2} onClick={(e) => e.stopPropagation()}>
            {node.effectiveRole !== 'READER' && (
              <Button size="small" type="text" style={{padding: '0 4px'}} onClick={() => onAction('addChild', node)}>+</Button>
            )}
            {node.effectiveRole !== 'READER' && (
              <Button size="small" type="text" style={{padding: '0 4px'}} onClick={() => onAction('edit', node)}>改</Button>
            )}
            {node.effectiveRole === 'MANAGER' && (
              <Button size="small" type="text" style={{padding: '0 4px'}} onClick={() => onAction('acl', node)}>权</Button>
            )}
          </Space>
        )}
      </Space>
    ),
    children: node.children.map(convert),
  })
  return [
    {key: '__ALL__', title: <strong>全部目录知识</strong>},
    ...roots.map(convert),
  ]
}

const KnowledgeBaseInner = ({kbId}: {readonly kbId: string}) => {
  const {embedded} = useEmbeddedWorkbench()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const queryClient = useQueryClient()
  const settingsFields = useWritableFields('KnowledgeBaseCommandDTO')
  const memberFields = useWritableFields('KnowledgeMembersReplaceCommandDTO', 'KnowledgeMemberWriteDTO')
  const canWrite = useCapability('yaoguang.button.KnowledgeBasePage.canWrite')
  const canAdmin = useCapability('yaoguang.button.KnowledgeBasePage.canAdmin')

  // Tree & Filters
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null)
  const [includeSubfolders, setIncludeSubfolders] = useState(true)
  const [categoryFilter, setCategoryFilter] = useState<string | undefined>()
  const [sourceTypeFilter, setSourceTypeFilter] = useState<string | undefined>()
  const [draftSearch, setDraftSearch] = useState('')
  const [searchText, setSearchText] = useState('')
  const [docPageNo, setDocPageNo] = useState(1)
  const [docPageSize, setDocPageSize] = useState(10)
  const [wikiPageNo, setWikiPageNo] = useState(1)
  const [wikiPageSize, setWikiPageSize] = useState(10)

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
      if (!uploadFile) throw new Error('请选择要上传的文件或图片')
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

  const treeNodes = useMemo(() => buildFolderTreeNodes(folders, isReadOnlyPublic, (action, folder) => {
    if (action === 'addChild') {
      folderForm.setFieldsValue({name: '', parentId: folder.id, accessMode: 'INHERIT', sortOrder: 10})
      setFolderModal({open: true, parentId: folder.id})
    } else if (action === 'edit') {
      folderForm.setFieldsValue({name: folder.name, parentId: folder.parentId, accessMode: folder.accessMode, sortOrder: folder.sortOrder})
      setFolderModal({open: true, editing: folder})
    } else if (action === 'acl') {
      setAclTarget({resourceType: 'FOLDER', resourceId: folder.id, resourceName: `目录：${folder.name}`})
    } else if (action === 'delete') {
      mutateDeleteFolder(folder.id)
    }
  }), [folders, isReadOnlyPublic, folderForm, mutateDeleteFolder])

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
          title="官方公共能力向量库（只读模式）"
          description="该知识库由 control 官方统一维护并向全平台租户共享开放。您可浏览全部公开文档与分块、或在「检索测试台 / 问答助手」中与本租户私有库联合检索。"
        />
      )}
      <Card
        title={embedded ? undefined : kb.data.name}
        extra={(
          <Space wrap>
            {isOfficialPublic ? (
              <Tag color="geekblue">官方公共库 (control)</Tag>
            ) : (
              <Tag>本租户私有库</Tag>
            )}
            <Tag>{`我的角色：${kb.data.myRole}`}</Tag>
            <Tag color="blue">{`嵌入：${kb.data.embeddingModel} (${kb.data.dimensions ?? '—'} 维)`}</Tag>
            <Tag color="purple">{`对话：${kb.data.chatModel}`}</Tag>
            {kb.data.visionModel && <Tag color="magenta">{`视觉：${kb.data.visionModel}`}</Tag>}
            {!isReadOnlyPublic && (
              <Button size="small" onClick={() => setAclTarget({resourceType: 'KB', resourceId: kbId, resourceName: `知识库：${kb.data.name}`})}>
                知识库数据权限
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
              label: '知识目录与内容',
              children: (
                <div style={{display: 'grid', gap: 16, gridTemplateColumns: '260px minmax(0, 1fr)'}}>
                  <Card
                    size="small"
                    title="树状分组目录"
                    extra={isEditor && (
                      <Button
                        size="small"
                        type="link"
                        onClick={() => {
                          folderForm.setFieldsValue({name: '', parentId: null, accessMode: 'INHERIT', sortOrder: 10})
                          setFolderModal({open: true, parentId: null})
                        }}
                      >
                        + 根分组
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
                        <Button size="small" onClick={() => setAclTarget({resourceType: 'FOLDER', resourceId: selectedFolderObj.id, resourceName: `目录：${selectedFolderObj.name}`})}>
                          目录权限
                        </Button>
                        <Popconfirm title="删除此目录？（内部文档将移至上级目录）" onConfirm={() => mutateDeleteFolder(selectedFolderObj.id)}>
                          <Button size="small" danger>删除目录</Button>
                        </Popconfirm>
                      </Space>
                    )}
                  </Card>

                  <Space orientation="vertical" size="middle" style={{width: '100%', minWidth: 0}}>
                    <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8}}>
                      <Space wrap>
                        <Input
                          allowClear
                          placeholder="标题或文件名"
                          style={{width: 200}}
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
                        <Select
                          allowClear
                          style={{width: 140}}
                          placeholder="知识分类"
                          value={categoryFilter}
                          onChange={(v) => { setCategoryFilter(v); setDocPageNo(1) }}
                          options={categories.map((c) => ({value: c.id, label: c.name}))}
                        />
                        <Select
                          allowClear
                          style={{width: 130}}
                          placeholder="内容来源"
                          value={sourceTypeFilter}
                          onChange={(v) => { setSourceTypeFilter(v); setDocPageNo(1) }}
                          options={[
                            {value: 'FILE', label: '上传文件'},
                            {value: 'IMAGE', label: '多模态图片'},
                            {value: 'TEXT', label: '在线文本'},
                            {value: 'QA_PAIR', label: 'Q&A 问答对'},
                          ]}
                        />
                        {selectedFolderId && (
                          <Space size={4}>
                            <Typography.Text type="secondary">含子目录</Typography.Text>
                            <Switch size="small" checked={includeSubfolders} onChange={(v) => { setIncludeSubfolders(v); setDocPageNo(1) }} />
                          </Space>
                        )}
                        <Button type="primary" onClick={() => { setSearchText(draftSearch.trim()); setDocPageNo(1) }}>
                          查询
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
                          重置
                        </Button>
                      </Space>
                      <Space wrap>
                        <Button onClick={() => void refreshWorkspace()}>刷新</Button>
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
                              上传文件 / 图片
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
                              在线填写知识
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
                        pageSizeOptions: [10, 20, 50],
                        showTotal: (total) => `共 ${total} 条`,
                        onChange: (p, s) => {
                          if (s !== docPageSize) {
                            setDocPageSize(s)
                            setDocPageNo(1)
                          } else {
                            setDocPageNo(p)
                          }
                        },
                      }}
                      locale={{emptyText: <EmptyBlock description="当前目录暂无知识条目" />}}
                      columns={[
                        {
                          title: '知识标题 / 文件',
                          dataIndex: 'title',
                          render: (_, r) => (
                            <Space orientation="vertical" size={2}>
                              <Typography.Link strong onClick={() => void openEditText(r)}>{r.title || r.fileName}</Typography.Link>
                              <Space size={4} wrap>
                                <Tag color={SOURCE_TYPE_TAG[r.sourceType]?.color}>{SOURCE_TYPE_TAG[r.sourceType]?.label ?? r.sourceType}</Tag>
                                <Tag>{r.folderName}</Tag>
                                {r.categoryName && <Tag color="purple">{r.categoryName}</Tag>}
                                {(r.assetCount ?? 0) > 0 && <Tag color="magenta">{`${r.assetCount} 图`}</Tag>}
                                {!r.ragEnabled && <Tag color="orange">不参与 RAG</Tag>}
                              </Space>
                            </Space>
                          ),
                        },
                        {
                          title: '数据权限',
                          dataIndex: 'accessMode',
                          width: 110,
                          render: (v: AccessMode) => (
                            <Tag color={ACCESS_MODE_TAG[v]?.color}>{ACCESS_MODE_TAG[v]?.label ?? v}</Tag>
                          ),
                        },
                        {
                          title: '状态 / 分块',
                          width: 155,
                          render: (_, r) => (
                            <Space size={4} wrap>
                              <Tag color={r.status === 'READY' ? 'green' : r.status === 'FAILED' ? 'red' : 'processing'}>
                                {r.status === 'PROCESSING' && r.jobStage ? `${r.status}(${r.jobStage})` : r.status}
                              </Tag>
                              <Tag color="cyan">{`${r.chunkCount} 块`}</Tag>
                            </Space>
                          ),
                        },
                        {
                          title: '操作',
                          width: 260,
                          render: (_, r) => (
                            <Space size={4} wrap>
                              <Button size="small" type="link" onClick={() => void openEditText(r)}>
                                {isReadOnlyPublic || r.effectiveRole === 'READER' ? '查看' : '编辑'}
                              </Button>
                              <Button size="small" type="link" onClick={() => setChunksDoc(r)}>分块与多模态</Button>
                              {!isReadOnlyPublic && r.effectiveRole === 'MANAGER' && (
                                <Button size="small" type="link" onClick={() => setAclTarget({resourceType: 'DOCUMENT', resourceId: r.id, resourceName: `文档：${r.title}`})}>
                                  权限
                                </Button>
                              )}
                              {!isReadOnlyPublic && r.effectiveRole !== 'READER' && (
                                <Popconfirm title="确认删除该知识条目及其关联分块与图片资产？" onConfirm={() => removeDoc.mutate(r)}>
                                  <Button size="small" type="link" danger>删除</Button>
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
              label: 'Wiki 主题',
              children: (
                <Space orientation="vertical" size="middle" style={{width: '100%'}}>
                  <div style={{display: 'flex', justifyContent: 'flex-end', gap: 8}}>
                    <Button onClick={() => void wikiPages.refetch()}>刷新</Button>
                    {isEditor && (
                      <Button type="primary" onClick={() => setManualWikiOpen(true)}>
                        新建 Wiki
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
                      pageSizeOptions: [10, 20, 50],
                      showTotal: (total) => `共 ${total} 条`,
                      onChange: (p, s) => {
                        if (s !== wikiPageSize) {
                          setWikiPageSize(s)
                          setWikiPageNo(1)
                        } else {
                          setWikiPageNo(p)
                        }
                      },
                    }}
                    locale={{emptyText: <EmptyBlock description="暂无 Wiki 页面" />}}
                    columns={[
                      {
                        title: '标题',
                        dataIndex: 'title',
                        render: (_, record) => <Link to={`/knowledge/${kbId}/wiki/${record.id}`}>{record.title}</Link>,
                      },
                      {title: '逻辑地址', dataIndex: 'slug'},
                      {title: '发布状态', dataIndex: 'publicationStatus', render: (v: string | null) => v ?? '—'},
                      {
                        title: '来源状态',
                        dataIndex: 'stale',
                        render: (value: boolean) => (value ? <Tag color="orange">来源已变化</Tag> : <Tag color="blue">来源有效</Tag>),
                      },
                    ]}
                  />
                </Space>
              ),
            },
            {key: 'ask', label: '知识问答', children: <KnowledgeAnswerPanel kbId={kbId} />},
            ...(!isReadOnlyPublic ? [{key: 'jobs', label: '处理任务', children: <KnowledgeJobsPanel kbId={kbId} />}] : []),
            {
              key: 'settings',
              label: '知识库设置',
              children: (
                <Space orientation="vertical" size="middle" style={{width: '100%'}}>
                  {!isOwner && (
                    <Alert
                      type="info"
                      showIcon
                      title={isReadOnlyPublic ? '官方公共能力向量库仅允许 control 租户管理员修改配置' : '只有知识库管理员可修改基础模型、切分策略与成员配置'}
                    />
                  )}
                  {(saveSettings.error || saveMembers.error) && (
                    <Alert
                      type="error"
                      showIcon
                      title={(saveSettings.error ?? saveMembers.error)?.message ?? '保存失败'}
                      description={isConflict(saveSettings.error ?? saveMembers.error) ? '版本已变更，请刷新重试。' : undefined}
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
                    <Form.Item name="name" label="名称" rules={[{required: true}, {max: 128}]}>
                      <Input />
                    </Form.Item>
                    <Form.Item name="description" label="说明">
                      <Input.TextArea rows={2} maxLength={2000} />
                    </Form.Item>
                    <Space wrap style={{width: '100%'}}>
                      <Form.Item name="egressPolicy" label="出域策略" style={{minWidth: 200}}>
                        <Select options={knowledgeEgressPolicyValues.map((value) => ({value, label: value}))} />
                      </Form.Item>
                      <Form.Item name="chatModel" label="对话模型 alias" style={{minWidth: 220}}>
                        <Input />
                      </Form.Item>
                      <Form.Item name="visionModel" label="多模态视觉模型 alias（可选）" style={{minWidth: 240}}>
                        <Input placeholder="留空默认复用对话模型" />
                      </Form.Item>
                    </Space>
                    <Space wrap style={{width: '100%'}}>
                      <Form.Item name="chunkStrategy" label="默认文档切分策略" style={{minWidth: 260}}>
                        <Select options={[...CHUNK_STRATEGY_OPTIONS]} />
                      </Form.Item>
                      <Form.Item name="chunkSize" label="分块大小（字符）">
                        <InputNumber min={128} max={4000} step={64} />
                      </Form.Item>
                      <Form.Item name="chunkOverlap" label="重叠度">
                        <InputNumber min={0} max={1000} step={20} />
                      </Form.Item>
                    </Space>
                    <Button type="primary" htmlType="submit" loading={saveSettings.isPending}>保存设置</Button>
                  </Form>
                  {isOwner && members.data && (
                    <Card title="传统成员白名单（推荐同时使用右上角「知识库数据权限」按组织/部门/角色授权）" size="small">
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
                                  <Form.Item name={[field.name, 'actorId']} label="成员账号" rules={[{required: true}]}>
                                    <Input />
                                  </Form.Item>
                                  <Form.Item name={[field.name, 'role']} label="角色" rules={[{required: true}]}>
                                    <Select style={{minWidth: 130}} options={knowledgeMemberRoleValues.map((v) => ({value: v, label: v}))} />
                                  </Form.Item>
                                  <Button size="small" onClick={() => drop(field.name)}>移除</Button>
                                </Space>
                              ))}
                              <Space>
                                <Button size="small" onClick={() => add({actorId: '', role: 'READER'})}>增加成员</Button>
                                <Button type="primary" htmlType="submit" disabled={!memberFields} loading={saveMembers.isPending}>保存成员</Button>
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
                      {key: 'id', label: '知识库 ID', children: kb.data.id},
                      {key: 'scope', label: '归属范围', children: isOfficialPublic ? 'PLATFORM_PUBLIC（官方公共能力库）' : 'TENANT_PRIVATE（本租户私有库）'},
                      {key: 'owner', label: '所有者', children: kb.data.ownerActorId},
                      {key: 'space', label: '嵌入空间', children: `${kb.data.embeddingModel} · ${kb.data.embeddingSpaceId ?? '—'} (${kb.data.dimensions ?? '—'} 维)`},
                    ]}
                  />
                </Space>
              ),
            },
          ]}
        />
      </Card>

      {/* 新建 / 编辑树状目录分组 Modal */}
      <Modal
        open={folderModal.open}
        title={folderModal.editing ? `编辑分组 · ${folderModal.editing.name}` : '新建树状分组目录'}
        onCancel={() => setFolderModal({open: false})}
        onOk={() => folderForm.submit()}
        confirmLoading={saveFolder.isPending}
        destroyOnHidden
      >
        {saveFolder.isError && <Alert type="error" showIcon style={{marginBottom: 12}} title={saveFolder.error instanceof Error ? saveFolder.error.message : '保存失败'} />}
        <Form form={folderForm} layout="vertical" onFinish={(v) => saveFolder.mutate(v)}>
          <Form.Item name="name" label="分组名称" rules={[{required: true, message: '请输入分组名称'}]}>
            <Input placeholder="例如：核心架构设计 / 研发规范 / 机密预案" maxLength={128} />
          </Form.Item>
          <Form.Item name="parentId" label="上级分组">
            <Select
              allowClear
              placeholder="留空为根分组"
              options={folders.filter((f) => f.id !== folderModal.editing?.id).map((f) => ({value: f.id, label: f.name}))}
            />
          </Form.Item>
          <Form.Item name="accessMode" label="目录数据权限模式" rules={[{required: true}]}>
            <Select
              options={[
                {value: 'INHERIT', label: 'INHERIT（继承上级目录/知识库权限）'},
                {value: 'PUBLIC_TENANT', label: 'PUBLIC_TENANT（全租户公开只读）'},
                {value: 'RESTRICTED', label: 'RESTRICTED（机密隔离：阻断继承与组织透传，仅授权名单可见）'},
              ]}
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* 上传多模态文件 / 图片 Drawer */}
      <Drawer
        open={uploadOpen}
        title="上传多模态文档与图片资产"
        size="large"
        onClose={() => setUploadOpen(false)}
        extra={(
          <Button type="primary" disabled={!uploadFile || uploadMutation.isPending} loading={uploadMutation.isPending} onClick={() => uploadForm.submit()}>
            提交上传并多模态入库
          </Button>
        )}
      >
        <Space orientation="vertical" size="middle" style={{width: '100%'}}>
          <Alert
            type="info"
            showIcon
            title="支持 PDF / DOCX / PPTX / XLSX / CSV / MD / TXT 及 PNG / JPG / WEBP 图片（最高 100 MiB）"
            description="原件将存入对象存储，自动拆解正文、表格、PDF/Office 内嵌插图与扫描图表页，经 Vision/OCR 提取视觉语义后统一构建 bge-m3 向量与分词全文双路索引。"
          />
          {uploadMutation.isError && <Alert type="error" showIcon title={uploadMutation.error instanceof Error ? uploadMutation.error.message : '上传失败'} />}
          <Input
            type="file"
            accept=".md,.markdown,.txt,.csv,.pdf,.docx,.pptx,.xlsx,.png,.jpg,.jpeg,.webp"
            onChange={(e) => setUploadFile(e.target.files?.[0])}
          />
          <Form<UploadDocForm> form={uploadForm} layout="vertical" onFinish={(v) => uploadMutation.mutate(v)}>
            <Form.Item name="title" label="展示标题（留空默认取文件名）">
              <Input maxLength={255} />
            </Form.Item>
            <Form.Item name="folderId" label="所属树状目录分组">
              <Select allowClear placeholder="根目录" options={folders.map((f) => ({value: f.id, label: f.name}))} />
            </Form.Item>
            <Form.Item name="categoryId" label="所属业务知识分类">
              <Select allowClear placeholder="选择分类" options={categories.map((c) => ({value: c.id, label: c.name}))} />
            </Form.Item>
            <Form.Item name="chunkStrategy" label="文档切分策略">
              <Select options={[...CHUNK_STRATEGY_OPTIONS]} />
            </Form.Item>
            <Form.Item name="tags" label="标签">
              <Select mode="tags" placeholder="输入标签按回车" />
            </Form.Item>
            <Form.Item name="accessMode" label="文档数据权限模式">
              <Select
                options={[
                  {value: 'INHERIT', label: '继承所属目录权限'},
                  {value: 'PUBLIC_TENANT', label: '全租户公开只读'},
                  {value: 'RESTRICTED', label: '机密隔离（仅显式 ACL 可见）'},
                ]}
              />
            </Form.Item>
            <Form.Item name="ragEnabled" label="参与混合检索与多模态问答" valuePropName="checked">
              <Switch />
            </Form.Item>
          </Form>
        </Space>
      </Drawer>

      {/* 在线填写 / 编辑知识文本（支持粘贴/插入图片资产）Drawer */}
      <Drawer
        open={textDrawer.open}
        title={textDrawer.editingDocId ? (isEditor ? '查看 / 在线编辑知识内容' : '查看知识内容（只读）') : '在线填写知识（Markdown 图文 / 标准 Q&A）'}
        size="large"
        onClose={() => setTextDrawer({open: false})}
        extra={isEditor && (
          <Button type="primary" loading={saveTextMutation.isPending} onClick={() => textForm.submit()}>
            保存并构建混合索引
          </Button>
        )}
      >
        <Space orientation="vertical" size="middle" style={{width: '100%'}}>
          {saveTextMutation.isError && <Alert type="error" showIcon title={saveTextMutation.error instanceof Error ? saveTextMutation.error.message : '保存失败'} />}
          <Form<TextAuthorForm> form={textForm} disabled={!isEditor} layout="vertical" onFinish={(v) => saveTextMutation.mutate(v)}>
            <Form.Item name="sourceType" label="填写模式">
              <Radio.Group
                optionType="button"
                buttonStyle="solid"
                onChange={(e) => setTextSourceType(e.target.value === 'QA_PAIR' ? 'QA_PAIR' : 'TEXT')}
              >
                <Radio.Button value="TEXT">Markdown 图文知识</Radio.Button>
                <Radio.Button value="QA_PAIR">标准 Q&A 问答对</Radio.Button>
              </Radio.Group>
            </Form.Item>
            <Form.Item name="title" label="知识标题" rules={[{required: true, message: '请填写标题'}]}>
              <Input placeholder="例如：测试环境发布审批 SOP" maxLength={255} />
            </Form.Item>
            <Space wrap style={{width: '100%'}}>
              <Form.Item name="folderId" label="所属树状目录分组" style={{minWidth: 190}}>
                <Select allowClear placeholder="根目录" options={folders.map((f) => ({value: f.id, label: f.name}))} />
              </Form.Item>
              <Form.Item name="categoryId" label="所属知识分类" style={{minWidth: 170}}>
                <Select allowClear placeholder="选择分类" options={categories.map((c) => ({value: c.id, label: c.name}))} />
              </Form.Item>
              <Form.Item name="accessMode" label="数据权限模式" style={{minWidth: 150}}>
                <Select
                  options={[
                    {value: 'INHERIT', label: '继承目录权限'},
                    {value: 'PUBLIC_TENANT', label: '全租户公开'},
                    {value: 'RESTRICTED', label: '机密隔离'},
                  ]}
                />
              </Form.Item>
            </Space>
            <Space wrap>
              <Form.Item name="tags" label="标签" style={{minWidth: 300}}>
                <Select mode="tags" placeholder="输入标签按回车" />
              </Form.Item>
              <Form.Item name="ragEnabled" label="参与 RAG 检索" valuePropName="checked">
                <Switch />
              </Form.Item>
            </Space>
            {textSourceType === 'QA_PAIR' ? (
              <>
                <Form.Item name="question" label="标准问题" rules={[{required: true, message: '请填写标准问题'}]}>
                  <Input placeholder="例如：申请测试环境 K8s 权限需要走哪个流程？" />
                </Form.Item>
                <Form.Item name="similarQuestions" label="相似问法（可选，回车添加多条）">
                  <Select mode="tags" placeholder="输入同义问法" />
                </Form.Item>
                <Form.Item name="answer" label="标准答案" rules={[{required: true, message: '请填写标准答案'}]}>
                  <Input.TextArea rows={10} placeholder="填写清晰、权威的标准解答..." />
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
                      插入多模态图片资产（亦可在下方编辑器直接 Ctrl/Cmd+V 粘贴截图）
                    </Button>
                  </div>
                )}
                <Form.Item name="content" label="知识正文（支持 Markdown 与内嵌多模态图片）" rules={[{required: true, message: '请填写知识正文'}]}>
                  <Input.TextArea
                    rows={14}
                    onPaste={(e) => {
                      const files = e.clipboardData?.files
                      if (isEditor && files && files.length > 0 && files[0]?.type.startsWith('image/')) {
                        e.preventDefault()
                        uploadInlineImgMutation.mutate(files[0])
                      }
                    }}
                    placeholder="# 章节标题&#10;&#10;在此直接填写企业知识内容或粘贴截图，保存后自动按标题切分并构建图文混合索引..."
                  />
                </Form.Item>
              </>
            )}
          </Form>
        </Space>
      </Drawer>

      {/* 分块与多模态视觉资产明细预览 Drawer */}
      <Drawer
        open={Boolean(chunksDoc)}
        title={`分块与多模态切片明细 · ${chunksDoc?.title ?? ''}`}
        size="large"
        onClose={() => setChunksDoc(null)}
      >
        <List<WorkspaceChunk>
          loading={chunksQuery.isLoading}
          dataSource={chunksDataSource}
          locale={{emptyText: '暂无已生效分块（文档可能仍在多模态解析与向量化队列中）'}}
          renderItem={(chunk) => (
            <List.Item key={chunk.id}>
              <Card
                size="small"
                style={{width: '100%'}}
                title={(
                  <Space size={6} wrap>
                    <span>{`分块 #${chunk.chunkIndex + 1}`}</span>
                    {chunk.modality && (
                      <Tag color={chunk.modality === 'IMAGE' ? 'magenta' : chunk.modality === 'TABLE' ? 'orange' : 'default'}>
                        {chunk.modality === 'IMAGE' ? '图片视觉' : chunk.modality === 'TABLE' ? '结构化表格' : '文本段落'}
                      </Tag>
                    )}
                    {chunk.pageNo && <Tag color="blue">{`第 ${chunk.pageNo} 页`}</Tag>}
                    {chunk.headingPath && <Tag>{chunk.headingPath}</Tag>}
                  </Space>
                )}
                extra={(
                  <Space size={4}>
                    <Tag>{`${chunk.charCount} 字符`}</Tag>
                    <Tag color="blue">{`${chunk.dimensions} 维`}</Tag>
                  </Space>
                )}
              >
                <div style={{display: 'flex', gap: 12, alignItems: 'flex-start'}}>
                  {chunk.assetId && (
                    <AuthAssetImage kbId={kbId} assetId={chunk.assetId} alt={`分块 #${chunk.chunkIndex + 1}`} />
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

      {/* 手动新建 Wiki Modal */}
      <Modal
        open={manualWikiOpen}
        title="手动新建 Wiki 页面"
        width={640}
        onCancel={() => setManualWikiOpen(false)}
        onOk={() => manualWikiForm.submit()}
        confirmLoading={createManualWiki.isPending}
        destroyOnHidden
      >
        <Form form={manualWikiForm} layout="vertical" onFinish={(v) => createManualWiki.mutate(v)}>
          <Form.Item name="title" label="Wiki 标题" rules={[{required: true, message: '请输入标题'}]}>
            <Input maxLength={128} />
          </Form.Item>
          <Form.Item name="slug" label="逻辑地址 slug（可选）">
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item name="tags" label="标签">
            <Select mode="tags" />
          </Form.Item>
          <Form.Item name="markdown" label="初始正文">
            <Input.TextArea rows={10} />
          </Form.Item>
        </Form>
      </Modal>

      {/* 三层数据权限配置 Modal */}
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
