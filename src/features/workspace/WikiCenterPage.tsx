import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query'
import {useEmbeddedWorkbench} from '@stellar-enclosure/stellar-enclosure-web-shared'
import {Alert, Button, Card, Empty, Form, Input, Modal, Select, Space, Table, Tabs, Tag, Typography} from 'antd'
import {useState} from 'react'
import {Link, useNavigate} from 'react-router-dom'
import {wikiApi} from '../../api/wiki'
import {workspaceApi} from '../../api/workspace'
import {WikiGraphPanel} from '../wiki/WikiGraphPanel'

export const WikiCenterPage = () => {
  const {embedded} = useEmbeddedWorkbench()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [selectedKbId, setSelectedKbId] = useState<string>()
  const [search, setSearch] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [form] = Form.useForm<{title: string; slug?: string; categoryId?: string; tags?: string[]; markdown?: string}>()

  const kbsQuery = useQuery({
    queryKey: ['workspace', 'kbs'],
    queryFn: ({signal}) => workspaceApi.listKnowledgeBases(undefined, signal),
  })
  const categoriesQuery = useQuery({
    queryKey: ['workspace', 'categories'],
    queryFn: ({signal}) => workspaceApi.listCategories(signal),
  })

  const kbItems = kbsQuery.data?.items ?? []
  const effectiveKbId = selectedKbId && kbItems.some((k) => k.id === selectedKbId) ? selectedKbId : kbItems[0]?.id

  const pagesQuery = useQuery({
    queryKey: ['wiki', effectiveKbId, 'pages', {includeDraft: true, search}],
    queryFn: ({signal}) => wikiApi.pages(effectiveKbId!, {includeDraft: true, search: search || undefined}, signal),
    enabled: Boolean(effectiveKbId),
  })

  const createWiki = useMutation({
    mutationFn: (values: {title: string; slug?: string; categoryId?: string; tags?: string[]; markdown?: string}) =>
      workspaceApi.createManualWikiPage(effectiveKbId!, values),
    onSuccess: async (created) => {
      setCreateOpen(false)
      form.resetFields()
      await queryClient.invalidateQueries({queryKey: ['wiki', effectiveKbId]})
      navigate(`/knowledge/${effectiveKbId}/wiki/${created.id}`)
    },
  })

  return (
    <Space direction="vertical" size="middle" style={{width: '100%'}}>
      {!embedded && <Typography.Title level={4} style={{margin: 0}}>Wiki 与知识图谱</Typography.Title>}
      <Card
        title="专题 Wiki 中心"
        extra={(
          <Space wrap>
            <Select
              style={{minWidth: 220}}
              placeholder="选择知识库"
              value={effectiveKbId}
              onChange={(v) => setSelectedKbId(v)}
              options={kbItems.map((kb) => ({value: kb.id, label: kb.name}))}
            />
            <Input.Search
              allowClear
              placeholder="按标题或 slug 搜索"
              style={{width: 220}}
              onSearch={setSearch}
              onChange={(e) => setSearch(e.target.value)}
            />
            <Button type="primary" disabled={!effectiveKbId} onClick={() => setCreateOpen(true)}>
              手动新建 Wiki
            </Button>
          </Space>
        )}
      >
        {!effectiveKbId ? (
          <Empty description="暂无可访问的知识库，请先在「知识库工作区」新建或获取授权" />
        ) : (
          <Tabs
            items={[
              {
                key: 'list',
                label: `Wiki 页面目录 (${pagesQuery.data?.total ?? 0})`,
                children: (
                  <Table
                    rowKey="id"
                    loading={pagesQuery.isLoading}
                    dataSource={pagesQuery.data?.items ?? []}
                    pagination={false}
                    locale={{emptyText: '该知识库暂无 Wiki 页面，点击「手动新建 Wiki」或到知识库工作区基于文档由 AI 生成'}}
                    columns={[
                      {
                        title: '标题',
                        dataIndex: 'title',
                        render: (v: string, r) => <Link to={`/knowledge/${effectiveKbId}/wiki/${r.id}`}>{v}</Link>,
                      },
                      {title: '逻辑地址 (slug)', dataIndex: 'slug'},
                      {
                        title: '发布状态',
                        dataIndex: 'publicationStatus',
                        render: (v: string | null) => <Tag color={v === 'PUBLISHED' ? 'green' : 'default'}>{v ?? 'DRAFT'}</Tag>,
                      },
                      {
                        title: '来源状态',
                        dataIndex: 'stale',
                        render: (v: boolean) => (v ? <Tag color="orange">来源已变化</Tag> : <Tag color="blue">来源有效</Tag>),
                      },
                      {
                        title: '操作',
                        width: 120,
                        render: (_, r) => <Link to={`/knowledge/${effectiveKbId}/wiki/${r.id}`}>进入编辑/查看</Link>,
                      },
                    ]}
                  />
                ),
              },
              {
                key: 'graph',
                label: '知识双链图谱',
                children: <WikiGraphPanel kbId={effectiveKbId} />,
              },
            ]}
          />
        )}
      </Card>

      <Modal
        open={createOpen}
        title="手动新建 Wiki 页面"
        width={680}
        onCancel={() => setCreateOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={createWiki.isPending}
        destroyOnHidden
      >
        {createWiki.isError && (
          <Alert type="error" showIcon style={{marginBottom: 12}} title={createWiki.error instanceof Error ? createWiki.error.message : '新建失败'} />
        )}
        <Form form={form} layout="vertical" onFinish={(values) => createWiki.mutate(values)}>
          <Form.Item name="title" label="Wiki 标题" rules={[{required: true, message: '请输入标题'}]}>
            <Input placeholder="例如：星垣平台微服务发布规范" maxLength={128} />
          </Form.Item>
          <Space style={{width: '100%'}} wrap>
            <Form.Item name="slug" label="逻辑地址 slug（可选）" style={{minWidth: 240}}>
              <Input placeholder="例如：release-standard" maxLength={64} />
            </Form.Item>
            <Form.Item name="categoryId" label="所属分类" style={{minWidth: 220}}>
              <Select
                allowClear
                placeholder="选择知识分类"
                options={(categoriesQuery.data?.items ?? []).map((c) => ({value: c.id, label: c.name}))}
              />
            </Form.Item>
          </Space>
          <Form.Item name="tags" label="标签">
            <Select mode="tags" placeholder="输入标签按回车" />
          </Form.Item>
          <Form.Item name="markdown" label="初始 Markdown 正文">
            <Input.TextArea rows={10} placeholder="# 背景说明&#10;&#10;在这里编写专题 Wiki 内容..." />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  )
}
