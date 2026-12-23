import {useWritableFields} from '../../permissions/FieldCatalog'
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query'
import {useEmbeddedWorkbench, useWorkbenchLeaveGuard} from '@stellar-enclosure/stellar-enclosure-web-shared'
import {
  Alert,
  Badge,
  Button,
  Card,
  Input,
  List,
  Popconfirm,
  Select,
  Space,
  Tag,
  Typography,
} from 'antd'
import {useState} from 'react'
import {Link, useParams, useSearchParams} from 'react-router-dom'
import {knowledgeApi} from '../../api/knowledge'
import {GatewayApiError} from '../../api/client'
import {wikiApi, type WikiPageView, type WikiSource} from '../../api/wiki'
import {useCapability} from '../../app/capabilities'
import {LoadingBlock, QueryFailure} from '../../components/QueryState'
import {useYaoguangPageI18n} from '../../i18n/tianshuI18n'
import {WikiGraphPanel} from './WikiGraphPanel'

const isForbidden = (error: unknown): boolean =>
  error instanceof GatewayApiError && error.status === 403
const isConflict = (error: unknown): boolean =>
  error instanceof GatewayApiError && error.status === 409

interface DraftState {
  title: string
  markdown: string
  tags: string[]
  links: string[]
  sources: WikiSource[]
}

const WIKI_PAGE_FALLBACK = {
  'zh-CN': {
    topicListTitle: '主题列表',
    emptyWikiPages: '暂无 Wiki 页面',
    reviewTag: '审核：{status}',
    policyTag: '策略：{policy}',
    errorTag: '失败：{code}',
    staleBadge: '来源已变化',
    historicalTitle: '正在查看历史版本 {revisionId}',
    historicalDesc: '历史版本只读；恢复内容需要保存为新草稿后重新发布。',
    readOnlyTitle: '只读模式',
    readOnlyDesc: '当前账号在本知识库不是 EDITOR/OWNER，只能阅读；编辑、发布与下线不可用。',
    actionFailed: '操作失败',
    conflictDesc: '页面已被他人更新：你的草稿已保留在本地，请刷新比较后再提交。',
    pageTitleAria: '页面标题',
    markdownAria: 'Markdown 正文',
    tagsAria: '标签',
    saveDraft: '保存草稿',
    discardChanges: '放弃修改',
    editDraft: '编辑草稿',
    readOnlyTooltip: '当前角色只能阅读，不能编辑内容',
    confirmPublishTitle: '直接发布该草稿？',
    confirmPublishDesc: 'DIRECT 策略无需人工审核，发布后立即对有权成员可见。',
    confirmPublishOk: '确认发布',
    noDraftTooltip: '没有待发布草稿',
    publishDirect: '直接发布',
    confirmUnpublishTitle: '下线当前发布版本？',
    confirmUnpublishDesc: '下线只改变可见性，不物理删除版本与审计。',
    confirmUnpublishOk: '确认下线',
    unpublishBtn: '下线内容',
    refreshCompare: '刷新比较',
    versionFooter: '页面版本 {revision} · 发布版本 {pubVersion} · 正文版本 {contentRev}',
    sourcesTitle: '来源',
    emptySources: '无来源',
    sourceDocRev: '资料版本 {id}',
    sourceChunk: '分块 {id}',
  },
  'en-US': {
    topicListTitle: 'Topics',
    emptyWikiPages: 'No Wiki pages',
    reviewTag: 'Review: {status}',
    policyTag: 'Policy: {policy}',
    errorTag: 'Error: {code}',
    staleBadge: 'Source Changed',
    historicalTitle: 'Viewing historical revision {revisionId}',
    historicalDesc: 'Historical revisions are read-only. Save as a new draft and republish to restore content.',
    readOnlyTitle: 'Read-Only Mode',
    readOnlyDesc: 'Your role in this knowledge base is not EDITOR/OWNER. Editing, publishing, and unpublishing are disabled.',
    actionFailed: 'Operation failed',
    conflictDesc: 'This page was updated by someone else. Your draft is kept locally—refresh and compare before saving.',
    pageTitleAria: 'Page Title',
    markdownAria: 'Markdown Body',
    tagsAria: 'Tags',
    saveDraft: 'Save Draft',
    discardChanges: 'Discard Changes',
    editDraft: 'Edit Draft',
    readOnlyTooltip: 'Current role is read-only and cannot edit content',
    confirmPublishTitle: 'Publish this draft directly?',
    confirmPublishDesc: 'Under DIRECT policy, no manual review is required; published content is immediately visible to authorized members.',
    confirmPublishOk: 'Confirm Publish',
    noDraftTooltip: 'No draft revision ready to publish',
    publishDirect: 'Publish Directly',
    confirmUnpublishTitle: 'Unpublish current live revision?',
    confirmUnpublishDesc: 'Unpublishing changes visibility only; revision history and audit records are preserved.',
    confirmUnpublishOk: 'Confirm Unpublish',
    unpublishBtn: 'Unpublish',
    refreshCompare: 'Refresh & Compare',
    versionFooter: 'Page Rev {revision} · Publication {pubVersion} · Content Rev {contentRev}',
    sourcesTitle: 'Sources',
    emptySources: 'No sources',
    sourceDocRev: 'Doc Rev {id}',
    sourceChunk: 'Chunk {id}',
  },
} as const

