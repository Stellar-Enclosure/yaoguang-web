import {
  ApartmentOutlined,
  AimOutlined,
  ArrowRightOutlined,
  BulbOutlined,
  FileTextOutlined,
  MinusOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons'
import {useQuery} from '@tanstack/react-query'
import {useEmbeddedWorkbench} from '@stellar-enclosure/stellar-enclosure-web-shared'
import {Alert, Button, Empty, Input, Select, Space, Spin, Tabs, Tag, Tooltip, Typography} from 'antd'
import {useMemo, useState} from 'react'
import {Link, useNavigate, useSearchParams} from 'react-router-dom'
import {wikiApi, type EnrichedGraphNode, type WikiGraphEdge, type WikiGraphNode} from '../../api/wiki'
import {workspaceApi} from '../../api/workspace'
import {useYaoguangPageI18n} from '../../i18n/tianshuI18n'
import './KnowledgeGraphPage.css'

const KNOWLEDGE_GRAPH_FALLBACK = {
  'zh-CN': {
    pageTitle: '知识图谱',
    selectKbPlaceholder: '选择知识库',
    centerNodePlaceholder: '聚焦中心页面（可选）',
    searchNodePlaceholder: '搜索节点标题',
    refreshBtn: '刷新',
    resetViewBtn: '适应画布',
    openWikiListBtn: '前往企业 Wiki',
    badgeOfficialPublic: '[官方公共] ',
    badgeTenant: '[本租户] ',
    statsSummary: '节点 {nodes} · 关联 {edges}',
    legendDegree: '圆内数字 = 关联度',
    legendHub: '核心枢纽节点',
    legendNormal: '普通节点',
    openShort: '打开',
    truncatedBanner: '已达到图谱输出上限，当前仅展示授权范围内的部分已发布节点。',
    emptyNoKb: '暂无可访问的知识库',
    emptyGraph: '当前知识库暂无已发布的 Wiki 节点',
    emptyGraphAction: '前往企业 Wiki 创建并发布页面',
    loadFailed: '知识图谱加载失败',
    retryBtn: '重试',
    inspectorDirectory: '全部已发布节点 ({count})',
    inspectorNodeDetail: '节点详情',
    clearSelection: '查看全部',
    openWikiPage: '打开 Wiki 页面',
    focusOneHop: '聚焦一跳邻域',
    showFullGraph: '显示整库图谱',
    outgoingTitle: '出链引用 ({count})',
    incomingTitle: '入链被引用 ({count})',
    emptyLinks: '暂无关联页面',
    noSearchMatch: '没有匹配的节点',
  },
  'en-US': {
    pageTitle: 'Knowledge Graph',
    selectKbPlaceholder: 'Select knowledge base',
    centerNodePlaceholder: 'Focus center page (optional)',
    searchNodePlaceholder: 'Search node title',
    refreshBtn: 'Refresh',
    resetViewBtn: 'Fit View',
    openWikiListBtn: 'Open Enterprise Wiki',
    badgeOfficialPublic: '[Official Public] ',
    badgeTenant: '[Tenant] ',
    statsSummary: '{nodes} Nodes · {edges} Links',
    legendDegree: 'Number = Connections',
    legendHub: 'Hub Node',
    legendNormal: 'Standard Node',
    openShort: 'Open',
    truncatedBanner: 'Graph output ceiling reached. Showing a subset of authorized published nodes.',
    emptyNoKb: 'No accessible knowledge bases',
    emptyGraph: 'No published Wiki nodes in this knowledge base',
    emptyGraphAction: 'Go to Enterprise Wiki to publish pages',
    loadFailed: 'Failed to load knowledge graph',
    retryBtn: 'Retry',
    inspectorDirectory: 'Published Nodes ({count})',
    inspectorNodeDetail: 'Node Details',
    clearSelection: 'All Nodes',
    openWikiPage: 'Open Wiki Page',
    focusOneHop: 'Focus 1-Hop',
    showFullGraph: 'Full Graph',
    outgoingTitle: 'Outgoing Links ({count})',
    incomingTitle: 'Incoming Links ({count})',
    emptyLinks: 'No linked pages',
    noSearchMatch: 'No matching nodes',
  },
} as const

interface PositionedNode {
  readonly id: string
  readonly title: string
  readonly x: number
  readonly y: number
  readonly degree: number
  readonly radius: number
}

const CANVAS_W = 880
const CANVAS_H = 560

function computeGraphLayout(
  nodes: readonly WikiGraphNode[],
  edges: readonly WikiGraphEdge[],
  centerPageId?: string,
): readonly PositionedNode[] {
  if (nodes.length === 0) return []
  const degreeMap = new Map<string, number>()
  for (const n of nodes) degreeMap.set(n.id, 0)
  for (const e of edges) {
    degreeMap.set(e.source, (degreeMap.get(e.source) ?? 0) + 1)
    degreeMap.set(e.target, (degreeMap.get(e.target) ?? 0) + 1)
  }

  const ordered = [...nodes].sort((a, b) => {
    if (centerPageId) {
      if (a.id === centerPageId) return -1
      if (b.id === centerPageId) return 1
    }
    const degDiff = (degreeMap.get(b.id) ?? 0) - (degreeMap.get(a.id) ?? 0)
    return degDiff !== 0 ? degDiff : a.title.localeCompare(b.title)
  })

  const cx = CANVAS_W / 2
  const cy = CANVAS_H / 2
  const positions = ordered.map((node, index) => {
    const degree = degreeMap.get(node.id) ?? 0
    const radius = Math.min(28, 16 + Math.min(degree, 6) * 2)
    if (ordered.length === 1) {
      return {id: node.id, title: node.title, x: cx, y: cy, degree, radius: 24}
    }
    if (index === 0 && (centerPageId || ordered.length >= 5)) {
      return {id: node.id, title: node.title, x: cx, y: cy, degree, radius: Math.max(radius, 22)}
    }
    const ringIndex = (centerPageId || ordered.length >= 5) ? index - 1 : index
    const ringCapacity = 8
    const ring = Math.floor(ringIndex / ringCapacity)
    const slotInRing = ringIndex % ringCapacity
    const itemsInThisRing = Math.min(
      ringCapacity,
      ordered.length - ((centerPageId || ordered.length >= 5) ? 1 : 0) - ring * ringCapacity,
    )
    const rX = Math.min(CANVAS_W * 0.43, 215 + ring * 124)
    const rY = Math.min(CANVAS_H * 0.40, 175 + ring * 98)
    const angle = (slotInRing / Math.max(1, itemsInThisRing)) * Math.PI * 2 - Math.PI / 2 + ring * 0.42
    return {
      id: node.id,
      title: node.title,
      x: cx + Math.cos(angle) * rX,
      y: cy + Math.sin(angle) * rY,
      degree,
      radius,
    }
  })

  return positions
}

function truncateLabel(text: string, max = 14): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}

