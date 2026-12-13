import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query'
import {Alert, Button, Modal, Radio, Select, Space, Table, Tag, Typography} from 'antd'
import {useMemo, useState} from 'react'
import {
  workspaceApi,
  type PermissionLevel,
  type PrincipalType,
  type WorkspaceAclEntry,
} from '../../api/workspace'

export interface AclModalProps {
  readonly open: boolean
  readonly kbId: string
  readonly resourceType: 'KB' | 'FOLDER' | 'DOCUMENT'
  readonly resourceId: string
  readonly resourceName: string
  readonly onClose: () => void
  readonly onSaved?: () => void
}

const PRINCIPAL_TYPE_LABELS: Readonly<Record<PrincipalType, string>> = {
  TENANT_ALL: '全租户公开',
  ORG: '指定组织',
  ORG_AND_SUB: '组织及下级',
  DEPT: '指定部门',
  DEPT_AND_SUB: '部门及下级',
  ROLE: '天权角色',
  USER: '指定人员',
}

const PERMISSION_LABELS: Readonly<Record<PermissionLevel, string>> = {
  READER: '只读 / 允许 RAG 检索',
  EDITOR: '可编辑（上传/写文本）',
  MANAGER: '管理员（含权限分配）',
}

export const AclModal = ({
  open,
  kbId,
  resourceType,
  resourceId,
  resourceName,
  onClose,
  onSaved,
}: AclModalProps) => {
  const queryClient = useQueryClient()
  const [draftAccessMode, setDraftAccessMode] = useState<string | null>(null)
  const [draftEntries, setDraftEntries] = useState<WorkspaceAclEntry[] | null>(null)
  const [draftType, setDraftType] = useState<PrincipalType>('DEPT_AND_SUB')
  const [draftId, setDraftId] = useState<string>('')
  const [draftLevel, setDraftLevel] = useState<PermissionLevel>('READER')

  const aclQuery = useQuery({
    queryKey: ['workspace', 'acl', kbId, resourceType, resourceId],
    queryFn: ({signal}) => workspaceApi.getAcl(kbId, resourceType, resourceId, signal),
    enabled: open && Boolean(kbId && resourceId),
  })

  const principalsQuery = useQuery({
    queryKey: ['workspace', 'acl-principals'],
    queryFn: ({signal}) => workspaceApi.aclPrincipals(signal),
    enabled: open,
    staleTime: 60_000,
  })

  const accessMode = draftAccessMode ?? aclQuery.data?.accessMode ?? (resourceType === 'KB' ? 'PRIVATE' : 'INHERIT')
  const entries: readonly WorkspaceAclEntry[] = draftEntries ?? aclQuery.data?.entries ?? []

  const principalOptions = useMemo(() => {
    const p = principalsQuery.data
    if (!p) return []
    switch (draftType) {
      case 'TENANT_ALL':
        return [{value: 'ALL', label: '全租户所有成员'}]
      case 'ORG':
      case 'ORG_AND_SUB':
        return p.orgs.map((o) => ({value: String(o.id), label: `${o.name} (${o.code})`}))
      case 'DEPT':
      case 'DEPT_AND_SUB':
        return p.depts.map((d) => ({value: String(d.id), label: `${d.name} (${d.code})`}))
      case 'ROLE':
        return p.roles.map((r) => ({value: r.code, label: `${r.name} (${r.code})`}))
      case 'USER':
        return p.users.map((u) => ({value: u.username, label: `${u.realName} (${u.username})`}))
      default:
        return []
    }
  }, [draftType, principalsQuery.data])

  const save = useMutation({
    mutationFn: () => workspaceApi.replaceAcl(kbId, {
      resourceType,
      resourceId,
      accessMode,
      entries,
    }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({queryKey: ['workspace', 'acl', kbId, resourceType, resourceId]}),
        queryClient.invalidateQueries({queryKey: ['workspace', 'folders', kbId]}),
        queryClient.invalidateQueries({queryKey: ['workspace', 'documents', kbId]}),
        queryClient.invalidateQueries({queryKey: ['workspace', 'kbs']}),
      ])
      onSaved?.()
      setDraftAccessMode(null)
      setDraftEntries(null)
      onClose()
    },
  })

  const handleClose = () => {
    setDraftAccessMode(null)
    setDraftEntries(null)
    onClose()
  }

  const addEntry = () => {
    const targetId = draftType === 'TENANT_ALL' ? 'ALL' : draftId.trim()
    if (!targetId) return
    const opt = principalOptions.find((o) => o.value === targetId)
    const name = opt?.label ?? targetId
    const filtered = entries.filter((item) => !(item.principalType === draftType && item.principalId === targetId))
    setDraftEntries([...filtered, {principalType: draftType, principalId: targetId, principalName: name, permissionLevel: draftLevel}])
    setDraftId('')
  }

  const canManage = aclQuery.data?.canManage ?? false

  return (
    <Modal
      open={open}
      title={`数据权限配置 · ${resourceName}`}
      width={720}
      onCancel={handleClose}
      onOk={() => save.mutate()}
      okText="保存数据权限"
      confirmLoading={save.isPending}
      okButtonProps={{disabled: !canManage || aclQuery.isLoading}}
      destroyOnHidden
    >
      <Space direction="vertical" size="middle" style={{width: '100%'}}>
        <Alert
          type="info"
          showIcon
          title="三层数据权限同时作用于目录树、列表、原文查看与 bge-m3 向量检索"
          description={
            resourceType === 'KB'
              ? '设为「机密隔离」时，除平台超管与库所有者外，将阻断常规组织 RBAC3 透传，仅允许下方显式授权名单访问与 RAG 检索。'
              : '设为「机密隔离（阻断继承）」时，该节点及其子文档不再继承父目录权限，也阻断常规组织数据范围穿透，仅下方名单可见。'
          }
        />

        {save.isError && (
          <Alert type="error" showIcon title={save.error instanceof Error ? save.error.message : '保存权限失败'} />
        )}

        <div>
          <Typography.Text strong style={{display: 'block', marginBottom: 8}}>访问策略模式</Typography.Text>
          <Radio.Group
            disabled={!canManage}
            value={accessMode}
            onChange={(e) => setDraftAccessMode(String(e.target.value))}
          >
            {resourceType === 'KB' ? (
              <Space direction="vertical">
                <Radio value="PRIVATE">按组织 RBAC3 数据范围 + 下方共享名单</Radio>
                <Radio value="PUBLIC_TENANT">全租户公开只读（全员可查阅与 RAG 问答）</Radio>
                <Radio value="RESTRICTED">机密隔离（阻断组织范围穿透，仅下方授权名单可见）</Radio>
              </Space>
            ) : (
              <Space direction="vertical">
                <Radio value="INHERIT">继承上级目录/知识库权限 + 叠加下方名单</Radio>
                <Radio value="PUBLIC_TENANT">全租户公开只读（单独向全员开放此目录/文档）</Radio>
                <Radio value="RESTRICTED">机密隔离（阻断父级继承与组织穿透，仅下方名单可见）</Radio>
              </Space>
            )}
          </Radio.Group>
        </div>

        {canManage && (
          <Space wrap style={{width: '100%'}}>
            <Select<PrincipalType>
              style={{width: 140}}
              value={draftType}
              onChange={(v) => {
                setDraftType(v)
                setDraftId(v === 'TENANT_ALL' ? 'ALL' : '')
              }}
              options={(Object.keys(PRINCIPAL_TYPE_LABELS) as PrincipalType[]).map((k) => ({
                value: k,
                label: PRINCIPAL_TYPE_LABELS[k],
              }))}
            />
            <Select
              showSearch
              optionFilterProp="label"
              style={{width: 240}}
              placeholder="选择授权对象"
              disabled={draftType === 'TENANT_ALL'}
              value={draftType === 'TENANT_ALL' ? 'ALL' : (draftId || undefined)}
              onChange={(v) => setDraftId(String(v))}
              options={principalOptions}
            />
            <Select<PermissionLevel>
              style={{width: 190}}
              value={draftLevel}
              onChange={(v) => setDraftLevel(v)}
              options={(Object.keys(PERMISSION_LABELS) as PermissionLevel[]).map((k) => ({
                value: k,
                label: PERMISSION_LABELS[k],
              }))}
            />
            <Button type="dashed" onClick={addEntry}>添加规则</Button>
          </Space>
        )}

        <Table<WorkspaceAclEntry>
          size="small"
          rowKey={(r) => `${r.principalType}:${r.principalId}`}
          dataSource={entries}
          pagination={false}
          locale={{emptyText: '暂无显式共享/机密授权规则'}}
          columns={[
            {
              title: '主体类型',
              dataIndex: 'principalType',
              width: 120,
              render: (v: PrincipalType) => <Tag>{PRINCIPAL_TYPE_LABELS[v] ?? v}</Tag>,
            },
            {
              title: '授权对象',
              dataIndex: 'principalName',
              render: (v: string, r) => v || r.principalId,
            },
            {
              title: '权限等级',
              dataIndex: 'permissionLevel',
              width: 180,
              render: (v: PermissionLevel) => (
                <Tag color={v === 'MANAGER' ? 'gold' : v === 'EDITOR' ? 'blue' : 'green'}>
                  {PERMISSION_LABELS[v] ?? v}
                </Tag>
              ),
            },
            {
              title: '操作',
              width: 80,
              render: (_, r) => (
                <Button
                  size="small"
                  danger
                  type="link"
                  disabled={!canManage}
                  onClick={() => setDraftEntries(entries.filter((x) => !(x.principalType === r.principalType && x.principalId === r.principalId)))}
                >
                  移除
                </Button>
              ),
            },
          ]}
        />
      </Space>
    </Modal>
  )
}