const fromPage = (page: WikiPageView): DraftState => ({
  title: page.title,
  markdown: page.markdown,
  tags: page.tags,
  links: page.links,
  sources: page.sources,
})

// 阅读/编辑 Wiki：DIRECT 策略直接发布，不显示任何“审核通过/拒绝”动作（原业务Spec §12.2）。
const WikiPageInner = ({kbId, pageId}: {readonly kbId: string; readonly pageId: string}) => {
  const {t} = useYaoguangPageI18n('wiki_page', WIKI_PAGE_FALLBACK)
  const {activeTabKey} = useEmbeddedWorkbench()
  const [searchParams] = useSearchParams()
  const revisionId = searchParams.get('revision') ?? undefined
  const queryClient = useQueryClient()
  const draftFields = useWritableFields('WikiDraftWriteCommandDTO', 'WikiSourceWriteDTO')
  const publicationFields = useWritableFields('WikiPublicationCommandDTO')
  const canWrite = useCapability('yaoguang.button.WikiPage.canWrite')
  const [draft, setDraft] = useState<DraftState>()

  const kb = useQuery({
    queryKey: ['knowledge', kbId, 'detail'],
    queryFn: ({signal}) => knowledgeApi.knowledgeBase(kbId, signal),
    enabled: Boolean(kbId),
  })
  const page = useQuery({
    queryKey: ['wiki', kbId, pageId, {revisionId}],
    queryFn: ({signal}) => wikiApi.page(kbId, pageId, revisionId, signal),
    enabled: Boolean(kbId && pageId),
  })
  const pages = useQuery({
    queryKey: ['wiki', kbId, 'pages', {includeDraft: canWrite}],
    queryFn: ({signal}) => wikiApi.pages(kbId, {includeDraft: canWrite}, signal),
    enabled: Boolean(kbId),
  })
  const enrichedDetail = useQuery({
    queryKey: ['wiki', kbId, pageId, 'enriched'],
    queryFn: ({signal}) => wikiApi.enrichedPageDetail(kbId, pageId, signal),
    enabled: Boolean(kbId && pageId),
    retry: false,
  })
  const updateMetadata = useMutation({
    mutationFn: (meta: {pageType: string; confidenceLevel: string}) =>
      wikiApi.updatePageMetadata(kbId, pageId, meta),
    onSuccess: async () => {
      await queryClient.invalidateQueries({queryKey: ['wiki', kbId, pageId, 'enriched']})
      await queryClient.invalidateQueries({queryKey: ['wiki', kbId, 'pages-enriched']})
    },
  })

  const membership = kb.data?.myRole
  const canEdit = canWrite && draftFields && (membership === 'EDITOR' || membership === 'OWNER')

  const clearSensitiveCache = () => {
    setDraft(undefined)
    queryClient.removeQueries({queryKey: ['wiki', kbId]})
    queryClient.removeQueries({queryKey: ['knowledge', kbId]})
  }
  const refreshPage = async () => {
    await Promise.all([
      queryClient.invalidateQueries({queryKey: ['wiki', kbId, pageId]}),
      queryClient.invalidateQueries({queryKey: ['wiki', kbId, 'pages']}),
    ])
  }
  const saveDraft = useMutation({
    mutationFn: (state: DraftState) => wikiApi.replaceDraft(kbId, pageId, {
      title: state.title,
      markdown: state.markdown,
      tags: state.tags,
      links: state.links,
      sources: state.sources,
      expectedRevision: page.data!.revision,
    }),
    retry: false,
    onSuccess: async () => {
      setDraft(undefined)
      await refreshPage()
    },
    onError: (error) => {
      if (isForbidden(error)) clearSensitiveCache()
    },
  })
  const publish = useMutation({
    mutationFn: () => wikiApi.publish(kbId, pageId, {
      draftRevisionId: page.data!.draftRevisionId!,
      expectedRevision: page.data!.revision,
    }),
    retry: false,
    onSuccess: async () => {
      setDraft(undefined)
      await refreshPage()
    },
    onError: (error) => {
      if (isForbidden(error)) clearSensitiveCache()
    },
  })
  const unpublish = useMutation({
    mutationFn: () => wikiApi.unpublish(kbId, pageId, page.data!.revision),
    retry: false,
    onSuccess: refreshPage,
    onError: (error) => {
      if (isForbidden(error)) clearSensitiveCache()
    },
  })

  useWorkbenchLeaveGuard(activeTabKey ?? `yaoguang:wiki:${kbId}:${pageId}`, {
    dirty: draft !== undefined,
    pendingMutation: saveDraft.isPending || publish.isPending || unpublish.isPending,
  })

  if (page.isLoading) return <LoadingBlock />
  if (page.isError) {
    return (
      <QueryFailure
        error={page.error}
        retry={() => {
          if (isForbidden(page.error)) clearSensitiveCache()
          void page.refetch()
        }}
      />
    )
  }

  const current = page.data
  if (!current) return <LoadingBlock />
  const editing = draft !== undefined
  const view = draft ?? fromPage(current)
  const mutationError = saveDraft.error ?? publish.error ?? unpublish.error

  return (
    <Space align="start" size="middle" style={{width: '100%'}} wrap>
      <Card title={t('topicListTitle')} size="small" style={{width: 240}}>
        {pages.isError && <QueryFailure error={pages.error} />}
        <List
          size="small"
          dataSource={pages.data?.items ?? []}
          locale={{emptyText: t('emptyWikiPages')}}
          renderItem={(item) => (
            <List.Item key={item.id}>
              <Space orientation="vertical" size={0}>
                <Link to={`/knowledge/${kbId}/wiki/${item.id}`}>{item.title}</Link>
                <Typography.Text type="secondary">{item.slug}</Typography.Text>
              </Space>
            </List.Item>
          )}
        />
      </Card>
      <Card
        title={current.title}
        style={{flex: '1 1 480px'}}
        extra={(
          <Space wrap>
            {enrichedDetail.data && (
              <>
                <Tag color="blue">{enrichedDetail.data.pageType}</Tag>
                <Tag color={enrichedDetail.data.confidenceLevel === 'EXTRACTED' ? 'green' : 'orange'}>{enrichedDetail.data.confidenceLevel}</Tag>
              </>
            )}
            <Tag>{current.publicationStatus ?? 'NO_CONTENT'}</Tag>
            <Tag>{t('reviewTag', {status: current.reviewStatus ?? '—'})}</Tag>
            <Tag>{t('policyTag', {policy: current.publicationPolicySnapshot ?? '—'})}</Tag>
            {current.publicationErrorCode && <Tag>{t('errorTag', {code: current.publicationErrorCode})}</Tag>}
            {current.stale && <Badge status="warning" text={t('staleBadge')} />}
          </Space>
        )}
      >
        <Space orientation="vertical" size="small" style={{width: '100%'}}>
          {revisionId && (
            <Alert
              type="info"
              showIcon
              title={t('historicalTitle', {revisionId})}
              description={t('historicalDesc')}
            />
          )}
          {!canEdit && (
            <Alert
              type="info"
              showIcon
              title={t('readOnlyTitle')}
              description={t('readOnlyDesc')}
            />
          )}
          {mutationError && (
            <Alert
              type="error"
              showIcon
              title={mutationError instanceof Error ? mutationError.message : t('actionFailed')}
              description={isConflict(mutationError) ? t('conflictDesc') : undefined}
            />
          )}
          {editing ? (
            <>
              <Input
                aria-label={t('pageTitleAria')}
                value={view.title}
                maxLength={128}
                onChange={(event) => setDraft({...view, title: event.target.value})}
              />
              <Input.TextArea
                aria-label={t('markdownAria')}
                disabled={!canEdit}
                rows={16}
                value={view.markdown}
                onChange={(event) => setDraft({...view, markdown: event.target.value})}
              />
              <Select
                mode="tags"
                aria-label={t('tagsAria')}
                style={{width: '100%'}}
                value={view.tags}
                maxTagCount={20}
                onChange={(tags: string[]) => setDraft({...view, tags})}
                options={view.tags.map((tag) => ({value: tag, label: tag}))}
              />
              <Space wrap>
                <Button
                  type="primary"
                  loading={saveDraft.isPending}
                  disabled={!canEdit || saveDraft.isPending || !view.markdown.trim()}
                  onClick={() => saveDraft.mutate(view)}
                >
                  {t('saveDraft')}
                </Button>
                <Button onClick={() => setDraft(undefined)}>{t('discardChanges')}</Button>
              </Space>
            </>
          ) : (
            <Typography.Paragraph style={{whiteSpace: 'pre-wrap'}}>
              {current.markdown}
            </Typography.Paragraph>
          )}
          <Space wrap>
            <Button
              disabled={!canEdit || Boolean(revisionId) || editing}
              title={!canEdit ? t('readOnlyTooltip') : undefined}
              onClick={() => setDraft(fromPage(current))}
            >
              {t('editDraft')}
            </Button>
            <Popconfirm
              title={t('confirmPublishTitle')}
              description={t('confirmPublishDesc')}
              okText={t('confirmPublishOk')}
              onConfirm={() => publish.mutate()}
              disabled={!canWrite || !publicationFields || !current.draftRevisionId}
            >
              <Button
                type="primary"
                loading={publish.isPending}
                disabled={!canWrite || !publicationFields || !current.draftRevisionId || publish.isPending}
                title={current.draftRevisionId ? undefined : t('noDraftTooltip')}
              >
                {t('publishDirect')}
              </Button>
            </Popconfirm>
            <Popconfirm
              title={t('confirmUnpublishTitle')}
              description={t('confirmUnpublishDesc')}
              okText={t('confirmUnpublishOk')}
              onConfirm={() => unpublish.mutate()}
              disabled={!canEdit || !current.publishedRevisionId}
            >
              <Button
                danger
                loading={unpublish.isPending}
                disabled={!canEdit || !current.publishedRevisionId || unpublish.isPending}
              >
                {t('unpublishBtn')}
              </Button>
            </Popconfirm>
            {isConflict(mutationError) && (
              <Button onClick={() => void refreshPage()}>{t('refreshCompare')}</Button>
            )}
          </Space>
          <Typography.Text type="secondary">
            {t('versionFooter', {
              revision: current.revision,
              pubVersion: current.publicationVersion ?? '—',
              contentRev: current.contentRevisionId ?? '—',
            })}
          </Typography.Text>
        </Space>
      </Card>
      <Space orientation="vertical" size="middle" style={{width: 280}}>
        {enrichedDetail.data && (
          <Card title="语义属性与双向链接" size="small">
            <Space orientation="vertical" size="small" style={{width: '100%'}}>
              {canEdit && (
                <Space wrap size={6}>
                  <Select
                    size="small"
                    style={{width: 130}}
                    value={enrichedDetail.data.pageType}
                    loading={updateMetadata.isPending}
                    onChange={(nextType) => updateMetadata.mutate({
                      pageType: nextType,
                      confidenceLevel: enrichedDetail.data!.confidenceLevel,
                    })}
                    options={[
                      {value: 'RULE', label: 'RULE'},
                      {value: 'ENTITY', label: 'ENTITY'},
                      {value: 'TOPIC', label: 'TOPIC'},
                      {value: 'SOURCE_SUMMARY', label: 'SOURCE_SUMMARY'},
                      {value: 'COMPARISON', label: 'COMPARISON'},
                      {value: 'SYNTHESIS', label: 'SYNTHESIS'},
                    ]}
                  />
                  <Select
                    size="small"
                    style={{width: 112}}
                    value={enrichedDetail.data.confidenceLevel}
                    loading={updateMetadata.isPending}
                    onChange={(nextConf) => updateMetadata.mutate({
                      pageType: enrichedDetail.data!.pageType,
                      confidenceLevel: nextConf,
                    })}
                    options={[
                      {value: 'EXTRACTED', label: 'EXTRACTED'},
                      {value: 'INFERRED', label: 'INFERRED'},
                      {value: 'AMBIGUOUS', label: 'AMBIGUOUS'},
                      {value: 'UNVERIFIED', label: 'UNVERIFIED'},
                    ]}
                  />
                </Space>
              )}
              {enrichedDetail.data.securityWarnings.length > 0 && (
                <Alert type="warning" showIcon title={enrichedDetail.data.securityWarnings[0]} />
              )}
              <div>
                <Typography.Text strong style={{fontSize: 12}}>出链 [[wikilink]] ({enrichedDetail.data.wikilinks.length})</Typography.Text>
                <div style={{marginTop: 4, display: 'flex', flexWrap: 'wrap', gap: 4}}>
                  {enrichedDetail.data.wikilinks.length === 0 ? (
                    <Typography.Text type="secondary" style={{fontSize: 12}}>暂无出链</Typography.Text>
                  ) : enrichedDetail.data.wikilinks.map((wl) => (
                    wl.resolved && wl.targetPageId ? (
                      <Link key={wl.targetSlug} to={`/knowledge/${kbId}/wiki/${wl.targetPageId}`}>
                        <Tag color="blue" style={{margin: 0}}>[[{wl.label}]]</Tag>
                      </Link>
                    ) : (
                      <Tag key={wl.targetSlug} color="red" style={{margin: 0}}>断链: [[{wl.targetSlug}]]</Tag>
                    )
                  ))}
                </div>
              </div>
              <div>
                <Typography.Text strong style={{fontSize: 12}}>反向引用 Backlinks ({enrichedDetail.data.backlinks.length})</Typography.Text>
                <div style={{marginTop: 4, display: 'flex', flexDirection: 'column', gap: 4}}>
                  {enrichedDetail.data.backlinks.length === 0 ? (
                    <Typography.Text type="secondary" style={{fontSize: 12}}>暂无反向引用</Typography.Text>
                  ) : enrichedDetail.data.backlinks.map((bl) => (
                    <Link key={bl.pageId} to={`/knowledge/${kbId}/wiki/${bl.pageId}`} style={{fontSize: 12}}>
                      ← {bl.title} ({bl.pageType})
                    </Link>
                  ))}
                </div>
              </div>
            </Space>
          </Card>
        )}
        <Card title={t('sourcesTitle')} size="small">
          <List
            size="small"
            dataSource={current.sources}
            locale={{emptyText: t('emptySources')}}
            renderItem={(source) => (
              <List.Item key={`${source.documentRevisionId}:${source.chunkId}`}>
                <Space orientation="vertical" size={0}>
                  <Typography.Text>{t('sourceDocRev', {id: source.documentRevisionId})}</Typography.Text>
                  <Typography.Text type="secondary">{t('sourceChunk', {id: source.chunkId})}</Typography.Text>
                  <Typography.Text type="secondary">{`hash ${source.sourceHash.slice(0, 12)}…`}</Typography.Text>
                </Space>
              </List.Item>
            )}
          />
        </Card>
        <WikiGraphPanel kbId={kbId} pageId={pageId} />
      </Space>
    </Space>
  )
}

export const WikiPage = () => {
  const {kbId = '', pageId = ''} = useParams()
  return <WikiPageInner key={`${kbId}:${pageId}`} kbId={kbId} pageId={pageId} />
}