export const KnowledgeGraphPage = () => {
  const {t} = useYaoguangPageI18n('knowledge_graph', KNOWLEDGE_GRAPH_FALLBACK)
  const {embedded} = useEmbeddedWorkbench()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  const kbIdParam = searchParams.get('kbId') ?? undefined
  const pageIdParam = searchParams.get('pageId') ?? undefined

  const [selectedKbId, setSelectedKbId] = useState<string | undefined>(kbIdParam)
  const [centerPageId, setCenterPageId] = useState<string | undefined>(pageIdParam)
  const [selectedNodeId, setSelectedNodeId] = useState<string | undefined>(pageIdParam)
  const [hoveredNodeId, setHoveredNodeId] = useState<string | undefined>()
  const [searchText, setSearchText] = useState('')
  const [signalFilter, setSignalFilter] = useState<string>('ALL')
  const [inspectorTab, setInspectorTab] = useState<string>('directory')
  const [zoom, setZoom] = useState(1)

  const kbsQuery = useQuery({
    queryKey: ['workspace', 'kbs'],
    queryFn: ({signal}) => workspaceApi.listKnowledgeBases(undefined, signal),
  })

  const kbItems = kbsQuery.data?.items ?? []
  const effectiveKbId = selectedKbId && kbItems.some((k) => k.id === selectedKbId)
    ? selectedKbId
    : kbItems[0]?.id

  const graphQuery = useQuery({
    queryKey: ['wiki', effectiveKbId, 'graph', {pageId: centerPageId}],
    queryFn: ({signal}) => wikiApi.graph(effectiveKbId!, centerPageId, 100, signal),
    enabled: Boolean(effectiveKbId),
    retry: false,
  })

  const enrichedGraphQuery = useQuery({
    queryKey: ['wiki', effectiveKbId, 'graph-enriched'],
    queryFn: ({signal}) => wikiApi.enrichedGraph(effectiveKbId!, 150, signal),
    enabled: Boolean(effectiveKbId && !centerPageId),
    retry: false,
  })

  const enrichedNodeMap = useMemo(() => {
    const map = new Map<string, EnrichedGraphNode>()
    for (const n of enrichedGraphQuery.data?.nodes ?? []) {
      map.set(n.id, n)
    }
    return map
  }, [enrichedGraphQuery.data])

  const enrichedEdgeMap = useMemo(() => {
    const map = new Map<string, {weight: number; primarySignal: string}>()
    for (const e of enrichedGraphQuery.data?.edges ?? []) {
      map.set(`${e.source}->${e.target}`, {weight: e.weight, primarySignal: e.primarySignal})
      map.set(`${e.target}->${e.source}`, {weight: e.weight, primarySignal: e.primarySignal})
    }
    return map
  }, [enrichedGraphQuery.data])

  const nodes = useMemo(() => {
    if (!centerPageId && enrichedGraphQuery.data && enrichedGraphQuery.data.nodes.length > 0) {
      return enrichedGraphQuery.data.nodes.map((n) => ({id: n.id, title: n.title}))
    }
    return graphQuery.data?.nodes ?? []
  }, [centerPageId, enrichedGraphQuery.data, graphQuery.data])

  const edges = useMemo(() => {
    if (!centerPageId && enrichedGraphQuery.data && enrichedGraphQuery.data.edges.length > 0) {
      return enrichedGraphQuery.data.edges
        .filter((e) => signalFilter === 'ALL' || e.primarySignal === signalFilter)
        .map((e) => ({source: e.source, target: e.target}))
    }
    return graphQuery.data?.edges ?? []
  }, [centerPageId, enrichedGraphQuery.data, graphQuery.data, signalFilter])
  const positioned = useMemo(
    () => computeGraphLayout(nodes, edges, centerPageId),
    [nodes, edges, centerPageId],
  )
  const nodeById = useMemo(
    () => new Map(positioned.map((n) => [n.id, n])),
    [positioned],
  )
  const maxDegree = useMemo(
    () => positioned.reduce((max, n) => Math.max(max, n.degree), 0),
    [positioned],
  )

  const needle = searchText.trim().toLowerCase()
  const matchedIds = useMemo(() => {
    if (!needle) return null
    return new Set(nodes.filter((n) => n.title.toLowerCase().includes(needle)).map((n) => n.id))
  }, [nodes, needle])

  const activeFocusId = hoveredNodeId ?? selectedNodeId
  const neighborSet = useMemo(() => {
    if (!activeFocusId) return null
    const set = new Set<string>([activeFocusId])
    for (const e of edges) {
      if (e.source === activeFocusId) set.add(e.target)
      if (e.target === activeFocusId) set.add(e.source)
    }
    return set
  }, [activeFocusId, edges])

  const selectedNode = selectedNodeId ? nodeById.get(selectedNodeId) : undefined
  const outgoingNodes = useMemo(() => {
    if (!selectedNode) return []
    return edges
      .filter((e) => e.source === selectedNode.id)
      .map((e) => nodeById.get(e.target))
      .filter((n): n is PositionedNode => Boolean(n))
  }, [selectedNode, edges, nodeById])

  const incomingNodes = useMemo(() => {
    if (!selectedNode) return []
    return edges
      .filter((e) => e.target === selectedNode.id)
      .map((e) => nodeById.get(e.source))
      .filter((n): n is PositionedNode => Boolean(n))
  }, [selectedNode, edges, nodeById])

  const filteredDirectory = useMemo(() => {
    if (!needle) return positioned
    return positioned.filter((n) => n.title.toLowerCase().includes(needle))
  }, [positioned, needle])

  const handleSelectKb = (nextKbId: string) => {
    setSelectedKbId(nextKbId)
    setCenterPageId(undefined)
    setSelectedNodeId(undefined)
    setSearchParams({kbId: nextKbId}, {replace: true})
  }

  const handleSetCenter = (nextPageId?: string) => {
    setCenterPageId(nextPageId)
    if (nextPageId) setSelectedNodeId(nextPageId)
    if (effectiveKbId) {
      const next: Record<string, string> = {kbId: effectiveKbId}
      if (nextPageId) next.pageId = nextPageId
      setSearchParams(next, {replace: true})
    }
  }

  return (
    <div className="yg-graph-page">
      {!embedded && (
        <Typography.Title level={4} style={{marginTop: 0, marginBottom: 0}}>
          {t('pageTitle')}
        </Typography.Title>
      )}

      {/* 顶部控制栏（面块分层，清晰主次操作） */}
      <div className="yg-graph-toolbar">
        <Space wrap size={10}>
          <Select
            style={{minWidth: 260}}
            placeholder={t('selectKbPlaceholder')}
            value={effectiveKbId}
            loading={kbsQuery.isLoading}
            onChange={handleSelectKb}
            options={kbItems.map((kb) => {
              const prefix = kb.kbScope === 'PLATFORM_PUBLIC' || kb.officialPublic
                ? t('badgeOfficialPublic')
                : t('badgeTenant')
              return {value: kb.id, label: `${prefix}${kb.name}`}
            })}
          />
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            style={{minWidth: 200}}
            placeholder={t('centerNodePlaceholder')}
            value={centerPageId}
            disabled={!effectiveKbId || nodes.length === 0}
            onChange={(val) => handleSetCenter(val)}
            options={nodes.map((n) => ({value: n.id, label: n.title}))}
          />
          <Input
            allowClear
            prefix={<SearchOutlined style={{color: '#4B5B73'}} />}
            placeholder={t('searchNodePlaceholder')}
            style={{width: 180}}
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
          />
          {!centerPageId && (enrichedGraphQuery.data?.edges.length ?? 0) > 0 && (
            <Select
              style={{width: 170}}
              value={signalFilter}
              onChange={setSignalFilter}
              options={[
                {value: 'ALL', label: '全部信号 (4信号)'},
                {value: 'SOURCE_OVERLAP', label: '来源重叠 (×4.0)'},
                {value: 'DIRECT_LINK', label: '双向链接 (×3.0)'},
                {value: 'ADAMIC_ADAR', label: '共同邻居 (×1.5)'},
                {value: 'TYPE_AFFINITY', label: '类型亲和 (×1.0)'},
              ]}
            />
          )}
        </Space>

        <Space wrap size={10}>
          <span className="yg-graph-stats">
            {t('statsSummary', {nodes: nodes.length, edges: edges.length})}
          </span>
          <Button
            icon={<ReloadOutlined />}
            disabled={!effectiveKbId}
            loading={graphQuery.isFetching}
            onClick={() => void graphQuery.refetch()}
          >
            {t('refreshBtn')}
          </Button>
          <Button
            type="primary"
            icon={<FileTextOutlined />}
            disabled={!effectiveKbId}
            onClick={() => navigate(effectiveKbId ? `/wiki?kbId=${encodeURIComponent(effectiveKbId)}` : '/wiki')}
          >
            {t('openWikiListBtn')}
          </Button>
        </Space>
      </div>

      {graphQuery.data?.truncated && (
        <Alert type="warning" showIcon title={t('truncatedBanner')} />
      )}

      {/* 主体：左图谱画布 + 右节点检视面板 */}
      <div
        style={{
          flex: '1 1 0%',
          minHeight: 0,
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr) 300px',
          gap: 12,
        }}
      >
        <div
          style={{
            position: 'relative',
            minHeight: 380,
            background: '#FFFFFF',
            borderRadius: 10,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {/* 缩放工具与图例浮层 */}
          {nodes.length > 0 && (
            <>
              <div
                style={{
                  position: 'absolute',
                  top: 12,
                  right: 12,
                  zIndex: 5,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: 4,
                  borderRadius: 8,
                  background: 'rgba(255,255,255,0.94)',
                  boxShadow: '0 2px 8px rgba(24,37,60,0.06)',
                }}
              >
                <Button size="small" type="text" icon={<MinusOutlined />} onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.15).toFixed(2)))} />
                <Typography.Text style={{fontSize: 12, minWidth: 40, textAlign: 'center', fontVariantNumeric: 'tabular-nums'}}>
                  {Math.round(zoom * 100)}%
                </Typography.Text>
                <Button size="small" type="text" icon={<PlusOutlined />} onClick={() => setZoom((z) => Math.min(1.8, +(z + 0.15).toFixed(2)))} />
                <Tooltip title={t('resetViewBtn')}>
                  <Button size="small" type="text" icon={<AimOutlined />} onClick={() => setZoom(1)} />
                </Tooltip>
              </div>
              <div className="yg-graph-legend">
                <span className="yg-graph-legend-item">
                  <span className="yg-graph-legend-dot" style={{background: '#DCE7FD', border: '1.5px solid #315ACB'}} />
                  <span>{t('legendHub')}</span>
                </span>
                <span className="yg-graph-legend-item">
                  <span className="yg-graph-legend-dot" style={{background: '#FFFFFF', border: '1.5px solid #7C95C9'}} />
                  <span>{t('legendNormal')}</span>
                </span>
                <span>·</span>
                <span>{t('legendDegree')}</span>
              </div>
            </>
          )}

          {kbsQuery.isLoading || (Boolean(effectiveKbId) && graphQuery.isLoading) ? (
            <div style={{flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
              <Spin />
            </div>
          ) : !effectiveKbId ? (
            <div style={{flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
              <Empty description={t('emptyNoKb')} />
            </div>
          ) : graphQuery.isError ? (
            <div style={{flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24}}>
              <Alert
                type="error"
                showIcon
                style={{maxWidth: 460}}
                title={t('loadFailed')}
                description={graphQuery.error instanceof Error ? graphQuery.error.message : undefined}
                action={(
                  <Button size="small" type="primary" onClick={() => void graphQuery.refetch()}>
                    {t('retryBtn')}
                  </Button>
                )}
              />
            </div>
          ) : nodes.length === 0 ? (
            <div style={{flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24}}>
              <Empty description={t('emptyGraph')} />
              <Button
                type="primary"
                onClick={() => navigate(`/wiki?kbId=${encodeURIComponent(effectiveKbId)}`)}
              >
                {t('emptyGraphAction')}
              </Button>
            </div>
          ) : (
            <div
              style={{
                flex: 1,
                width: '100%',
                height: '100%',
                overflow: 'auto',
                backgroundImage: 'radial-gradient(#DCE3EF 1px, transparent 1px)',
                backgroundSize: '20px 20px',
                backgroundColor: '#FAFBFD',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <svg
                viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}
                style={{
                  width: `${Math.round(100 * zoom)}%`,
                  height: `${Math.round(100 * zoom)}%`,
                  minWidth: Math.round(CANVAS_W * Math.min(1, zoom)),
                  minHeight: Math.round(CANVAS_H * Math.min(1, zoom)),
                  display: 'block',
                }}
                role="img"
                aria-label={t('pageTitle')}
              >
                <defs>
                  <marker id="yg-arrow" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
                    <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#6E84A3" />
                  </marker>
                  <marker id="yg-arrow-active" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                    <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#315ACB" />
                  </marker>
                </defs>

                {/* 有向边 */}
                {edges.map((edge) => {
                  const src = nodeById.get(edge.source)
                  const dst = nodeById.get(edge.target)
                  if (!src || !dst) return null
                  const dx = dst.x - src.x
                  const dy = dst.y - src.y
                  const dist = Math.max(1, Math.hypot(dx, dy))
                  const startX = src.x + (dx / dist) * (src.radius + 4)
                  const startY = src.y + (dy / dist) * (src.radius + 4)
                  const endX = dst.x - (dx / dist) * (dst.radius + 9)
                  const endY = dst.y - (dy / dist) * (dst.radius + 9)
                  const curveOffset = Math.min(36, dist * 0.14)
                  const midX = (startX + endX) / 2 - (dy / dist) * curveOffset
                  const midY = (startY + endY) / 2 + (dx / dist) * curveOffset
                  const isHighlighted = activeFocusId === edge.source || activeFocusId === edge.target
                  const isDimmed = Boolean(activeFocusId) && !isHighlighted
                  const edgeMeta = enrichedEdgeMap.get(`${edge.source}->${edge.target}`)
                  const baseWidth = edgeMeta ? Math.min(4.2, 1.2 + edgeMeta.weight * 0.32) : 1.55
                  return (
                    <path
                      key={`${edge.source}->${edge.target}`}
                      d={`M ${startX} ${startY} Q ${midX} ${midY} ${endX} ${endY}`}
                      fill="none"
                      stroke={isHighlighted ? '#315ACB' : '#8FA3C0'}
                      strokeWidth={isHighlighted ? Math.max(2.4, baseWidth + 0.6) : baseWidth}
                      strokeOpacity={isDimmed ? 0.18 : 0.92}
                      markerEnd={isHighlighted ? 'url(#yg-arrow-active)' : 'url(#yg-arrow)'}
                    />
                  )
                })}

                {/* 节点圆环层 */}
                {positioned.map((node) => {
                  const isSelected = selectedNodeId === node.id
                  const isCenter = centerPageId === node.id
                  const isHovered = hoveredNodeId === node.id
                  const isHub = maxDegree >= 2 && node.degree === maxDegree
                  const isSearchHit = matchedIds ? matchedIds.has(node.id) : true
                  const isInFocus = !neighborSet || neighborSet.has(node.id)
                  const dimmed = !isSearchHit || !isInFocus
                  const enriched = enrichedNodeMap.get(node.id)
                  const commColor = enriched?.communityColor

                  const fill = isSelected || isCenter
                    ? (commColor ?? '#315ACB')
                    : commColor
                      ? `${commColor}1E`
                      : (isHub ? '#E6EEFD' : '#FFFFFF')
                  const stroke = isSelected || isCenter
                    ? (commColor ?? '#2447B8')
                    : (commColor ?? (isHub ? '#315ACB' : '#7C95C9'))
                  const numFill = isSelected || isCenter ? '#FFFFFF' : (commColor ?? (isHub ? '#2447B8' : '#334155'))

                  return (
                    <g
                      key={node.id}
                      transform={`translate(${node.x}, ${node.y})`}
                      style={{cursor: 'pointer', opacity: dimmed ? 0.25 : 1, transition: 'opacity 0.16s ease'}}
                      onClick={() => setSelectedNodeId(node.id)}
                      onMouseEnter={() => setHoveredNodeId(node.id)}
                      onMouseLeave={() => setHoveredNodeId(undefined)}
                    >
                      {(isSelected || isHovered || isCenter) && (
                        <circle
                          r={node.radius + 7}
                          fill={isSelected ? 'rgba(49,90,203,0.16)' : 'rgba(49,90,203,0.09)'}
                        />
                      )}
                      <circle
                        r={node.radius}
                        fill={fill}
                        stroke={stroke}
                        strokeWidth={isSelected || isCenter ? 2.5 : isHub ? 2.1 : 1.6}
                      />
                      <text
                        y={4}
                        textAnchor="middle"
                        fontSize={11.5}
                        fontWeight={600}
                        fill={numFill}
                        style={{pointerEvents: 'none', userSelect: 'none'}}
                      >
                        {node.degree}
                      </text>
                    </g>
                  )
                })}

                {/* 节点标题护套层（始终位于最顶层且不透明底，彻底消除连线穿字） */}
                {positioned.map((node) => {
                  const isSelected = selectedNodeId === node.id
                  const isSearchHit = matchedIds ? matchedIds.has(node.id) : true
                  const isInFocus = !neighborSet || neighborSet.has(node.id)
                  const dimmed = !isSearchHit || !isInFocus
                  const label = truncateLabel(node.title, 16)
                  const boxWidth = Math.min(168, Math.max(58, label.length * 12 + 18))
                  return (
                    <g
                      key={`lbl-${node.id}`}
                      transform={`translate(${node.x}, ${node.y + node.radius + 6})`}
                      style={{cursor: 'pointer', opacity: dimmed ? 0.25 : 1, transition: 'opacity 0.16s ease'}}
                      onClick={() => setSelectedNodeId(node.id)}
                      onMouseEnter={() => setHoveredNodeId(node.id)}
                      onMouseLeave={() => setHoveredNodeId(undefined)}
                    >
                      <rect
                        x={-boxWidth / 2}
                        y={0}
                        width={boxWidth}
                        height={22}
                        rx={6}
                        fill="#FAFBFD"
                        stroke={isSelected ? '#C5D6FA' : '#FAFBFD'}
                        strokeWidth={1}
                      />
                      <text
                        y={15}
                        textAnchor="middle"
                        fontSize={12}
                        fontWeight={isSelected ? 600 : 500}
                        fill={isSelected ? '#2447B8' : '#18253C'}
                        style={{pointerEvents: 'none', userSelect: 'none'}}
                      >
                        {label}
                      </text>
                    </g>
                  )
                })}
              </svg>
            </div>
          )}
        </div>

        {/* 右侧节点检视 / 目录栏（面块分层，无框套框） */}
        <div
          style={{
            minHeight: 0,
            background: '#FFFFFF',
            borderRadius: 10,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              padding: '12px 14px',
              borderBottom: '1px solid #EEF2F7',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
            }}
          >
            <Space size={6}>
              <ApartmentOutlined style={{color: '#315ACB'}} />
              <Typography.Text strong style={{fontSize: 13}}>
                {selectedNode
                  ? t('inspectorNodeDetail')
                  : t('inspectorDirectory', {count: filteredDirectory.length})}
              </Typography.Text>
            </Space>
            {selectedNode && (
              <Button size="small" type="link" onClick={() => setSelectedNodeId(undefined)} style={{padding: 0}}>
                {t('clearSelection')}
              </Button>
            )}
          </div>

          <div style={{flex: 1, minHeight: 0, overflowY: 'auto', padding: 14}}>
            {selectedNode ? (
              <Space orientation="vertical" size={14} style={{width: '100%'}}>
                <div>
                  <Typography.Title level={5} style={{marginTop: 0, marginBottom: 10}}>
                    {selectedNode.title}
                  </Typography.Title>
                  <Space wrap size={8}>
                    <Button
                      type="primary"
                      size="small"
                      icon={<ArrowRightOutlined />}
                      onClick={() => navigate(`/knowledge/${effectiveKbId}/wiki/${selectedNode.id}`)}
                    >
                      {t('openWikiPage')}
                    </Button>
                    {centerPageId === selectedNode.id ? (
                      <Button size="small" onClick={() => handleSetCenter(undefined)}>
                        {t('showFullGraph')}
                      </Button>
                    ) : (
                      <Button size="small" onClick={() => handleSetCenter(selectedNode.id)}>
                        {t('focusOneHop')}
                      </Button>
                    )}
                  </Space>
                </div>

                <div>
                  <Typography.Text type="secondary" style={{fontSize: 12, display: 'block', marginBottom: 6}}>
                    {t('outgoingTitle', {count: outgoingNodes.length})}
                  </Typography.Text>
                  {outgoingNodes.length === 0 ? (
                    <Typography.Text type="secondary" style={{fontSize: 12}}>{t('emptyLinks')}</Typography.Text>
                  ) : (
                    <Space orientation="vertical" size={6} style={{width: '100%'}}>
                      {outgoingNodes.map((target) => (
                        <Button
                          key={target.id}
                          block
                          size="small"
                          style={{textAlign: 'left', justifyContent: 'space-between', display: 'flex'}}
                          onClick={() => setSelectedNodeId(target.id)}
                        >
                          <span style={{overflow: 'hidden', textOverflow: 'ellipsis'}}>{target.title}</span>
                          <span style={{color: '#94A3B8'}}>→</span>
                        </Button>
                      ))}
                    </Space>
                  )}
                </div>

                <div>
                  <Typography.Text type="secondary" style={{fontSize: 12, display: 'block', marginBottom: 6}}>
                    {t('incomingTitle', {count: incomingNodes.length})}
                  </Typography.Text>
                  {incomingNodes.length === 0 ? (
                    <Typography.Text type="secondary" style={{fontSize: 12}}>{t('emptyLinks')}</Typography.Text>
                  ) : (
                    <Space orientation="vertical" size={6} style={{width: '100%'}}>
                      {incomingNodes.map((src) => (
                        <Button
                          key={src.id}
                          block
                          size="small"
                          style={{textAlign: 'left', justifyContent: 'space-between', display: 'flex'}}
                          onClick={() => setSelectedNodeId(src.id)}
                        >
                          <span style={{overflow: 'hidden', textOverflow: 'ellipsis'}}>{src.title}</span>
                          <span style={{color: '#94A3B8'}}>←</span>
                        </Button>
                      ))}
                    </Space>
                  )}
                </div>
              </Space>
            ) : filteredDirectory.length === 0 ? (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={needle ? t('noSearchMatch') : t('emptyGraph')} />
            ) : (
              <Tabs
                size="small"
                activeKey={inspectorTab}
                onChange={setInspectorTab}
                items={[
                  {
                    key: 'directory',
                    label: `节点 (${filteredDirectory.length})`,
                    children: (
                      <Space orientation="vertical" size={6} style={{width: '100%'}}>
                        {filteredDirectory.map((node) => {
                          const meta = enrichedNodeMap.get(node.id)
                          return (
                            <div
                              key={node.id}
                              className={`yg-graph-dir-row ${hoveredNodeId === node.id ? 'is-active' : ''}`}
                              onMouseEnter={() => setHoveredNodeId(node.id)}
                              onMouseLeave={() => setHoveredNodeId(undefined)}
                            >
                              <Button
                                type="link"
                                size="small"
                                style={{padding: 0, textAlign: 'left', flex: 1, minWidth: 0, justifyContent: 'flex-start', color: '#18253C'}}
                                onClick={() => setSelectedNodeId(node.id)}
                              >
                                <span style={{display: 'inline-flex', alignItems: 'center', gap: 6, maxWidth: '100%'}}>
                                  {meta && <span style={{width: 8, height: 8, borderRadius: '50%', background: meta.communityColor, flexShrink: 0}} />}
                                  <span style={{overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 500}}>
                                    {node.title}
                                  </span>
                                </span>
                              </Button>
                              <Space size={8} style={{flexShrink: 0}}>
                                <span style={{fontSize: 12, color: '#4B5B73', fontVariantNumeric: 'tabular-nums'}}>
                                  {node.degree}
                                </span>
                                <Link to={`/knowledge/${effectiveKbId}/wiki/${node.id}`} style={{fontSize: 12, color: '#315ACB'}}>
                                  {t('openShort')}
                                </Link>
                              </Space>
                            </div>
                          )
                        })}
                      </Space>
                    ),
                  },
                  {
                    key: 'communities',
                    label: `社区 (${enrichedGraphQuery.data?.communities.length ?? 0})`,
                    children: (
                      <Space orientation="vertical" size={8} style={{width: '100%'}}>
                        {(enrichedGraphQuery.data?.communities ?? []).length === 0 ? (
                          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无社区聚类" />
                        ) : (enrichedGraphQuery.data?.communities ?? []).map((comm) => (
                          <div
                            key={comm.communityId}
                            style={{padding: 10, borderRadius: 8, background: '#FAFBFD', border: '1px solid #EEF2F7', cursor: 'pointer'}}
                            onClick={() => setSelectedNodeId(comm.coreNodeId)}
                          >
                            <Space style={{width: '100%', justifyContent: 'space-between'}}>
                              <Space size={6}>
                                <span style={{width: 10, height: 10, borderRadius: '50%', background: comm.color, display: 'inline-block'}} />
                                <Typography.Text strong style={{fontSize: 12}}>{comm.coreNodeTitle}</Typography.Text>
                              </Space>
                              <Tag color={comm.sparse ? 'orange' : 'blue'} style={{margin: 0}}>
                                {comm.memberCount} 页 · 内聚 {comm.cohesion}
                              </Tag>
                            </Space>
                          </div>
                        ))}
                      </Space>
                    ),
                  },
                  {
                    key: 'insights',
                    label: (
                      <span>
                        <BulbOutlined /> 洞察 ({(enrichedGraphQuery.data?.surprisingLinks.length ?? 0) + (enrichedGraphQuery.data?.knowledgeGaps.length ?? 0) + (enrichedGraphQuery.data?.bridgeHubs.length ?? 0)})
                      </span>
                    ),
                    children: (
                      <Space orientation="vertical" size={8} style={{width: '100%'}}>
                        {[
                          ...(enrichedGraphQuery.data?.surprisingLinks ?? []),
                          ...(enrichedGraphQuery.data?.bridgeHubs ?? []),
                          ...(enrichedGraphQuery.data?.knowledgeGaps ?? []),
                        ].map((ins, idx) => (
                          <div
                            key={`${ins.category}-${idx}`}
                            style={{padding: 10, borderRadius: 8, background: '#FAFBFD', border: '1px solid #EEF2F7', cursor: 'pointer'}}
                            onClick={() => {
                              if (ins.nodeIds[0]) setSelectedNodeId(ins.nodeIds[0])
                            }}
                          >
                            <Space wrap size={4} style={{marginBottom: 4}}>
                              <Tag color={ins.category === 'SURPRISING_LINK' ? 'purple' : ins.category === 'BRIDGE_HUB' ? 'blue' : 'orange'} style={{margin: 0}}>
                                {ins.category}
                              </Tag>
                              <Typography.Text strong style={{fontSize: 12}}>{ins.title}</Typography.Text>
                            </Space>
                            <Typography.Paragraph type="secondary" style={{fontSize: 12, marginBottom: 0}}>
                              {ins.description}
                            </Typography.Paragraph>
                          </div>
                        ))}
                      </Space>
                    ),
                  },
                ]}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
