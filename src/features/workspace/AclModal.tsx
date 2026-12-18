import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query'
import {Alert, Button, Modal, Radio, Select, Space, Table, Tag, Typography} from 'antd'
import {useMemo, useState} from 'react'
import {
  workspaceApi,
  type PermissionLevel,
  type PrincipalType,
  type WorkspaceAclEntry,
} from '../../api/workspace'
import {useYaoguangPageI18n} from '../../i18n/tianshuI18n'

export interface AclModalProps {
  readonly open: boolean
  readonly kbId: string
  readonly resourceType: 'KB' | 'FOLDER' | 'DOCUMENT'
  readonly resourceId: string
  readonly resourceName: string
  readonly onClose: () => void
  readonly onSaved?: () => void
}

const ACL_MODAL_FALLBACK = {
  'zh-CN': {
    principalTenantAll: '全租户公开',
    principalOrg: '指定组织',
    principalOrgAndSub: '组织及下级',
    principalDept: '指定部门',
    principalDeptAndSub: '部门及下级',
    principalRole: '天权角色',
    principalUser: '指定人员',
    tenantAllMembers: '全租户所有成员',
    permReader: '只读 / 允许 RAG 检索',
    permEditor: '可编辑（上传/写文本）',
    permManager: '管理员（含权限分配）',
    modalTitle: '数据权限配置 · {name}',
    okText: '保存数据权限',
    saveFailed: '保存权限失败',
    accessPolicyLabel: '访问策略模式',
    kbPrivate: '按组织 RBAC3 数据范围 + 下方共享名单',
    kbPublicTenant: '全租户公开只读（全员可查阅与 RAG 问答）',
    kbRestricted: '机密隔离（阻断组织范围穿透，仅下方授权名单可见）',
    resInherit: '继承上级目录/知识库权限 + 叠加下方名单',
    resPublicTenant: '全租户公开只读（单独向全员开放此目录/文档）',
    resRestricted: '机密隔离（阻断父级继承与组织穿透，仅下方名单可见）',
    selectPrincipalPlaceholder: '选择授权对象',
    addRuleBtn: '添加规则',
    emptyRules: '暂无显式共享/机密授权规则',
    colPrincipalType: '主体类型',
    colPrincipalTarget: '授权对象',
    colPermissionLevel: '权限等级',
    colActions: '操作',
    removeBtn: '移除',
  },
  'en-US': {
    principalTenantAll: 'All Tenant Members',
    principalOrg: 'Organization',
    principalOrgAndSub: 'Org & Sub-orgs',
    principalDept: 'Department',
    principalDeptAndSub: 'Dept & Sub-depts',
    principalRole: 'Tianquan Role',
    principalUser: 'User',
    tenantAllMembers: 'All members in tenant',
    permReader: 'Reader / RAG Retrieval',
    permEditor: 'Editor (Upload / Author)',
    permManager: 'Manager (Includes ACL)',
    modalTitle: 'Data Permissions · {name}',
    okText: 'Save Permissions',
    saveFailed: 'Failed to save permissions',
    accessPolicyLabel: 'Access Policy Mode',
    kbPrivate: 'RBAC3 organization scope + explicit share list below',
    kbPublicTenant: 'Tenant-wide read-only (all members can read & query RAG)',
    kbRestricted: 'Restricted isolation (blocks org scope; explicit ACL only)',
    resInherit: 'Inherit parent folder / KB permissions + rules below',
    resPublicTenant: 'Tenant-wide read-only (open this folder/document to all members)',
    resRestricted: 'Restricted isolation (blocks parent inheritance & org scope; explicit ACL only)',
    selectPrincipalPlaceholder: 'Select principal',
    addRuleBtn: 'Add Rule',
    emptyRules: 'No explicit sharing or restricted ACL rules',
    colPrincipalType: 'Principal Type',
    colPrincipalTarget: 'Principal',
    colPermissionLevel: 'Permission Level',
    colActions: 'Actions',
    removeBtn: 'Remove',
  },
} as const

