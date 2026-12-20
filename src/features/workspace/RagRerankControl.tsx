import {Select, Space, Switch, Typography} from 'antd'
import type {RagRerankMode} from '../../api/workspace'
import {useYaoguangPageI18n} from '../../i18n/tianshuI18n'

const MESSAGES = {
  'zh-CN': {rerankEnabled: '启用精排', rerankMode: '精排策略', rerankAuto: 'AUTO（按知识库策略）', rerankLocal: 'LOCAL（本地精排）', rerankCloud: 'CLOUD（云端结构化精排）'},
  'en-US': {rerankEnabled: 'Rerank', rerankMode: 'Rerank strategy', rerankAuto: 'AUTO (knowledge-base policy)', rerankLocal: 'LOCAL (local reranker)', rerankCloud: 'CLOUD (structured cloud reranker)'},
} as const

export const RagRerankControl = ({enabled, mode, disabled, onEnabledChange, onModeChange}: {
  readonly enabled: boolean
  readonly mode: RagRerankMode
  readonly disabled?: boolean
  readonly onEnabledChange: (enabled: boolean) => void
  readonly onModeChange: (mode: RagRerankMode) => void
}) => {
  const {t} = useYaoguangPageI18n('rag_rerank', MESSAGES)
  return <Space wrap size={4}>
    <Switch aria-label={t('rerankEnabled')} disabled={disabled} checked={enabled} onChange={onEnabledChange} />
    <Typography.Text>{t('rerankEnabled')}</Typography.Text>
    {enabled && <Select aria-label={t('rerankMode')} disabled={disabled} value={mode} onChange={onModeChange}
      style={{minWidth: 200}} options={(['AUTO', 'LOCAL', 'CLOUD'] as const).map(value => ({value, label: t(value === 'AUTO' ? 'rerankAuto' : value === 'LOCAL' ? 'rerankLocal' : 'rerankCloud')}))} />}
  </Space>
}
