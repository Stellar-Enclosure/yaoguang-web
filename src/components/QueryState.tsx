import { Alert, Button, Empty, Skeleton, Space, Typography } from 'antd'
import { GatewayApiError } from '../api/client'
import { useYaoguangPageI18n } from '../i18n/tianshuI18n'

const QUERY_STATE_FALLBACK = {
  'zh-CN': {
    loadFailed: '数据加载失败',
    traceIdLabel: 'Trace ID：{traceId}',
    retry: '重试',
    empty: '暂无数据',
  },
  'en-US': {
    loadFailed: 'Failed to load data',
    traceIdLabel: 'Trace ID: {traceId}',
    retry: 'Retry',
    empty: 'No data',
  },
} as const

export const QueryFailure = ({
  error,
  retry,
}: {
  error: unknown
  retry?: () => void
}) => {
  const { t } = useYaoguangPageI18n('common', QUERY_STATE_FALLBACK)
  const apiError = error instanceof GatewayApiError ? error : undefined
  return (
    <Alert
      type="error"
      showIcon
      title={apiError?.message ?? t('loadFailed')}
      description={
        <Space orientation="vertical">
          <Typography.Text code>{apiError?.code ?? 'UNKNOWN_ERROR'}</Typography.Text>
          {apiError?.traceId && (
            <Typography.Text copyable={{ text: apiError.traceId }}>
              {t('traceIdLabel', { traceId: apiError.traceId })}
            </Typography.Text>
          )}
          {retry && <Button onClick={retry}>{t('retry')}</Button>}
        </Space>
      }
    />
  )
}

export const LoadingBlock = () => <Skeleton active paragraph={{ rows: 6 }} />

export const EmptyBlock = ({ description }: { description?: string }) => {
  const { t } = useYaoguangPageI18n('common', QUERY_STATE_FALLBACK)
  return <Empty description={description ?? t('empty')} />
}