export const AclModal = ({
  open,
  kbId,
  resourceType,
  resourceId,
  resourceName,
  onClose,
  onSaved,
}: AclModalProps) => {
  const {t} = useYaoguangPageI18n('acl_modal', ACL_MODAL_FALLBACK)
  const queryClient = useQueryClient()
  const [draftAccessMode, setDraftAccessMode] = useState<string | null>(null)
  const [draftEntries, setDraftEntries] = useState<WorkspaceAclEntry[] | null>(null)
  const [draftType, setDraftType] = useState<PrincipalType>('DEPT_AND_SUB')
  const [draftId, setDraftId] = useState<string>('')
  const [draftLevel, setDraftLevel] = useState<PermissionLevel>('READER')

  const principalTypeLabels = useMemo<Readonly<Record<PrincipalType, string>>>(() => ({
    TENANT_ALL: t('principalTenantAll'),
    ORG: t('principalOrg'),
    ORG_AND_SUB: t('principalOrgAndSub'),
    DEPT: t('principalDept'),
    DEPT_AND_SUB: t('principalDeptAndSub'),
    ROLE: t('principalRole'),
    USER: t('principalUser'),
  }), [t])

  const permissionLabels = useMemo<Readonly<Record<PermissionLevel, string>>>(() => ({
    READER: t('permReader'),
    EDITOR: t('permEditor'),
    MANAGER: t('permManager'),
  }), [t])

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
        return [{value: 'ALL', label: t('tenantAllMembers')}]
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
  }, [draftType, principalsQuery.data, t])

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
      title={t('modalTitle', {name: resourceName})}
      width={720}
      onCancel={handleClose}
      onOk={() => save.mutate()}
      okText={t('okText')}
      confirmLoading={save.isPending}
      okButtonProps={{disabled: !canManage || aclQuery.isLoading}}
      destroyOnHidden
    >
      <Space orientation="vertical" size="middle" style={{width: '100%'}}>
        {save.isError && (
          <Alert type="error" showIcon title={save.error instanceof Error ? save.error.message : t('saveFailed')} />
        )}

        <div>
          <Typography.Text strong style={{display: 'block', marginBottom: 8}}>{t('accessPolicyLabel')}</Typography.Text>
          <Radio.Group
            disabled={!canManage}
            value={accessMode}
            onChange={(e) => setDraftAccessMode(String(e.target.value))}
          >
            {resourceType === 'KB' ? (
              <Space orientation="vertical">
                <Radio value="PRIVATE">{t('kbPrivate')}</Radio>
                <Radio value="PUBLIC_TENANT">{t('kbPublicTenant')}</Radio>
                <Radio value="RESTRICTED">{t('kbRestricted')}</Radio>
              </Space>
            ) : (
              <Space orientation="vertical">
                <Radio value="INHERIT">{t('resInherit')}</Radio>
                <Radio value="PUBLIC_TENANT">{t('resPublicTenant')}</Radio>
                <Radio value="RESTRICTED">{t('resRestricted')}</Radio>
              </Space>
            )}
          </Radio.Group>
        </div>

        {canManage && (
          <Space wrap style={{width: '100%'}}>
            <Select<PrincipalType>
              style={{width: 150}}
              value={draftType}
              onChange={(v) => {
                setDraftType(v)
                setDraftId(v === 'TENANT_ALL' ? 'ALL' : '')
              }}
              options={(Object.keys(principalTypeLabels) as PrincipalType[]).map((k) => ({
                value: k,
                label: principalTypeLabels[k],
              }))}
            />
            <Select
              showSearch
              optionFilterProp="label"
              style={{width: 230}}
              placeholder={t('selectPrincipalPlaceholder')}
              disabled={draftType === 'TENANT_ALL'}
              value={draftType === 'TENANT_ALL' ? 'ALL' : (draftId || undefined)}
              onChange={(v) => setDraftId(String(v))}
              options={principalOptions}
            />
            <Select<PermissionLevel>
              style={{width: 195}}
              value={draftLevel}
              onChange={(v) => setDraftLevel(v)}
              options={(Object.keys(permissionLabels) as PermissionLevel[]).map((k) => ({
                value: k,
                label: permissionLabels[k],
              }))}
            />
            <Button type="dashed" onClick={addEntry}>{t('addRuleBtn')}</Button>
          </Space>
        )}

        <Table<WorkspaceAclEntry>
          size="small"
          rowKey={(r) => `${r.principalType}:${r.principalId}`}
          dataSource={entries}
          pagination={false}
          locale={{emptyText: t('emptyRules')}}
          columns={[
            {
              title: t('colPrincipalType'),
              dataIndex: 'principalType',
              width: 135,
              render: (v: PrincipalType) => <Tag>{principalTypeLabels[v] ?? v}</Tag>,
            },
            {
              title: t('colPrincipalTarget'),
              dataIndex: 'principalName',
              render: (v: string, r) => v || r.principalId,
            },
            {
              title: t('colPermissionLevel'),
              dataIndex: 'permissionLevel',
              width: 185,
              render: (v: PermissionLevel) => (
                <Tag color={v === 'MANAGER' ? 'gold' : v === 'EDITOR' ? 'blue' : 'green'}>
                  {permissionLabels[v] ?? v}
                </Tag>
              ),
            },
            {
              title: t('colActions'),
              width: 85,
              render: (_, r) => (
                <Button
                  size="small"
                  danger
                  type="link"
                  disabled={!canManage}
                  onClick={() => setDraftEntries(entries.filter((x) => !(x.principalType === r.principalType && x.principalId === r.principalId)))}
                >
                  {t('removeBtn')}
                </Button>
              ),
            },
          ]}
        />
      </Space>
    </Modal>
  )
}
