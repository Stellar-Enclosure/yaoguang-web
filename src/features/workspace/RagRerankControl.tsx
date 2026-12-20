import {Select, Space, Switch, Typography} from 'antd'
import type {RagRerankMode} from '../../api/workspace'
import {useYaoguangPageI18n} from '../../i18n/tianshuI18n'

const MESSAGES = {
  'zh-CN': {enabled: '启用精排', mode: '精排策略', auto: 'AUTO（按知识库策略）', local: 'LOCAL（本地精排）', cloud: 'CLOUD（云端结构化精排）'},
  'en-US': {enabled: 'Rerank', mode: 'Rerank strategy', auto: 'AUTO (knowledge-base policy)', local: 'LOCAL (local reranker)', cloud: 'CLOUD (structured cloud reranker)'},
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
    <Switch aria-label={t('enabled')} disabled={disabled} checked={enabled} onChange={onEnabledChange} />
    <Typography.Text>{t('enabled')}</Typography.Text>
    {enabled && <Select aria-label={t('mode')} disabled={disabled} value={mode} onChange={onModeChange}
      style={{minWidth: 200}} options={(['AUTO', 'LOCAL', 'CLOUD'] as const).map(value => ({value, label: t(value === 'AUTO' ? 'auto' : value === 'LOCAL' ? 'local' : 'cloud')}))} />}
  </Space>
}
